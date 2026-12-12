import { describe, it, expect } from "vitest";
import { SAMPLE_PRESETS } from "../../data/samplePresets.js";
import {
  findQuoteSpan,
  verifyAnalysisQuotes,
  buildHighlightRanges,
  updateBriefField,
  cycleResponsibilityOwner,
  toggleDeliverable,
  calculateReadinessScore,
  formatClientQuestions,
  formatProjectBrief,
} from "../index.js";

describe("BriefReady Verification Engine", () => {
  describe("SAMPLE_PRESETS verification", () => {
    it("verifies all 3 presets with allVerified: true and unmatchedCount === 0", () => {
      expect(SAMPLE_PRESETS).toHaveLength(3);

      for (const preset of SAMPLE_PRESETS) {
        const { verificationSummary } = verifyAnalysisQuotes(
          preset.rawText,
          preset.mockAnalysis
        );
        expect(verificationSummary.allVerified).toBe(true);
        expect(verificationSummary.unmatchedCount).toBe(0);
        expect(verificationSummary.verifiedCount).toBe(
          verificationSummary.totalQuotes
        );
        expect(verificationSummary.totalQuotes).toBeGreaterThan(0);
      }
    });
  });

  describe("quoteVerifier.js", () => {
    it("performs Pass 1 exact substring match", () => {
      const rawText = "We need a modern website for my bakery ASAP.";
      const span = findQuoteSpan(rawText, "website for my bakery");
      expect(span).toEqual({
        verified: true,
        matchType: "exact",
        startIndex: 17,
        endIndex: 38,
        statusFlag: null,
      });
      expect(rawText.slice(span.startIndex, span.endIndex)).toBe(
        "website for my bakery"
      );
    });

    it("performs Pass 2 normalized match across smart quotes, casing, and newlines", () => {
      const rawText = "Client wrote:\n“We\u2019ll provide   all\nproject   photos.”";
      const quote = `we'll provide all project photos.`;
      const span = findQuoteSpan(rawText, quote);

      expect(span.verified).toBe(true);
      expect(span.matchType).toBe("normalized");
      expect(span.statusFlag).toBeNull();
      expect(rawText.slice(span.startIndex, span.endIndex)).toBe(
        "We\u2019ll provide   all\nproject   photos."
      );
    });

    it("flags hallucinated or unmatched quotes via Pass 3 safety fallback", () => {
      const rawText = "Build a 4-page portfolio website.";
      const span = findQuoteSpan(rawText, "including Stripe subscription billing");

      expect(span).toEqual({
        verified: false,
        matchType: "unmatched",
        startIndex: -1,
        endIndex: -1,
        statusFlag: "Unverified — Needs Review",
      });
    });

    it("annotates hallucinated quotes in verifyAnalysisQuotes without mutating input", () => {
      const rawText = "Build a simple bakery website.";
      const analysis = {
        projectTitle: "Bakery",
        confirmed: [
          { id: "c1", category: "Deliverable", statement: "Bakery site", quote: "bakery website" },
          { id: "c2", category: "Feature", statement: "Blog", quote: "weekly blog" },
        ],
        unclear: [],
        deliverables: [],
        briefFields: [
          { id: "bf1", label: "Deadline", value: "To be confirmed", quote: null, provenance: "TBC" },
        ],
        responsibilities: [],
      };
      const snapshot = JSON.stringify(analysis);

      const { verifiedAnalysis, verificationSummary } = verifyAnalysisQuotes(
        rawText,
        analysis
      );

      expect(JSON.stringify(analysis)).toBe(snapshot);
      expect(verificationSummary).toEqual({
        totalQuotes: 2,
        verifiedCount: 1,
        unmatchedCount: 1,
        allVerified: false,
      });
      expect(verifiedAnalysis.confirmed[0].verified).toBe(true);
      expect(verifiedAnalysis.confirmed[1].verified).toBe(false);
      expect(verifiedAnalysis.confirmed[1].statusFlag).toBe(
        "Unverified — Needs Review"
      );
    });

    it("builds lossless highlight ranges and prioritizes unclear on overlapping/identical spans", () => {
      const rawText = "Need a modern website with a way for people to contact me ASAP.";
      const analysis = {
        confirmed: [
          { id: "c1", quote: "a way for people to contact me" },
          { id: "c2", quote: "modern website" },
        ],
        unclear: [
          { id: "u1", quote: "a way for people to contact me" },
          { id: "u2", quote: "modern" },
        ],
        deliverables: [],
        briefFields: [],
        responsibilities: [],
      };

      const { verifiedAnalysis } = verifyAnalysisQuotes(rawText, analysis);
      const ranges = buildHighlightRanges(rawText, verifiedAnalysis);

      // Lossless reconstruction check
      expect(ranges.map((r) => r.text).join("")).toBe(rawText);

      // "modern" (unclear u2) overlaps start of "modern website" (confirmed c2)
      const modernSeg = ranges.find((r) => r.text === "modern");
      expect(modernSeg.type).toBe("unclear");
      expect(modernSeg.itemId).toBe("u2");
      expect(modernSeg.itemIds).toEqual(["u2", "c2"]);

      // " website" should remain confirmed c2
      const websiteSeg = ranges.find((r) => r.text === " website");
      expect(websiteSeg.type).toBe("confirmed");
      expect(websiteSeg.itemId).toBe("c2");

      // Identical span "a way for people to contact me" -> unclear u1 prioritized, both IDs kept
      const contactSeg = ranges.find(
        (r) => r.text === "a way for people to contact me"
      );
      expect(contactSeg.type).toBe("unclear");
      expect(contactSeg.itemId).toBe("u1");
      expect(contactSeg.itemIds).toEqual(["u1", "c1"]);
    });
  });

  describe("provenanceManager.js", () => {
    it("immutably updates briefFields between TBC, Builder Proposed, and Client Quoted", () => {
      const base = SAMPLE_PRESETS[2].mockAnalysis; // detailed-brief
      const snapshot = JSON.stringify(base);

      // 1. Edit a Client Quoted field (bf2: Deadline "May 20") -> Builder Proposed
      const proposed = updateBriefField(base, "bf2", "June 1");
      expect(JSON.stringify(base)).toBe(snapshot);
      const bf2Proposed = proposed.briefFields.find((f) => f.id === "bf2");
      expect(bf2Proposed.value).toBe("June 1");
      expect(bf2Proposed.provenance).toBe("Builder Proposed");
      expect(bf2Proposed.pendingConfirmation).toBe(true);
      expect(bf2Proposed.originalValue).toBe("May 20");

      // 2. Restore original quoted value -> Client Quoted
      const restored = updateBriefField(proposed, "bf2", "May 20");
      const bf2Restored = restored.briefFields.find((f) => f.id === "bf2");
      expect(bf2Restored.value).toBe("May 20");
      expect(bf2Restored.provenance).toBe("Client Quoted");
      expect(bf2Restored.pendingConfirmation).toBe(false);

      // 3. Clear or set "to be confirmed" -> TBC
      const cleared = updateBriefField(restored, "bf2", "  to be confirmed ");
      const bf2Cleared = cleared.briefFields.find((f) => f.id === "bf2");
      expect(bf2Cleared.value).toBe("To be confirmed");
      expect(bf2Cleared.provenance).toBe("TBC");
      expect(bf2Cleared.pendingConfirmation).toBe(false);
    });

    it("cycles and explicitly sets responsibility owners immutably", () => {
      const base = SAMPLE_PRESETS[0].mockAnalysis;
      // r2 starts as TBC -> Client -> Builder -> TBC
      const step1 = cycleResponsibilityOwner(base, "r2");
      expect(step1.responsibilities.find((r) => r.id === "r2").owner).toBe("Client");
      expect(base.responsibilities.find((r) => r.id === "r2").owner).toBe("TBC");

      const step2 = cycleResponsibilityOwner(step1, "r2");
      expect(step2.responsibilities.find((r) => r.id === "r2").owner).toBe("Builder");

      const step3 = cycleResponsibilityOwner(step2, "r2");
      expect(step3.responsibilities.find((r) => r.id === "r2").owner).toBe("TBC");

      const explicit = cycleResponsibilityOwner(base, "r2", "Builder");
      expect(explicit.responsibilities.find((r) => r.id === "r2").owner).toBe("Builder");
    });

    it("toggles deliverable completion immutably", () => {
      const base = SAMPLE_PRESETS[0].mockAnalysis;
      const toggled = toggleDeliverable(base, "d1");

      expect(base.deliverables.find((d) => d.id === "d1").completed).toBe(false);
      expect(toggled.deliverables.find((d) => d.id === "d1").completed).toBe(true);
    });
  });

  describe("readinessScorer.js", () => {
    it("ranks vague-whatsapp lower than detailed-brief", () => {
      const vagueVerified = verifyAnalysisQuotes(
        SAMPLE_PRESETS[0].rawText,
        SAMPLE_PRESETS[0].mockAnalysis
      ).verifiedAnalysis;
      const detailedVerified = verifyAnalysisQuotes(
        SAMPLE_PRESETS[2].rawText,
        SAMPLE_PRESETS[2].mockAnalysis
      ).verifiedAnalysis;

      const vagueScore = calculateReadinessScore(vagueVerified);
      const detailedScore = calculateReadinessScore(detailedVerified);

      expect(vagueScore.score).toBeLessThan(45);
      expect(vagueScore.tier).toBe("Not Ready — High Scope Creep Risk");
      expect(vagueScore.colorToken).toBe("red");

      expect(detailedScore.score).toBeGreaterThan(vagueScore.score);
      expect(detailedScore.score).toBeGreaterThanOrEqual(45);
    });

    it("increases score when TBC field becomes Builder Proposed and penalizes hallucinations", () => {
      const detailed = SAMPLE_PRESETS[2];
      const { verifiedAnalysis } = verifyAnalysisQuotes(
        detailed.rawText,
        detailed.mockAnalysis
      );
      const initialScore = calculateReadinessScore(verifiedAnalysis);

      const updated = updateBriefField(verifiedAnalysis, "bf5", "Vercel + Namecheap");
      const proposedScore = calculateReadinessScore(updated);
      expect(proposedScore.score).toBeGreaterThan(initialScore.score);
      expect(proposedScore.breakdown.proposedFields).toBe(1);

      // Inject an unmatched quote
      const withHallucination = {
        ...verifiedAnalysis,
        confirmed: [
          ...verifiedAnalysis.confirmed,
          { id: "c99", quote: "nonexistent quote", verified: false },
        ],
      };
      const penalizedScore = calculateReadinessScore(withHallucination);
      expect(penalizedScore.score).toBeLessThan(initialScore.score);
      expect(penalizedScore.breakdown.unmatchedQuotesCount).toBe(1);
    });
  });

  describe("exportFormatter.js", () => {
    it("formats clientQuestions sorted by priority across whatsapp, email, and plain", () => {
      const analysis = SAMPLE_PRESETS[2].mockAnalysis;

      const wa = formatClientQuestions(analysis, "whatsapp");
      expect(wa).toContain("*Architecture Studio Portfolio*");
      expect(wa).toContain("1. [High]");
      expect(wa).toContain("2. [Medium]");
      expect(wa).toContain("3. [Low]");
      expect(wa).toContain("(A)");
      expect(wa).toContain("(B)");
      expect(wa).toContain("(C)");

      const email = formatClientQuestions(analysis, "email");
      expect(email).toContain("Subject: Quick clarifications needed for Architecture Studio Portfolio");
      expect(email).toContain("Best regards,");

      const plain = formatClientQuestions(analysis, "plain");
      expect(plain.startsWith("1. [High]")).toBe(true);
    });

    it("formats project brief with provenance tags and Scope Boundary toggle", () => {
      const base = SAMPLE_PRESETS[2].mockAnalysis;
      const withProposed = updateBriefField(base, "bf5", "Netlify");

      const mdWithBoundary = formatProjectBrief(withProposed, {
        includeScopeBoundary: true,
        format: "markdown",
      });
      expect(mdWithBoundary).toContain("# Architecture Studio Portfolio");
      expect(mdWithBoundary).toContain("*(Pending client confirmation)*");
      expect(mdWithBoundary).toContain("- [ ] **4-Page Portfolio Website**");
      expect(mdWithBoundary).toContain("| Asset / Task | Owner | Source |");
      expect(mdWithBoundary).toContain("## Scope Boundary");
      expect(mdWithBoundary).toContain("Only Confirmed items");

      const plainNoBoundary = formatProjectBrief(withProposed, {
        includeScopeBoundary: false,
        format: "plain",
      });
      expect(plainNoBoundary).toContain("(Pending client confirmation)");
      expect(plainNoBoundary).not.toContain("SCOPE BOUNDARY");
    });
  });

  describe("Partial & null-array resilience", () => {
    it("handles null arrays, null entries, and missing ids without throwing", () => {
      const rawText = "Build a 2-page site.";
      const partialAnalysis = {
        projectTitle: "",
        confirmed: [null, { statement: "2-page site", quote: "2-page site" }],
        unclear: null,
        missing: [null, { field: "Budget", importance: "High", reason: "No cap." }],
        briefFields: [null, { label: "Scope", value: "2-page site", quote: "2-page site", provenance: "Client Quoted" }],
        deliverables: null,
        responsibilities: [null, { item: "Code", owner: "Builder", quote: null }],
        clientQuestions: [null, { question: "What is your budget?", options: ["<$1k", "$1k+"] }],
      };

      const { verifiedAnalysis, verificationSummary } = verifyAnalysisQuotes(
        rawText,
        partialAnalysis
      );
      expect(verificationSummary.allVerified).toBe(true);
      expect(verifiedAnalysis.confirmed).toHaveLength(1);
      expect(verifiedAnalysis.confirmed[0].id).toBe("c1");
      expect(verifiedAnalysis.unclear).toEqual([]);
      expect(verifiedAnalysis.deliverables).toEqual([]);

      const ranges = buildHighlightRanges(rawText, verifiedAnalysis);
      expect(ranges.map((r) => r.text).join("")).toBe(rawText);

      const readiness = calculateReadinessScore(verifiedAnalysis);
      expect(readiness.score).toBeGreaterThanOrEqual(0);
      expect(readiness.score).toBeLessThanOrEqual(100);

      expect(() => formatClientQuestions(verifiedAnalysis, "whatsapp")).not.toThrow();
      expect(() => formatProjectBrief(verifiedAnalysis)).not.toThrow();
      expect(() => updateBriefField(verifiedAnalysis, "bf1", "Updated")).not.toThrow();
      expect(() => cycleResponsibilityOwner(verifiedAnalysis, "r1")).not.toThrow();
      expect(() => toggleDeliverable(verifiedAnalysis, "d1")).not.toThrow();
    });
  });

  describe("Phase 2: Multi-turn Reply Merge & Contradiction/Iceberg Verification", () => {
    it("verifies contradictions and hiddenDependencies on contradictory-email preset and penalizes score", () => {
      const preset = SAMPLE_PRESETS[1];
      expect(preset.id).toBe("contradictory-email");
      expect(preset.mockAnalysis.contradictions.length).toBeGreaterThan(0);
      expect(preset.mockAnalysis.hiddenDependencies.length).toBeGreaterThan(0);

      const { verifiedAnalysis, verificationSummary } = verifyAnalysisQuotes(
        preset.rawText,
        preset.mockAnalysis
      );
      expect(verificationSummary.allVerified).toBe(true);
      expect(verificationSummary.unmatchedCount).toBe(0);
      expect(verifiedAnalysis.contradictions.every((c) => c.verified === true)).toBe(true);
      expect(verifiedAnalysis.hiddenDependencies.every((hd) => hd.verified === true)).toBe(true);

      const withContradictions = calculateReadinessScore(verifiedAnalysis);
      const withoutContradictions = calculateReadinessScore({
        ...verifiedAnalysis,
        contradictions: [],
      });

      expect(withContradictions.breakdown.contradictionsCount).toBe(
        preset.mockAnalysis.contradictions.length
      );
      expect(withContradictions.score).toBeLessThan(withoutContradictions.score);
    });

    it("verifies multi-turn Reply #1 quotes, answered questions, and highlight ranges", () => {
      const rawText = "Hey, need a bakery website ASAP.";
      const reply1Text = "1A - Launch June 15. Budget is $1,200.";
      const replies = [{ replyNumber: 1, label: "Reply #1", text: reply1Text }];

      const mergedAnalysis = {
        projectTitle: "Bakery Website",
        confirmed: [
          { id: "c1", category: "Deliverable", statement: "Bakery site", quote: "bakery website" },
          {
            id: "c2",
            category: "Constraint",
            statement: "Budget confirmed",
            quote: "Budget is $1,200",
            sourceLabel: "Reply #1",
          },
        ],
        unclear: [
          { id: "u1", term: "ASAP", quote: "ASAP", whyUnclear: "No date", assumptionTrap: "Misaligned launch." },
        ],
        missing: [],
        briefFields: [
          {
            id: "bf1",
            label: "Budget",
            value: "$1,200",
            quote: "Budget is $1,200",
            provenance: "Client Quoted",
            sourceLabel: "Reply #1",
          },
          {
            id: "bf2",
            label: "Deadline",
            value: "June 15",
            quote: "June 15",
            provenance: "Client Quoted",
            sourceLabel: "Reply #1",
          },
        ],
        deliverables: [],
        responsibilities: [],
        clientQuestions: [
          {
            id: "q1",
            priority: "High",
            question: "Target launch date?",
            options: ["June 15", "July 1"],
            resolvesField: "Deadline",
            answered: true,
            answerQuote: "Launch June 15",
            sourceLabel: "Reply #1",
          },
          {
            id: "q2",
            priority: "Medium",
            question: "Who owns hosting?",
            options: ["Client", "Builder"],
            resolvesField: "Hosting",
            answered: false,
            answerQuote: null,
          },
        ],
      };

      const { verifiedAnalysis, verificationSummary } = verifyAnalysisQuotes(
        rawText,
        mergedAnalysis,
        replies
      );
      expect(verificationSummary.allVerified).toBe(true);
      expect(verificationSummary.unmatchedCount).toBe(0);
      expect(verifiedAnalysis.clientQuestions[0].answerVerified).toBe(true);

      // Original turn highlights only original quotes
      const originalRanges = buildHighlightRanges(rawText, verifiedAnalysis, null);
      expect(originalRanges.map((r) => r.text).join("")).toBe(rawText);
      expect(originalRanges.some((r) => r.itemId === "c1")).toBe(true);
      expect(originalRanges.some((r) => r.itemId === "bf1")).toBe(false);

      // Reply #1 highlights Reply #1 quotes (briefFields, confirmed, answered questions)
      const replyRanges = buildHighlightRanges(reply1Text, verifiedAnalysis, "Reply #1");
      expect(replyRanges.map((r) => r.text).join("")).toBe(reply1Text);
      expect(replyRanges.some((r) => r.type === "confirmed")).toBe(true);

      // Exported questions skip already-answered q1
      const exportedQuestions = formatClientQuestions(verifiedAnalysis, "plain");
      expect(exportedQuestions).not.toContain("Target launch date?");
      expect(exportedQuestions).toContain("Who owns hosting?");
    });

    it("flags hallucinated quotes in Reply #1 or contradictions as unverified", () => {
      const rawText = "Simple 1-page site.";
      const replies = [{ replyNumber: 1, label: "Reply #1", text: "Budget is $500." }];
      const badAnalysis = {
        confirmed: [],
        unclear: [],
        deliverables: [],
        briefFields: [
          {
            id: "bf1",
            label: "Budget",
            value: "$5,000",
            quote: "Budget is $5,000",
            provenance: "Client Quoted",
            sourceLabel: "Reply #1",
          },
        ],
        responsibilities: [],
        contradictions: [
          {
            id: "x1",
            title: "Fake Clash",
            quoteA: "Simple 1-page site",
            quoteB: "fabricated requirement",
            explanation: "Mismatch.",
          },
        ],
        hiddenDependencies: [],
        clientQuestions: [],
      };

      const { verifiedAnalysis, verificationSummary } = verifyAnalysisQuotes(
        rawText,
        badAnalysis,
        replies
      );
      expect(verificationSummary.allVerified).toBe(false);
      expect(verificationSummary.unmatchedCount).toBe(2);
      expect(verifiedAnalysis.briefFields[0].verified).toBe(false);
      expect(verifiedAnalysis.contradictions[0].verified).toBe(false);
    });
  });
});
