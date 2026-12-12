import { GoogleGenAI } from "@google/genai";
import {
  BRIEF_SYSTEM_INSTRUCTION,
  buildBriefUserPrompt,
} from "../prompts/briefPrompt.js";
import { briefResponseSchema } from "../schemas/briefSchema.js";

const MODEL_NAME = "gemini-2.5-flash";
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
 * Verifies that a quote is a true verbatim substring of `rawText`.
 * Checks exact match first, then normalized (casing, smart quotes, whitespace)
 * match to recover the exact slice from `rawText`; otherwise returns null.
 *
 * @param {string} rawText
 * @param {string | null | undefined} quote
 * @returns {string | null}
 */
function sanitizeVerbatimQuote(rawText, quote) {
  if (typeof quote !== "string" || quote.trim().length === 0) {
    return null;
  }
  if (rawText.includes(quote)) {
    return quote;
  }
  const { normalized: normRaw, spans } = normalizeWithIndexMap(rawText);
  const { normalized: normQuote } = normalizeWithIndexMap(quote);

  if (normQuote.length > 0) {
    const normIndex = normRaw.indexOf(normQuote);
    if (normIndex !== -1) {
      const startIndex = spans[normIndex].start;
      const endIndex = spans[normIndex + normQuote.length - 1].end;
      return rawText.slice(startIndex, endIndex);
    }
  }
  return null;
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
 * @returns {object}
 */
function enforceContractGuards(parsed, rawText) {
  const confirmed = safeObjectArray(parsed.confirmed).map((item, idx) => ({
    ...item,
    id: safeString(item.id, `c${idx + 1}`),
    category: safeString(item.category, "Fact"),
    statement: safeString(item.statement, "Unspecified detail"),
    quote: sanitizeVerbatimQuote(rawText, item.quote) ?? safeString(item.quote, ""),
  }));

  const unclear = safeObjectArray(parsed.unclear).map((item, idx) => ({
    ...item,
    id: safeString(item.id, `u${idx + 1}`),
    term: safeString(item.term, "Vague term"),
    quote: sanitizeVerbatimQuote(rawText, item.quote) ?? safeString(item.quote, ""),
    whyUnclear: safeString(item.whyUnclear, "Scope ambiguity requires clarification."),
    assumptionTrap: safeString(
      item.assumptionTrap,
      "Guessing without confirmation risks scope rework."
    ),
  }));

  const missing = safeObjectArray(parsed.missing).map((item, idx) => ({
    ...item,
    id: safeString(item.id, `m${idx + 1}`),
    field: safeString(item.field, "Unspecified Pillar"),
    importance: item.importance === "High" ? "High" : "Medium",
    reason: safeString(item.reason, "Required before project kickoff."),
  }));

  const briefFields = safeObjectArray(parsed.briefFields).map((field, idx) => {
    const validQuote = sanitizeVerbatimQuote(rawText, field.quote);
    const id = safeString(field.id, `bf${idx + 1}`);
    const label = safeString(field.label, "Scope Field");
    const isTbc =
      field.provenance === "TBC" ||
      field.value === "To be confirmed" ||
      !validQuote;

    if (isTbc) {
      return {
        ...field,
        id,
        label,
        value: "To be confirmed",
        quote: null,
        provenance: "TBC",
      };
    }

    return {
      ...field,
      id,
      label,
      value: safeString(field.value, validQuote),
      quote: validQuote,
      provenance: "Client Quoted",
    };
  });

  const deliverables = safeObjectArray(parsed.deliverables).map((item, idx) => ({
    ...item,
    id: safeString(item.id, `d${idx + 1}`),
    title: safeString(item.title, "Untitled Deliverable"),
    quote: sanitizeVerbatimQuote(rawText, item.quote) ?? safeString(item.quote, ""),
    definitionOfDone: safeString(
      item.definitionOfDone,
      "Acceptance criteria To be confirmed."
    ),
    // Deliverables always start unchecked regardless of model output.
    completed: false,
  }));

  const responsibilities = safeObjectArray(parsed.responsibilities).map((item, idx) => {
    const validQuote = sanitizeVerbatimQuote(rawText, item.quote);
    const owner = ["Client", "Builder", "TBC"].includes(item.owner)
      ? item.owner
      : "TBC";
    return {
      ...item,
      id: safeString(item.id, `r${idx + 1}`),
      item: safeString(item.item, "Project Responsibility"),
      owner,
      quote: owner === "TBC" ? null : validQuote,
    };
  });

  const clientQuestions = safeObjectArray(parsed.clientQuestions).map((q, idx) => ({
    ...q,
    id: safeString(q.id, `q${idx + 1}`),
    priority: ["High", "Medium", "Low"].includes(q.priority) ? q.priority : "Medium",
    question: safeString(q.question, "Please clarify this requirement."),
    options: Array.isArray(q.options)
      ? q.options.filter((opt) => typeof opt === "string" && opt.trim().length > 0)
      : [],
    resolvesField: safeString(q.resolvesField, "Project Scope"),
  }));

  return {
    projectTitle: safeString(parsed.projectTitle, "Untitled Brief"),
    confirmed,
    unclear,
    missing,
    briefFields,
    deliverables,
    responsibilities,
    clientQuestions,
  };
}

/**
 * Analyzes a raw client message using Gemini 2.5 Flash with strict JSON schema enforcement.
 *
 * @param {string} rawText - Client message text (10 to 6000 characters).
 * @returns {Promise<object>} Structured `analysis` object matching docs/CONTRACT.md.
 */
export async function analyzeRequest(rawText) {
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
      contents: buildBriefUserPrompt(rawText),
      config: {
        systemInstruction: BRIEF_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: briefResponseSchema,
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

  const parsed = safeParseAnalysisJson(response?.text);
  return enforceContractGuards(parsed, rawText);
}
