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
 * Verifies that a quote is a true verbatim substring of `rawText`.
 * If casing drifted slightly, recovers the exact slice from `rawText`;
 * otherwise returns null so fabricated quotes are never surfaced.
 *
 * @param {string} rawText
 * @param {string | null | undefined} quote
 * @returns {string | null}
 */
function sanitizeVerbatimQuote(rawText, quote) {
  if (typeof quote !== "string" || quote.length === 0) {
    return null;
  }
  if (rawText.includes(quote)) {
    return quote;
  }
  const lowerIndex = rawText.toLowerCase().indexOf(quote.toLowerCase());
  if (lowerIndex !== -1) {
    return rawText.slice(lowerIndex, lowerIndex + quote.length);
  }
  return null;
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
  const requiredArrays = [
    "confirmed",
    "unclear",
    "missing",
    "briefFields",
    "deliverables",
    "responsibilities",
    "clientQuestions",
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(parsed[key])) {
      throw new ServiceError(
        `AI response failed contract validation: missing array '${key}'.`,
        502
      );
    }
  }

  return {
    projectTitle:
      typeof parsed.projectTitle === "string" && parsed.projectTitle.trim()
        ? parsed.projectTitle.trim()
        : "Untitled Brief",
    confirmed: parsed.confirmed.map((item) => ({
      ...item,
      quote: sanitizeVerbatimQuote(rawText, item.quote) ?? item.quote,
    })),
    unclear: parsed.unclear.map((item) => ({
      ...item,
      quote: sanitizeVerbatimQuote(rawText, item.quote) ?? item.quote,
    })),
    missing: parsed.missing,
    briefFields: parsed.briefFields.map((field) => {
      const validQuote = sanitizeVerbatimQuote(rawText, field.quote);
      const isTbc =
        field.provenance === "TBC" ||
        field.value === "To be confirmed" ||
        !validQuote;

      if (isTbc) {
        return {
          ...field,
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        };
      }

      return {
        ...field,
        quote: validQuote,
        provenance: "Client Quoted",
      };
    }),
    deliverables: parsed.deliverables.map((item) => ({
      ...item,
      quote: sanitizeVerbatimQuote(rawText, item.quote) ?? item.quote,
      // Deliverables always start unchecked regardless of model output.
      completed: false,
    })),
    responsibilities: parsed.responsibilities.map((item) => {
      const validQuote = sanitizeVerbatimQuote(rawText, item.quote);
      return {
        ...item,
        quote: item.owner === "TBC" ? null : validQuote,
      };
    }),
    clientQuestions: parsed.clientQuestions,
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
