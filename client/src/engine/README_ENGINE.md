# BriefReady Verification Engine

Pure, framework-agnostic ES Module JavaScript engine for zero-hallucination quote verification, provenance management, scope readiness scoring, and client export formatting.

## API Reference

| Function | Module | Inputs | Output |
| --- | --- | --- | --- |
| `findQuoteSpan(rawText, quote)` | `quoteVerifier.js` | `(rawText: string, quote: string)` | `{ verified, matchType, startIndex, endIndex, statusFlag }` |
| `verifyAnalysisQuotes(rawText, analysis)` | `quoteVerifier.js` | `(rawText: string, analysis: object)` | `{ verifiedAnalysis, verificationSummary }` |
| `buildHighlightRanges(rawText, verifiedAnalysis)` | `quoteVerifier.js` | `(rawText: string, verifiedAnalysis: object)` | `Array<{ text, type, itemId, itemIds }>` |
| `updateBriefField(analysis, fieldId, newValue)` | `provenanceManager.js` | `(analysis: object, fieldId: string, newValue: string)` | Updated `analysis` (immutable) |
| `cycleResponsibilityOwner(analysis, respId, nextOwner)` | `provenanceManager.js` | `(analysis: object, respId: string, nextOwner?: string)` | Updated `analysis` (immutable) |
| `toggleDeliverable(analysis, deliverableId)` | `provenanceManager.js` | `(analysis: object, deliverableId: string)` | Updated `analysis` (immutable) |
| `calculateReadinessScore(verifiedAnalysis)` | `readinessScorer.js` | `(verifiedAnalysis: object)` | `{ score, tier, colorToken, breakdown }` |
| `formatClientQuestions(analysis, channel)` | `exportFormatter.js` | `(analysis: object, channel?: "whatsapp"\|"email"\|"plain")` | Formatted string |
| `formatProjectBrief(analysis, options)` | `exportFormatter.js` | `(analysis: object, { includeScopeBoundary?, format? })` | Formatted brief string |

## React Usage Example

```jsx
import { useMemo, useState } from "react";
import {
  verifyAnalysisQuotes,
  buildHighlightRanges,
  calculateReadinessScore,
  updateBriefField,
  formatClientQuestions,
} from "../engine";

export function AuditWorkspace({ rawText, initialAnalysis }) {
  const [analysis, setAnalysis] = useState(initialAnalysis);

  const { verifiedAnalysis, verificationSummary } = useMemo(
    () => verifyAnalysisQuotes(rawText, analysis),
    [rawText, analysis]
  );

  const highlights = useMemo(
    () => buildHighlightRanges(rawText, verifiedAnalysis),
    [rawText, verifiedAnalysis]
  );

  const readiness = useMemo(
    () => calculateReadinessScore(verifiedAnalysis),
    [verifiedAnalysis]
  );

  const handleFieldEdit = (fieldId, value) => {
    setAnalysis((prev) => updateBriefField(prev, fieldId, value));
  };

  const whatsappMessage = formatClientQuestions(analysis, "whatsapp");
  // ...
}
```
