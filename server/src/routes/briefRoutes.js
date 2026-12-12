import express from "express";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { isDBConnected } from "../config/db.js";
import BriefDraft from "../models/BriefDraft.js";
import { analyzeRequest, mergeClientReply } from "../services/geminiService.js";

const router = express.Router();

const MIN_RAW_TEXT_LENGTH = 10;
const MAX_RAW_TEXT_LENGTH = 6000;

/**
 * Rate limiter scoped to /api/analyze to protect Gemini quota and server resources.
 * Allows 20 requests per minute per client IP.
 */
const analyzeRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many analysis requests. Please wait a minute and try again.",
  },
});

/**
 * Middleware that ensures MongoDB is connected before serving draft persistence routes.
 * Returns a clean 503 JSON response when running in stateless mode.
 */
function requireDatabase(req, res, next) {
  if (!isDBConnected()) {
    return res.status(503).json({
      error:
        "Database unavailable. Persistence is disabled because MongoDB is not connected.",
    });
  }
  return next();
}

/**
 * GET /api/health
 * Reports server liveness and optional MongoDB connectivity status.
 */
router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    dbConnected: isDBConnected(),
  });
});

/**
 * POST /api/analyze
 * Validates `rawText` (10..6000 chars) and returns a zero-hallucination BriefReady audit.
 */
router.post("/analyze", analyzeRateLimiter, async (req, res, next) => {
  try {
    const { rawText } = req.body ?? {};

    if (typeof rawText !== "string" || rawText.trim().length === 0) {
      return res.status(400).json({
        error: "rawText is required and must be a non-empty string.",
      });
    }

    const trimmed = rawText.trim();
    if (trimmed.length < MIN_RAW_TEXT_LENGTH) {
      return res.status(400).json({
        error: `rawText must be at least ${MIN_RAW_TEXT_LENGTH} characters long.`,
      });
    }

    if (trimmed.length > MAX_RAW_TEXT_LENGTH) {
      return res.status(400).json({
        error: `rawText must not exceed ${MAX_RAW_TEXT_LENGTH} characters.`,
      });
    }

    // Pass original trimmed text so verbatim quotes match cleanly.
    const analysis = await analyzeRequest(trimmed);

    return res.json({
      rawText: trimmed,
      analysis,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/merge-reply
 * Merges a client's follow-up reply into the existing analysis without overwriting
 * unrelated confirmed facts.
 */
router.post("/merge-reply", analyzeRateLimiter, async (req, res, next) => {
  try {
    const {
      originalRawText,
      currentAnalysis,
      clientReplyText,
      replyNumber = 1,
    } = req.body ?? {};

    if (typeof originalRawText !== "string" || originalRawText.trim().length === 0) {
      return res.status(400).json({
        error: "originalRawText is required and must be a non-empty string.",
      });
    }

    if (
      !currentAnalysis ||
      typeof currentAnalysis !== "object" ||
      Array.isArray(currentAnalysis)
    ) {
      return res.status(400).json({
        error: "currentAnalysis object is required.",
      });
    }

    if (typeof clientReplyText !== "string" || clientReplyText.trim().length < 2) {
      return res.status(400).json({
        error: "clientReplyText is required and must be at least 2 characters long.",
      });
    }

    const trimmedReply = clientReplyText.trim();
    if (trimmedReply.length > MAX_RAW_TEXT_LENGTH) {
      return res.status(400).json({
        error: `clientReplyText must not exceed ${MAX_RAW_TEXT_LENGTH} characters.`,
      });
    }

    const parsedReplyNumber = Number.isInteger(Number(replyNumber)) && Number(replyNumber) >= 1
      ? Number(replyNumber)
      : 1;

    const mergedAnalysis = await mergeClientReply({
      originalRawText: originalRawText.trim(),
      currentAnalysis,
      clientReplyText: trimmedReply,
      replyNumber: parsedReplyNumber,
    });

    return res.json({
      analysis: mergedAnalysis,
      replyNumber: parsedReplyNumber,
      sourceLabel: `Reply #${parsedReplyNumber}`,
      clientReplyText: trimmedReply,
      mergedAt: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/drafts
 * Saves `{ rawText, analysis, updatedBrief }` to MongoDB and returns the created `_id`.
 */
router.post("/drafts", requireDatabase, async (req, res, next) => {
  try {
    const { rawText, replies = [], analysis, updatedBrief = null } = req.body ?? {};

    if (typeof rawText !== "string" || rawText.trim().length === 0) {
      return res.status(400).json({
        error: "rawText is required to save a draft.",
      });
    }

    if (!analysis || typeof analysis !== "object" || Array.isArray(analysis)) {
      return res.status(400).json({
        error: "analysis object is required to save a draft.",
      });
    }

    const projectTitle =
      updatedBrief?.projectTitle || analysis?.projectTitle || "Untitled Brief";

    const draft = await BriefDraft.create({
      projectTitle,
      rawText: rawText.trim(),
      replies: Array.isArray(replies) ? replies : [],
      analysis,
      updatedBrief,
    });

    return res.status(201).json({
      _id: draft._id,
      projectTitle: draft.projectTitle,
      createdAt: draft.createdAt,
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/drafts
 * Lists the 15 most recent saved drafts (`_id`, `projectTitle`, `createdAt`).
 */
router.get("/drafts", requireDatabase, async (req, res, next) => {
  try {
    const drafts = await BriefDraft.find({})
      .sort({ createdAt: -1 })
      .limit(15)
      .select("_id projectTitle createdAt")
      .lean();

    return res.json({ drafts });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/drafts/:id
 * Fetches a single saved draft by MongoDB ObjectId.
 */
router.get("/drafts/:id", requireDatabase, async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid draft ID format." });
    }

    const draft = await BriefDraft.findById(id).lean();
    if (!draft) {
      return res.status(404).json({ error: "Draft not found." });
    }

    return res.json(draft);
  } catch (error) {
    return next(error);
  }
});

/**
 * DELETE /api/drafts/:id
 * Deletes a single saved draft by MongoDB ObjectId.
 */
router.delete("/drafts/:id", requireDatabase, async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid draft ID format." });
    }

    const deleted = await BriefDraft.findByIdAndDelete(id).lean();
    if (!deleted) {
      return res.status(404).json({ error: "Draft not found." });
    }

    return res.json({
      message: "Draft deleted successfully.",
      _id: deleted._id,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
