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
import { analyzeRequest, checkHealth, saveDraft } from "./services/api";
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

export default function App() {
  const [rawText, setRawText] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [activeTab, setActiveTab] = useState("audit");
  const [activeItemId, setActiveItemId] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [offlineDemoMode, setOfflineDemoMode] = useState(false);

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
    return verifyAnalysisQuotes(rawText, analysis);
  }, [rawText, analysis]);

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
    setOfflineDemoMode(false);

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
    setAnalysis(preset.mockAnalysis);
    setOfflineDemoMode(true);
    setError(null);
    setActiveTab("audit");
    setActiveItemId(null);
  };

  const handleEditRequest = () => {
    setAnalysis(null);
    setActiveItemId(null);
    setError(null);
  };

  const handleSelectHighlight = (itemId) => {
    if (!itemId) return;
    setActiveItemId(itemId);
    setActiveTab("audit");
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
    setAnalysis(draft.updatedBrief || draft.analysis || null);
    setOfflineDemoMode(false);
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
              engine verification, editing, and export.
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
                verifiedAnalysis={verifiedAnalysis}
                activeItemId={activeItemId}
                onSelectHighlight={handleSelectHighlight}
                onEditRequest={handleEditRequest}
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
        analysis={verifiedAnalysis}
        onLoadDraft={handleLoadDraft}
      />
    </div>
  );
}
