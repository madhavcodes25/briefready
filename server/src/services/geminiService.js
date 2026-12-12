import { GoogleGenAI } from "@google/genai";
import {
  BRIEF_SYSTEM_INSTRUCTION,
  MERGE_REPLY_SYSTEM_INSTRUCTION,
  buildBriefUserPrompt,
  buildMergeReplyPrompt,
} from "../prompts/briefPrompt.js";
import {
  briefResponseSchema,
  mergeReplyResponseSchema,
} from "../schemas/briefSchema.js";

const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 45000;

/**
 * Custom error class carrying an HTTP status code for clean route/middleware handling.
 */
export class ServiceError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
  }
}

/**
 * Normalizes text for resilient quote matching (lowercase, ASCII quotes,
 * collapsed whitespace) while recording original character spans in `text`.
 *
 * @param {string} text
 * @returns {{ normalized: string, spans: Array<{ start: number, end: number }> }}
 */
function normalizeWithIndexMap(text) {
  let normalized = "";
  const spans = [];
  let inWhitespace = false;
  let wsStart = -1;

  for (let i = 0; i < text.length; i += 1) {
    let ch = text[i];

    if (ch === "\u2018" || ch === "\u2019") {
      ch = "'";
    } else if (ch === "\u201C" || ch === "\u201D") {
      ch = '"';
    }

    if (/\s/.test(ch)) {
      if (!inWhitespace) {
        inWhitespace = true;
        wsStart = i;
      }
    } else {
      if (inWhitespace) {
        if (normalized.length > 0) {
          normalized += " ";
          spans.push({ start: wsStart, end: i });
        }
        inWhitespace = false;
      }
      normalized += ch.toLowerCase();
      spans.push({ start: i, end: i + 1 });
    }
  }

  return { normalized, spans };
}

/**
 * Verifies that a quote is a true verbatim substring of `sourceText`.
 * Checks exact match first, then normalized (casing, smart quotes, whitespace)
 * match to recover the exact slice from `sourceText`; otherwise returns null.
 *
 * @param {string} sourceText
 * @param {string | null | undefined} quote
 * @returns {string | null}
 */
function sanitizeVerbatimQuote(sourceText, quote) {
  if (typeof sourceText !== "string" || typeof quote !== "string" || quote.trim().length === 0) {
    return null;
  }
  if (sourceText.includes(quote)) {
    return quote;
  }
  const { normalized: normRaw, spans } = normalizeWithIndexMap(sourceText);
  const { normalized: normQuote } = normalizeWithIndexMap(quote);

  if (normQuote.length > 0) {
    const normIndex = normRaw.indexOf(normQuote);
    if (normIndex !== -1) {
      const startIndex = spans[normIndex].start;
      const endIndex = spans[normIndex + normQuote.length - 1].end;
      return sourceText.slice(startIndex, endIndex);
    }
  }
  return null;
}

/**
 * Resolves a quote across the current reply text or original text,
 * preserving/assigning `sourceLabel` accurately.
 *
 * @param {string} rawText
 * @param {string | null | undefined} quote
 * @param {string | null | undefined} itemSourceLabel
 * @param {string | null} replyText
 * @param {string | null} replyLabel
 * @returns {{ quote: string | null, sourceLabel: string | null }}
 */
function resolveSourceQuote(rawText, quote, itemSourceLabel, replyText = null, replyLabel = null) {
  if (typeof quote !== "string" || quote.trim().length === 0) {
    return { quote: null, sourceLabel: itemSourceLabel || null };
  }

  if (replyText && replyLabel && itemSourceLabel === replyLabel) {
    const inReply = sanitizeVerbatimQuote(replyText, quote);
    if (inReply) {
      return { quote: inReply, sourceLabel: replyLabel };
    }
  }

  const inRaw = sanitizeVerbatimQuote(rawText, quote);
  if (inRaw) {
    return {
      quote: inRaw,
      sourceLabel: itemSourceLabel && itemSourceLabel !== replyLabel ? itemSourceLabel : null,
    };
  }

  if (replyText && replyLabel) {
    const inReply = sanitizeVerbatimQuote(replyText, quote);
    if (inReply) {
      return { quote: inReply, sourceLabel: replyLabel };
    }
  }

  return { quote: null, sourceLabel: itemSourceLabel || null };
}

/**
 * Filters out null/non-object entries from an array field.
 *
 * @param {unknown} value
 * @returns {object[]}
 */
function safeObjectArray(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === "object" && !Array.isArray(item));
}

/**
 * Ensures a non-empty string or returns the provided fallback.
 *
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function safeString(value, fallback = "") {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

/**
 * Safely parses Gemini JSON text output, stripping accidental markdown fences
 * and throwing a descriptive 502 error on malformed JSON.
 *
 * @param {string | undefined} rawResponseText
 * @returns {object}
 */
function safeParseAnalysisJson(rawResponseText) {
  if (typeof rawResponseText !== "string" || rawResponseText.trim().length === 0) {
    throw new ServiceError(
      "AI service returned an empty response. Please try again.",
      502
    );
  }

  const cleaned = rawResponseText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Top-level JSON value is not an object.");
    }
    return parsed;
  } catch (err) {
    throw new ServiceError(
      `AI service returned malformed JSON: ${err.message}`,
      502
    );
  }
}

/**
 * Normalizes and validates the parsed analysis object against the BriefReady contract
 * so downstream consumers and the frontend never receive malformed arrays or hallucinated quotes.
 *
 * @param {object} parsed
 * @param {string} rawText
 * @param {{ replyText?: string | null, replyLabel?: string | null, previousAnalysis?: object | null }} [mergeContext]
 * @returns {object}
 */
function enforceContractGuards(parsed, rawText, mergeContext = {}) {
  const { replyText = null, replyLabel = null, previousAnalysis = null } = mergeContext;

  const prevDeliverableMap = new Map(
    safeObjectArray(previousAnalysis?.deliverables).map((d) => [d.id, Boolean(d.completed)])
  );
  const prevQuotedFieldMap = new Map(
    safeObjectArray(previousAnalysis?.briefFields)
      .filter((f) => f.provenance === "Client Quoted")
      .map((f) => [f.id, f])
  );

  const confirmed = safeObjectArray(parsed.confirmed).map((item, idx) => {
    const resolved = resolveSourceQuote(rawText, item.quote, item.sourceLabel, replyText, replyLabel);
    return {
      ...item,
      id: safeString(item.id, `c${idx + 1}`),
      category: safeString(item.category, "Fact"),
      statement: safeString(item.statement, "Unspecified detail"),
      quote: resolved.quote ?? safeString(item.quote, ""),
      ...(resolved.sourceLabel ? { sourceLabel: resolved.sourceLabel } : {}),
    };
  });

  const unclear = safeObjectArray(parsed.unclear).map((item, idx) => {
    const resolved = resolveSourceQuote(rawText, item.quote, item.sourceLabel, replyText, replyLabel);
    return {
      ...item,
      id: safeString(item.id, `u${idx + 1}`),
      term: safeString(item.term, "Vague term"),
      quote: resolved.quote ?? safeString(item.quote, ""),
      whyUnclear: safeString(item.whyUnclear, "Scope ambiguity requires clarification."),
      assumptionTrap: safeString(
        item.assumptionTrap,
        "Guessing without confirmation risks scope rework."
      ),
      ...(resolved.sourceLabel ? { sourceLabel: resolved.sourceLabel } : {}),
    };
  });

  const missing = safeObjectArray(parsed.missing).map((item, idx) => ({
    ...item,
    id: safeString(item.id, `m${idx + 1}`),
    field: safeString(item.field, "Unspecified Pillar"),
    importance: item.importance === "High" ? "High" : "Medium",
    reason: safeString(item.reason, "Required before project kickoff."),
  }));

  const briefFields = safeObjectArray(parsed.briefFields).map((field, idx) => {
    const id = safeString(field.id, `bf${idx + 1}`);
    const label = safeString(field.label, "Scope Field");
    const resolved = resolveSourceQuote(
      rawText,
      field.quote,
      field.sourceLabel,
      replyText,
      replyLabel
    );

    // Protect previously Client Quoted fields from accidental model erasure during merge.
    const prevQuoted = prevQuotedFieldMap.get(id);
    if (
      prevQuoted &&
      !resolved.quote &&
      field.sourceLabel !== replyLabel
    ) {
      return prevQuoted;
    }

    // Earlier turns (e.g. Reply #1 during Reply #2 merge) keep their existing quoted value.
    const isEarlierTurnQuoted =
      prevQuoted &&
      prevQuoted.sourceLabel &&
      prevQuoted.sourceLabel !== replyLabel &&
      field.sourceLabel === prevQuoted.sourceLabel &&
      field.provenance === "Client Quoted";

    if (isEarlierTurnQuoted) {
      return {
        ...prevQuoted,
        ...field,
        id,
        label,
      };
    }

    const isTbc =
      field.provenance === "TBC" ||
      field.value === "To be confirmed" ||
      !resolved.quote;

    if (isTbc) {
      return {
        ...field,
        id,
        label,
        value: "To be confirmed",
        quote: null,
        provenance: "TBC",
        sourceLabel: null,
      };
    }

    return {
      ...field,
      id,
      label,
      value: safeString(field.value, resolved.quote),
      quote: resolved.quote,
      provenance: "Client Quoted",
      ...(resolved.sourceLabel ? { sourceLabel: resolved.sourceLabel } : {}),
    };
  });

  const deliverables = safeObjectArray(parsed.deliverables).map((item, idx) => {
    const id = safeString(item.id, `d${idx + 1}`);
    const resolved = resolveSourceQuote(rawText, item.quote, item.sourceLabel, replyText, replyLabel);
    return {
      ...item,
      id,
      title: safeString(item.title, "Untitled Deliverable"),
      quote: resolved.quote ?? safeString(item.quote, ""),
      definitionOfDone: safeString(
        item.definitionOfDone,
        "Acceptance criteria To be confirmed."
      ),
      completed: previousAnalysis ? Boolean(prevDeliverableMap.get(id)) : false,
      ...(resolved.sourceLabel ? { sourceLabel: resolved.sourceLabel } : {}),
    };
  });

  const responsibilities = safeObjectArray(parsed.responsibilities).map((item, idx) => {
    const resolved = resolveSourceQuote(rawText, item.quote, item.sourceLabel, replyText, replyLabel);
    const owner = ["Client", "Builder", "TBC"].includes(item.owner)
      ? item.owner
      : "TBC";
    return {
      ...item,
      id: safeString(item.id, `r${idx + 1}`),
      item: safeString(item.item, "Project Responsibility"),
      owner,
      quote: owner === "TBC" ? null : (resolved.quote ?? item.quote ?? null),
      ...(owner !== "TBC" && resolved.sourceLabel ? { sourceLabel: resolved.sourceLabel } : {}),
    };
  });

  const clientQuestions = safeObjectArray(parsed.clientQuestions).map((q, idx) => {
    const answered = Boolean(q.answered);
    const resolvedAnswer = answered
      ? resolveSourceQuote(rawText, q.answerQuote, q.sourceLabel || replyLabel, replyText, replyLabel)
      : { quote: null, sourceLabel: q.sourceLabel || null };
    return {
      ...q,
      id: safeString(q.id, `q${idx + 1}`),
      priority: ["High", "Medium", "Low"].includes(q.priority) ? q.priority : "Medium",
      question: safeString(q.question, "Please clarify this requirement."),
      options: Array.isArray(q.options)
        ? q.options.filter((opt) => typeof opt === "string" && opt.trim().length > 0)
        : [],
      resolvesField: safeString(q.resolvesField, "Project Scope"),
      answered,
      answerQuote: answered ? (resolvedAnswer.quote ?? q.answerQuote ?? null) : null,
      ...(answered && resolvedAnswer.sourceLabel ? { sourceLabel: resolvedAnswer.sourceLabel } : {}),
    };
  });

  const contradictions = safeObjectArray(parsed.contradictions).map((item, idx) => {
    const resolvedA = resolveSourceQuote(rawText, item.quoteA, item.sourceLabel, replyText, replyLabel);
    const resolvedB = resolveSourceQuote(rawText, item.quoteB, item.sourceLabel, replyText, replyLabel);
    const label = resolvedA.sourceLabel || resolvedB.sourceLabel || item.sourceLabel || null;
    return {
      ...item,
      id: safeString(item.id, `x${idx + 1}`),
      title: safeString(item.title, "Scope Conflict"),
      quoteA: resolvedA.quote ?? safeString(item.quoteA, ""),
      quoteB: resolvedB.quote ?? safeString(item.quoteB, ""),
      explanation: safeString(
        item.explanation,
        "These client statements create conflicting expectations."
      ),
      ...(label ? { sourceLabel: label } : {}),
    };
  });

  const hiddenDependencies = safeObjectArray(parsed.hiddenDependencies).map((item, idx) => {
    const resolved = resolveSourceQuote(rawText, item.quote, item.sourceLabel, replyText, replyLabel);
    return {
      ...item,
      id: safeString(item.id, `hd${idx + 1}`),
      triggerFeature: safeString(item.triggerFeature, "Requested Feature"),
      quote: resolved.quote ?? safeString(item.quote, ""),
      unsettledDecisions: Array.isArray(item.unsettledDecisions)
        ? item.unsettledDecisions.filter((d) => typeof d === "string" && d.trim().length > 0)
        : [],
      ...(resolved.sourceLabel ? { sourceLabel: resolved.sourceLabel } : {}),
    };
  });

  return {
    projectTitle: safeString(
      parsed.projectTitle,
      safeString(previousAnalysis?.projectTitle, "Untitled Brief")
    ),
    confirmed,
    unclear,
    missing,
    briefFields,
    deliverables,
    responsibilities,
    clientQuestions,
    contradictions,
    hiddenDependencies,
  };
}

/**
 * Shared Gemini invocation helper with timeout and normalized error mapping.
 */
async function callGeminiJson({ contents, systemInstruction, responseSchema }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ServiceError(
      "GEMINI_API_KEY is not configured on the server.",
      500
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  let response;
  try {
    response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0.1,
        httpOptions: { timeout: GEMINI_TIMEOUT_MS },
        abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      },
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new ServiceError(
        "AI analysis request timed out. Please try again.",
        504
      );
    }

    const upstreamStatus = error.status ?? error.statusCode;
    if (upstreamStatus === 429) {
      throw new ServiceError(
        "Gemini API rate limit exceeded. Please wait and try again.",
        429
      );
    }

    throw new ServiceError(
      `Gemini API error: ${error.message || "Unable to complete analysis."}`,
      502
    );
  }

  return safeParseAnalysisJson(response?.text);
}

/**
 * Analyzes a raw client message using Gemini (`gemini-3.5-flash-lite` by default)
 * with strict JSON schema enforcement.
 *
 * @param {string} rawText - Client message text (10 to 6000 characters).
 * @returns {Promise<object>} Structured `analysis` object matching docs/CONTRACT.md.
 */
export async function analyzeRequest(rawText) {
  const parsed = await callGeminiJson({
    contents: buildBriefUserPrompt(rawText),
    systemInstruction: BRIEF_SYSTEM_INSTRUCTION,
    responseSchema: briefResponseSchema,
  });

  return enforceContractGuards(parsed, rawText);
}

/**
 * Merges a follow-up client reply into an existing BriefReady analysis,
 * updating only answered fields/questions and preserving previously confirmed scope.
 *
 * @param {{ originalRawText: string, currentAnalysis: object, clientReplyText: string, replyNumber: number }} params
 * @returns {Promise<object>}
 */
export async function mergeClientReply({
  originalRawText,
  currentAnalysis,
  clientReplyText,
  replyNumber,
}) {
  const replyLabel = `Reply #${replyNumber}`;
  const parsed = await callGeminiJson({
    contents: buildMergeReplyPrompt({
      originalRawText,
      currentAnalysis,
      clientReplyText,
      replyNumber,
    }),
    systemInstruction: MERGE_REPLY_SYSTEM_INSTRUCTION,
    responseSchema: mergeReplyResponseSchema,
  });

  return enforceContractGuards(parsed, originalRawText, {
    replyText: clientReplyText,
    replyLabel,
    previousAnalysis: currentAnalysis,
  });
}
