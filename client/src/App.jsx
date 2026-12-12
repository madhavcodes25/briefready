import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  History,
  Save,
  WifiOff,
  FileSearch,
  ClipboardEdit,
  Send,
  Sparkles,
} from "lucide-react";
import {
  verifyAnalysisQuotes,
  calculateReadinessScore,
  updateBriefField,
  cycleResponsibilityOwner,
  toggleDeliverable,
} from "./engine";
import { SAMPLE_PRESETS } from "./data/samplePresets";
import {
  analyzeRequest,
  checkHealth,
  mergeReply,
  saveDraft,
} from "./services/api";
import ReadinessBar from "./components/ReadinessBar";
import InputPanel from "./components/InputPanel";
import SourceViewer from "./components/SourceViewer";
import AuditPanel from "./components/AuditPanel";
import BriefEditor from "./components/BriefEditor";
import QuestionsPanel from "./components/QuestionsPanel";
import DraftsDrawer from "./components/DraftsDrawer";

const TABS = [
  { id: "audit", label: "Scope Audit", icon: FileSearch },
  { id: "brief", label: "Editable Brief", icon: ClipboardEdit },
  { id: "questions", label: "Questions & Export", icon: Send },
];

/**
 * Deterministic offline fallback used ONLY when the user is already in Offline Demo Mode
 * and the backend is unreachable, allowing a full multi-turn demo without an API key.
 */
function applyOfflineDemoReply(currentAnalysis, replyText, replyNumber) {
  const label = `Reply #${replyNumber}`;
  const lower = replyText.toLowerCase();
  const next = structuredClone(currentAnalysis);

  const findExactPhrase = (regex) => {
    const match = replyText.match(regex);
    return match ? match[0] : null;
  };

  // Flip matching TBC briefFields using verbatim substrings from replyText
  next.briefFields = (next.briefFields || []).map((field) => {
    if (field.provenance !== "TBC") return field;
    const fieldLabel = (field.label || "").toLowerCase();
    let quote = null;

    if (fieldLabel.includes("budget")) {
      quote = findExactPhrase(/\$[\d,]+(?:\s*(?:–|-|to)\s*\$?[\d,]+)?/i);
    } else if (fieldLabel.includes("deadline")) {
      quote = findExactPhrase(
        /(?:by\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d+\s+(?:week|weeks|day|days)/i
      );
    } else if (fieldLabel.includes("scope") || fieldLabel.includes("page")) {
      quote = findExactPhrase(/1-page site[^.,]*/i);
    }

    if (!quote) return field;
    return {
      ...field,
      value: quote,
      quote,
      provenance: "Client Quoted",
      sourceLabel: label,
    };
  });

  // Mark answered clientQuestions if shorthand (1A, 2B) or keywords match
  next.clientQuestions = (next.clientQuestions || []).map((q, idx) => {
    if (q.answered) return q;
    const qNum = idx + 1;
    const shorthandMatch = replyText.match(new RegExp(`\\b${qNum}[A-D]\\b`, "i"));
    const resolves = (q.resolvesField || "").toLowerCase();

    let answerQuote = shorthandMatch ? shorthandMatch[0] : null;
    if (!answerQuote && resolves.includes("deadline")) {
      answerQuote = findExactPhrase(
        /(?:target launch[^.,]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})/i
      );
    } else if (!answerQuote && resolves.includes("budget")) {
      answerQuote = findExactPhrase(/budget[^.,]*\$[\d,]+|\$[\d,]+/i);
    } else if (!answerQuote && resolves.includes("contact") && lower.includes("whatsapp")) {
      answerQuote = findExactPhrase(/click-to-whatsapp button|whatsapp[^.,]*/i);
    } else if (!answerQuote && resolves.includes("content") && (lower.includes("photo") || lower.includes("menu text"))) {
      answerQuote = findExactPhrase(/i will send[^.,]*|send all[^.,]*/i);
    } else if (!answerQuote && resolves.includes("login") && lower.includes("email")) {
      answerQuote = findExactPhrase(/email\s*&\s*password[^.,]*/i);
    }

    if (!answerQuote) return q;
    return {
      ...q,
      answered: true,
      answerQuote,
      sourceLabel: label,
    };
  });

  // Assign TBC responsibilities if client confirmed supplying assets
  next.responsibilities = (next.responsibilities || []).map((r) => {
    if (r.owner !== "TBC") return r;
    const itemLower = (r.item || "").toLowerCase();
    if (
      (itemLower.includes("photo") || itemLower.includes("menu") || itemLower.includes("copy")) &&
      (lower.includes("i will send") || lower.includes("we will provide"))
    ) {
      const quote = findExactPhrase(/i will send[^.,]*|we will provide[^.,]*/i);
      if (quote) {
        return { ...r, owner: "Client", quote, sourceLabel: label };
      }
    }
    return r;
  });

  // Resolve Phase 1 vs Phase 2 contradiction if explicitly deferred
  if (lower.includes("phase 2") || lower.includes("1-page site first")) {
    next.contradictions = [];
  }

  // Record a confirmed fact for the reply
  const firstSentence = replyText.split(/[.!?\n]/)[0]?.trim();
  if (firstSentence && replyText.includes(firstSentence)) {
    next.confirmed = [
      ...(next.confirmed || []),
      {
        id: `c_r${replyNumber}_1`,
        category: "Constraint",
        statement: `Client clarified in ${label}: ${firstSentence}`,
        quote: firstSentence,
        sourceLabel: label,
      },
    ];
  }

  return next;
}

export default function App() {
  const [rawText, setRawText] = useState("");
  const [replies, setReplies] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [activeTab, setActiveTab] = useState("audit");
  const [activeItemId, setActiveItemId] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [offlineDemoMode, setOfflineDemoMode] = useState(false);

  const [isMergingReply, setIsMergingReply] = useState(false);
  const [mergeError, setMergeError] = useState(null);

  const [dbConnected, setDbConnected] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [savingQuick, setSavingQuick] = useState(false);
  const [quickSavedMsg, setQuickSavedMsg] = useState(null);

  useEffect(() => {
    let mounted = true;
    checkHealth()
      .then((res) => {
        if (mounted) {
          setDbConnected(Boolean(res?.dbConnected));
        }
      })
      .catch(() => {
        if (mounted) {
          setDbConnected(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const verificationResult = useMemo(() => {
    if (!analysis) return null;
    return verifyAnalysisQuotes(rawText, analysis, replies);
  }, [rawText, analysis, replies]);

  const verifiedAnalysis = verificationResult?.verifiedAnalysis ?? null;
  const verificationSummary = verificationResult?.verificationSummary ?? null;

  const readiness = useMemo(() => {
    if (!verifiedAnalysis) return null;
    return calculateReadinessScore(verifiedAnalysis);
  }, [verifiedAnalysis]);

  const runAnalysis = async (textToAnalyze, fallbackPreset = null) => {
    const trimmed = textToAnalyze.trim();
    if (trimmed.length < 10) return;

    setIsLoading(true);
    setError(null);
    setMergeError(null);
    setOfflineDemoMode(false);
    setReplies([]);

    try {
      const res = await analyzeRequest(trimmed);
      if (!res || !res.analysis || typeof res.analysis !== "object") {
        throw new Error("Server returned an invalid analysis payload.");
      }
      setRawText(typeof res.rawText === "string" && res.rawText ? res.rawText : trimmed);
      setAnalysis(res.analysis);
      setActiveTab("audit");
      setActiveItemId(null);
    } catch (err) {
      if (fallbackPreset?.mockAnalysis) {
        setRawText(fallbackPreset.rawText);
        setAnalysis(fallbackPreset.mockAnalysis);
        setOfflineDemoMode(true);
        setActiveTab("audit");
        setActiveItemId(null);
      } else {
        setError(
          err.message ||
            "Could not reach /api/analyze. Check that the server is running or try Offline Demo."
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectPreset = (preset) => {
    setSelectedPreset(preset);
    setRawText(preset.rawText);
    setError(null);
    runAnalysis(preset.rawText, preset);
  };

  const handleTryOfflineDemo = () => {
    const preset = selectedPreset || SAMPLE_PRESETS[0];
    setSelectedPreset(preset);
    setRawText(preset.rawText);
    setReplies([]);
    setAnalysis(preset.mockAnalysis);
    setOfflineDemoMode(true);
    setError(null);
    setMergeError(null);
    setActiveTab("audit");
    setActiveItemId(null);
  };

  const handleEditRequest = () => {
    setAnalysis(null);
    setReplies([]);
    setActiveItemId(null);
    setError(null);
    setMergeError(null);
  };

  const handleMergeReply = async (replyText) => {
    if (!analysis) return false;
    const replyNumber = replies.length + 1;
    setIsMergingReply(true);
    setMergeError(null);

    try {
      const res = await mergeReply({
        originalRawText: rawText,
        currentAnalysis: analysis,
        clientReplyText: replyText,
        replyNumber,
      });
      if (!res || !res.analysis || typeof res.analysis !== "object") {
        throw new Error("Server returned an invalid merged analysis.");
      }
      const nextReply = {
        replyNumber: res.replyNumber || replyNumber,
        label: res.sourceLabel || `Reply #${replyNumber}`,
        text: res.clientReplyText || replyText,
      };
      setReplies((prev) => [...prev, nextReply]);
      setAnalysis(res.analysis);
      setOfflineDemoMode(false);
      return true;
    } catch (err) {
      if (offlineDemoMode) {
        const merged = applyOfflineDemoReply(analysis, replyText, replyNumber);
        setReplies((prev) => [
          ...prev,
          { replyNumber, label: `Reply #${replyNumber}`, text: replyText },
        ]);
        setAnalysis(merged);
        return true;
      }
      setMergeError(err.message || "Failed to merge client reply.");
      return false;
    } finally {
      setIsMergingReply(false);
    }
  };

  const handleSelectHighlight = (itemId) => {
    if (!itemId) return;
    setActiveItemId(itemId);
    if (itemId.startsWith("bf")) {
      setActiveTab("brief");
    } else if (itemId.startsWith("q")) {
      setActiveTab("questions");
    } else {
      setActiveTab("audit");
    }
  };

  const handleUpdateField = (fieldId, newValue) => {
    setAnalysis((prev) => updateBriefField(prev, fieldId, newValue));
  };

  const handleToggleDeliverable = (deliverableId) => {
    setAnalysis((prev) => toggleDeliverable(prev, deliverableId));
  };

  const handleSelectOwner = (respId, nextOwner) => {
    setAnalysis((prev) => cycleResponsibilityOwner(prev, respId, nextOwner));
  };

  const handleQuickSave = async () => {
    if (!analysis) return;
    if (!dbConnected) {
      setDrawerOpen(true);
      return;
    }
    setSavingQuick(true);
    setQuickSavedMsg(null);
    try {
      await saveDraft({
        rawText,
        replies,
        analysis,
        updatedBrief: analysis,
      });
      setQuickSavedMsg("Saved!");
      setTimeout(() => setQuickSavedMsg(null), 2000);
    } catch {
      setDrawerOpen(true);
    } finally {
      setSavingQuick(false);
    }
  };

  const handleLoadDraft = (draft) => {
    if (!draft) return;
    setRawText(draft.rawText || "");
    setReplies(Array.isArray(draft.replies) ? draft.replies : []);
    setAnalysis(draft.updatedBrief || draft.analysis || null);
    setOfflineDemoMode(false);
    setMergeError(null);
    setActiveTab("audit");
    setActiveItemId(null);
  };

  const hasWorkspace = Boolean(verifiedAnalysis);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleEditRequest}
              className="flex items-center gap-2 text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Sparkles className="h-4 w-4 text-indigo-400" />
              </div>
              <div>
                <span className="text-base font-bold tracking-tight text-slate-900">
                  BriefReady
                </span>
                {verifiedAnalysis?.projectTitle && (
                  <span className="ml-2 hidden sm:inline text-xs font-medium text-slate-500">
                    / {verifiedAnalysis.projectTitle}
                  </span>
                )}
              </div>
            </button>

            {hasWorkspace && verificationSummary && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  verificationSummary.allVerified
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {verificationSummary.allVerified ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified against source
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {verificationSummary.unmatchedCount} quote
                    {verificationSummary.unmatchedCount === 1 ? "" : "s"} need
                    review
                  </>
                )}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {hasWorkspace && readiness && (
              <ReadinessBar readiness={readiness} />
            )}

            {hasWorkspace && (
              <button
                type="button"
                disabled={savingQuick}
                onClick={handleQuickSave}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Save className="h-3.5 w-3.5" />
                {quickSavedMsg || (savingQuick ? "Saving…" : "Save")}
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <History className="h-3.5 w-3.5" />
              History
            </button>
          </div>
        </div>

        {/* Non-intrusive Offline Demo Banner */}
        {offlineDemoMode && (
          <div className="border-t border-indigo-100 bg-indigo-50/80 px-4 py-1.5 text-center text-xs text-indigo-800">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <WifiOff className="h-3.5 w-3.5 text-indigo-600" />
              Offline Demo Mode — Running on local preset analysis with full
              engine verification, multi-turn reply simulation, editing, and export.
            </span>
          </div>
        )}
      </header>

      {/* Main Content */}
      {!hasWorkspace ? (
        <InputPanel
          rawText={rawText}
          onChangeText={(val) => {
            setRawText(val);
            setSelectedPreset(null);
          }}
          onAnalyze={() => runAnalysis(rawText, selectedPreset)}
          onSelectPreset={handleSelectPreset}
          onTryOfflineDemo={handleTryOfflineDemo}
          isLoading={isLoading}
          error={error}
          selectedPreset={selectedPreset}
        />
      ) : (
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            {/* Left Sticky Source Viewer */}
            <div className="lg:col-span-5">
              <SourceViewer
                rawText={rawText}
                replies={replies}
                verifiedAnalysis={verifiedAnalysis}
                activeItemId={activeItemId}
                onSelectHighlight={handleSelectHighlight}
                onEditRequest={handleEditRequest}
                onMergeReply={handleMergeReply}
                isMergingReply={isMergingReply}
                mergeError={mergeError}
                suggestedReply={
                  replies.length === 0 ? selectedPreset?.sampleReply || "" : ""
                }
              />
            </div>

            {/* Right 3-Tab Workspace */}
            <div className="lg:col-span-7 space-y-4">
              {/* Tab Bar */}
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                        isActive
                          ? "bg-slate-900 text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Tab Content */}
              {activeTab === "audit" && (
                <AuditPanel
                  verifiedAnalysis={verifiedAnalysis}
                  activeItemId={activeItemId}
                  onSelectItem={(id) => setActiveItemId(id)}
                />
              )}

              {activeTab === "brief" && (
                <BriefEditor
                  verifiedAnalysis={verifiedAnalysis}
                  onUpdateField={handleUpdateField}
                  onToggleDeliverable={handleToggleDeliverable}
                  onSelectOwner={handleSelectOwner}
                />
              )}

              {activeTab === "questions" && (
                <QuestionsPanel verifiedAnalysis={verifiedAnalysis} />
              )}
            </div>
          </div>
        </main>
      )}

      {/* History / Drafts Drawer */}
      <DraftsDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        dbConnected={dbConnected}
        hasActiveBrief={hasWorkspace}
        rawText={rawText}
        replies={replies}
        analysis={verifiedAnalysis}
        onLoadDraft={handleLoadDraft}
      />
    </div>
  );
}
