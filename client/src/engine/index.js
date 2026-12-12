/**
 * @fileoverview Public barrel exports for the BriefReady verification & scope-auditing engine.
 */

export {
  findQuoteSpan,
  verifyAnalysisQuotes,
  buildHighlightRanges,
} from "./quoteVerifier.js";

export {
  updateBriefField,
  cycleResponsibilityOwner,
  toggleDeliverable,
} from "./provenanceManager.js";

export { calculateReadinessScore } from "./readinessScorer.js";

export {
  formatClientQuestions,
  formatProjectBrief,
} from "./exportFormatter.js";
