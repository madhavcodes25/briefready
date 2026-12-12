/**
 * @fileoverview Deterministic, zero-hallucination quote verification engine.
 * Ensures every AI-extracted quote is grounded in the client's raw text before
 * it can be surfaced as confirmed scope, and builds lossless highlight ranges.
 */

/**
 * Normalizes a string by converting smart quotes to ASCII, lowercasing,
 * and collapsing consecutive whitespace/newlines into single spaces, while
 * optionally recording original character spans for index mapping.
 *
 * @param {string} text - Input text to normalize.
 * @returns {{ normalized: string, spans: Array<{ start: number, end: number }> }}
 */
function normalizeWithIndexMap(text) {
  let normalized = "";
  const spans = [];
  let inWhitespace = false;
  let wsStart = -1;

  for (let i = 0; i < text.length; i += 1) {
    let ch = text[i];

    // Normalize smart quotes to ASCII equivalents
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
        // Only emit a single space if we already have non-whitespace content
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
 * Locates a quote inside `rawText` using a 3-pass verification pipeline:
 * 1. Exact substring match (`indexOf`)
 * 2. Normalized match (lowercase, ASCII quotes, collapsed whitespace) mapped back to raw indices
 * 3. Safety fallback flagging unverified/hallucinated quotes
 *
 * @param {string} rawText - The original client message or brief.
 * @param {string|null|undefined} quote - The extracted quote to verify.
 * @returns {{
 *   verified: boolean,
 *   matchType: "exact" | "normalized" | "unmatched",
 *   startIndex: number,
 *   endIndex: number,
 *   statusFlag: string | null
 * }}
 */
export function findQuoteSpan(rawText, quote) {
  if (typeof rawText !== "string" || typeof quote !== "string" || quote.trim() === "") {
    return {
      verified: false,
      matchType: "unmatched",
      startIndex: -1,
      endIndex: -1,
      statusFlag: "Unverified — Needs Review",
    };
  }

  // Pass 1: Exact substring match
  const exactIndex = rawText.indexOf(quote);
  if (exactIndex !== -1) {
    return {
      verified: true,
      matchType: "exact",
      startIndex: exactIndex,
      endIndex: exactIndex + quote.length,
      statusFlag: null,
    };
  }

  // Pass 2: Normalized match with indexMap back to rawText
  const { normalized: normRaw, spans } = normalizeWithIndexMap(rawText);
  const { normalized: normQuote } = normalizeWithIndexMap(quote);

  if (normQuote.length > 0) {
    const normIndex = normRaw.indexOf(normQuote);
    if (normIndex !== -1) {
      const startIndex = spans[normIndex].start;
      const endIndex = spans[normIndex + normQuote.length - 1].end;
      return {
        verified: true,
        matchType: "normalized",
        startIndex,
        endIndex,
        statusFlag: null,
      };
    }
  }

  // Pass 3: Safety fallback — never allow an unmatched quote to pass as confirmed
  return {
    verified: false,
    matchType: "unmatched",
    startIndex: -1,
    endIndex: -1,
    statusFlag: "Unverified — Needs Review",
  };
}

/**
 * Verifies a single item's quote against `rawText` and returns an annotated clone.
 *
 * @param {string} rawText
 * @param {object} item
 * @param {boolean} requireQuote - Whether a missing/null quote should be treated as unmatched.
 * @returns {{ annotated: object, checked: boolean, verified: boolean }}
 */
function verifyItemQuote(rawText, item, requireQuote) {
  const hasQuote = typeof item?.quote === "string" && item.quote.trim() !== "";
  if (!hasQuote && !requireQuote) {
    return {
      annotated: { ...item },
      checked: false,
      verified: true,
    };
  }

  const span = findQuoteSpan(rawText, item?.quote);
  return {
    annotated: {
      ...item,
      ...span,
    },
    checked: true,
    verified: span.verified,
  };
}

/**
 * Audits all quote-bearing sections of an analysis object against `rawText`.
 * Never mutates the input `analysis`.
 *
 * @param {string} rawText - The original client input text.
 * @param {object} analysis - Parsed analysis conforming to the BriefReady data contract.
 * @returns {{
 *   verifiedAnalysis: object,
 *   verificationSummary: {
 *     totalQuotes: number,
 *     verifiedCount: number,
 *     unmatchedCount: number,
 *     allVerified: boolean
 *   }
 * }}
 */
export function verifyAnalysisQuotes(rawText, analysis) {
  const safeAnalysis = analysis && typeof analysis === "object" ? analysis : {};
  let totalQuotes = 0;
  let verifiedCount = 0;
  let unmatchedCount = 0;

  const auditList = (list, requireQuote, prefix) => {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item === "object" && !Array.isArray(item))
      .map((item, idx) => {
        const normalizedItem = {
          ...item,
          id:
            typeof item.id === "string" && item.id.trim()
              ? item.id
              : `${prefix}${idx + 1}`,
        };
        const { annotated, checked, verified } = verifyItemQuote(
          rawText,
          normalizedItem,
          requireQuote
        );
        if (checked) {
          totalQuotes += 1;
          if (verified) {
            verifiedCount += 1;
          } else {
            unmatchedCount += 1;
          }
        }
        return annotated;
      });
  };

  const verifiedAnalysis = {
    ...safeAnalysis,
    confirmed: auditList(safeAnalysis.confirmed, true, "c"),
    unclear: auditList(safeAnalysis.unclear, true, "u"),
    missing: Array.isArray(safeAnalysis.missing)
      ? safeAnalysis.missing.filter((m) => m && typeof m === "object")
      : [],
    deliverables: auditList(safeAnalysis.deliverables, true, "d"),
    briefFields: auditList(safeAnalysis.briefFields, false, "bf"),
    responsibilities: auditList(safeAnalysis.responsibilities, false, "r"),
    clientQuestions: Array.isArray(safeAnalysis.clientQuestions)
      ? safeAnalysis.clientQuestions.filter((q) => q && typeof q === "object")
      : [],
  };

  return {
    verifiedAnalysis,
    verificationSummary: {
      totalQuotes,
      verifiedCount,
      unmatchedCount,
      allVerified: unmatchedCount === 0,
    },
  };
}

/**
 * Builds sorted, strictly non-overlapping text segments for highlighting verified
 * confirmed and unclear quotes inside `rawText`.
 * Joining `segments.map(s => s.text).join("")` is guaranteed to equal `rawText`.
 * When spans from `confirmed` and `unclear` overlap or share identical bounds,
 * `"unclear"` takes priority while preserving all IDs in `itemIds`.
 *
 * @param {string} rawText - The original client input text.
 * @param {object} verifiedAnalysis - Output `verifiedAnalysis` from `verifyAnalysisQuotes`.
 * @returns {Array<{
 *   text: string,
 *   type: "plain" | "confirmed" | "unclear",
 *   itemId: string | null,
 *   itemIds: string[]
 * }>}
 */
export function buildHighlightRanges(rawText, verifiedAnalysis) {
  if (typeof rawText !== "string" || rawText.length === 0) {
    return [];
  }

  const spans = [];
  const collectSpans = (items, type) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (
        item?.verified === true &&
        typeof item.startIndex === "number" &&
        typeof item.endIndex === "number" &&
        item.startIndex >= 0 &&
        item.endIndex > item.startIndex &&
        item.endIndex <= rawText.length
      ) {
        spans.push({
          type,
          id: item.id,
          startIndex: item.startIndex,
          endIndex: item.endIndex,
        });
      }
    }
  };

  collectSpans(verifiedAnalysis?.unclear, "unclear");
  collectSpans(verifiedAnalysis?.confirmed, "confirmed");

  if (spans.length === 0) {
    return [{ text: rawText, type: "plain", itemId: null, itemIds: [] }];
  }

  // Collect all unique boundary indices across rawText and active spans
  const boundarySet = new Set([0, rawText.length]);
  for (const s of spans) {
    boundarySet.add(s.startIndex);
    boundarySet.add(s.endIndex);
  }
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  const rawSegments = [];
  for (let i = 0; i < boundaries.length - 1; i += 1) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (start === end) continue;

    const covering = spans.filter((s) => s.startIndex <= start && s.endIndex >= end);
    if (covering.length === 0) {
      rawSegments.push({
        text: rawText.slice(start, end),
        type: "plain",
        itemId: null,
        itemIds: [],
      });
    } else {
      const unclearCovering = covering.filter((s) => s.type === "unclear");
      const confirmedCovering = covering.filter((s) => s.type === "confirmed");
      const type = unclearCovering.length > 0 ? "unclear" : "confirmed";
      // Order unclear IDs first when prioritized, then confirmed IDs, deduplicated
      const orderedIds = Array.from(
        new Set([...unclearCovering, ...confirmedCovering].map((s) => s.id))
      );

      rawSegments.push({
        text: rawText.slice(start, end),
        type,
        itemId: orderedIds[0] ?? null,
        itemIds: orderedIds,
      });
    }
  }

  // Merge adjacent segments with identical type and itemIds
  const merged = [];
  for (const seg of rawSegments) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.type === seg.type &&
      prev.itemIds.length === seg.itemIds.length &&
      prev.itemIds.every((id, idx) => id === seg.itemIds[idx])
    ) {
      prev.text += seg.text;
    } else {
      merged.push(seg);
    }
  }

  return merged;
}
