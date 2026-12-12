/**
 * @fileoverview Deterministic Scope Readiness & Risk Scorer for BriefReady.
 * Computes a transparent 0-100 readiness score, risk tier, UI color token,
 * and granular breakdown from a verified analysis object.
 */

const BASE_SCORE = 15;
const BRIEF_FIELDS_MAX_WEIGHT = 60;
const RESPONSIBILITIES_MAX_WEIGHT = 25;
const UNCLEAR_PENALTY = 4;
const HIGH_MISSING_PENALTY = 5;
const CONTRADICTION_PENALTY = 8;
const UNMATCHED_QUOTE_PENALTY = 15;

/**
 * Counts items with `verified === false` across all quote-bearing sections.
 *
 * @param {object} analysis
 * @returns {number}
 */
function countUnmatchedQuotes(analysis) {
  const sections = [
    analysis?.confirmed,
    analysis?.unclear,
    analysis?.deliverables,
    analysis?.briefFields,
    analysis?.responsibilities,
    analysis?.contradictions,
    analysis?.hiddenDependencies,
  ];
  let count = 0;
  for (const list of sections) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item?.verified === false) {
        count += 1;
      }
    }
  }
  if (Array.isArray(analysis?.clientQuestions)) {
    for (const q of analysis.clientQuestions) {
      if (q?.answered === true && q?.answerVerified === false) {
        count += 1;
      }
    }
  }
  return count;
}

/**
 * Calculates a deterministic 0-100 readiness score for a verified brief analysis.
 *
 * Scoring breakdown:
 * - Base score: 15 pts
 * - Brief fields: up to 60 pts (`Client Quoted` = 1.0, `Builder Proposed` = 0.5, `TBC` = 0)
 * - Responsibilities: up to 25 pts (non-TBC owner = 1.0)
 * - Penalties: -4 per unclear item, -5 per High-importance missing item, -15 per unmatched quote
 * - Clamped to [0, 100] and rounded to nearest integer.
 *
 * @param {object} verifiedAnalysis - Analysis object (ideally output from `verifyAnalysisQuotes`).
 * @returns {{
 *   score: number,
 *   tier: "Not Ready — High Scope Creep Risk" | "Needs Clarification" | "Ready for Sign-Off",
 *   colorToken: "red" | "amber" | "emerald",
 *   breakdown: {
 *     confirmedFields: number,
 *     proposedFields: number,
 *     tbcFields: number,
 *     unclearCount: number,
 *     highRiskMissingCount: number,
 *     unmatchedQuotesCount: number,
 *     assignedResponsibilities: number,
 *     totalResponsibilities: number
 *   }
 * }}
 */
export function calculateReadinessScore(verifiedAnalysis) {
  const analysis = verifiedAnalysis && typeof verifiedAnalysis === "object" ? verifiedAnalysis : {};
  const briefFields = Array.isArray(analysis.briefFields) ? analysis.briefFields : [];
  const responsibilities = Array.isArray(analysis.responsibilities) ? analysis.responsibilities : [];
  const unclear = Array.isArray(analysis.unclear) ? analysis.unclear : [];
  const missing = Array.isArray(analysis.missing) ? analysis.missing : [];
  const contradictions = Array.isArray(analysis.contradictions)
    ? analysis.contradictions.filter(Boolean)
    : [];

  let confirmedFields = 0;
  let proposedFields = 0;
  let tbcFields = 0;

  for (const field of briefFields) {
    if (field?.provenance === "Client Quoted") {
      confirmedFields += 1;
    } else if (field?.provenance === "Builder Proposed") {
      proposedFields += 1;
    } else {
      tbcFields += 1;
    }
  }

  const totalFields = briefFields.length;
  const fieldCredit = confirmedFields * 1.0 + proposedFields * 0.5;
  const fieldScore =
    totalFields > 0 ? (fieldCredit / totalFields) * BRIEF_FIELDS_MAX_WEIGHT : 0;

  const totalResponsibilities = responsibilities.length;
  const assignedResponsibilities = responsibilities.filter(
    (r) => r?.owner && r.owner !== "TBC"
  ).length;
  const respScore =
    totalResponsibilities > 0
      ? (assignedResponsibilities / totalResponsibilities) * RESPONSIBILITIES_MAX_WEIGHT
      : 0;

  const unclearCount = unclear.length;
  const highRiskMissingCount = missing.filter((m) => m?.importance === "High").length;
  const contradictionsCount = contradictions.length;
  const unmatchedQuotesCount = countUnmatchedQuotes(analysis);

  const rawScore =
    BASE_SCORE +
    fieldScore +
    respScore -
    unclearCount * UNCLEAR_PENALTY -
    highRiskMissingCount * HIGH_MISSING_PENALTY -
    contradictionsCount * CONTRADICTION_PENALTY -
    unmatchedQuotesCount * UNMATCHED_QUOTE_PENALTY;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  let tier;
  let colorToken;
  if (score < 45) {
    tier = "Not Ready — High Scope Creep Risk";
    colorToken = "red";
  } else if (score < 75) {
    tier = "Needs Clarification";
    colorToken = "amber";
  } else {
    tier = "Ready for Sign-Off";
    colorToken = "emerald";
  }

  return {
    score,
    tier,
    colorToken,
    breakdown: {
      confirmedFields,
      proposedFields,
      tbcFields,
      unclearCount,
      highRiskMissingCount,
      contradictionsCount,
      unmatchedQuotesCount,
      assignedResponsibilities,
      totalResponsibilities,
    },
  };
}
