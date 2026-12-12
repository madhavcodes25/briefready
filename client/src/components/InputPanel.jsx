import { Sparkles, AlertCircle, WifiOff, ArrowRight, FileText } from "lucide-react";
import { SAMPLE_PRESETS } from "../data/samplePresets";

const TAG_BADGE_STYLES = {
  "High Risk": "border-rose-200 bg-rose-50 text-rose-700",
  "Scope Clash": "border-amber-200 bg-amber-50 text-amber-700",
  "Medium Risk": "border-amber-200 bg-amber-50 text-amber-700",
  "Near Ready": "border-emerald-200 bg-emerald-50 text-emerald-700",
  "Clear Scope": "border-emerald-200 bg-emerald-50 text-emerald-700",
};

/**
 * Initial intake panel for pasting messy client messages or trying
 * one of the 3 built-in demo presets with automatic offline fallback.
 */
export default function InputPanel({
  rawText,
  onChangeText,
  onAnalyze,
  onSelectPreset,
  onTryOfflineDemo,
  isLoading,
  error,
  selectedPreset,
}) {
  const safeText = typeof rawText === "string" ? rawText : "";
  const charCount = safeText.length;
  const trimmedLen = safeText.trim().length;
  const canAnalyze = trimmedLen >= 10 && trimmedLen <= 6000 && !isLoading;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" />
          Zero-Hallucination Scope Audit
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Turn messy client messages into a{" "}
          <span className="text-indigo-600">sign-off ready brief</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
          Paste a WhatsApp thread, email, or voice-note transcript. BriefReady
          audits every claim against the exact client wording, surfaces hidden
          assumptions, and drafts clarifying questions before kickoff.
        </p>
      </div>

      {/* Demo Preset Chips */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Try a realistic client message
          </span>
          <button
            type="button"
            onClick={onTryOfflineDemo}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
          >
            <WifiOff className="h-3.5 w-3.5" />
            Try Offline Demo
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {SAMPLE_PRESETS.map((preset) => {
            const isSelected = selectedPreset?.id === preset.id;
            const tagStyle =
              TAG_BADGE_STYLES[preset.tag] ||
              "border-slate-200 bg-slate-50 text-slate-700";

            return (
              <button
                key={preset.id}
                type="button"
                disabled={isLoading}
                onClick={() => onSelectPreset(preset)}
                className={`group flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all ${
                  isSelected
                    ? "border-indigo-300 bg-indigo-50/50 ring-1 ring-indigo-300"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                } disabled:opacity-60`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <FileText className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600" />
                    {preset.label}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${tagStyle}`}
                  >
                    {preset.tag}
                  </span>
                </div>
                <p className="line-clamp-2 text-xs text-slate-500">
                  {preset.rawText}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Paste Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label
          htmlFor="client-request-input"
          className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500"
        >
          Client Message / Raw Brief
        </label>

        {isLoading ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-indigo-700">
              <span className="h-2 w-2 animate-ping rounded-full bg-indigo-600" />
              Auditing scope, verifying verbatim quotes, and scoring readiness…
            </div>
            <div className="space-y-2 animate-pulse">
              <div className="h-4 w-11/12 rounded bg-slate-200" />
              <div className="h-4 w-9/12 rounded bg-slate-200" />
              <div className="h-4 w-10/12 rounded bg-slate-200" />
              <div className="h-4 w-7/12 rounded bg-slate-200" />
            </div>
          </div>
        ) : (
          <textarea
            id="client-request-input"
            rows={7}
            value={rawText}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder="Paste the client's email, WhatsApp message, or project notes here (10–6,000 characters)..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        )}

        {error && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onTryOfflineDemo}
              className="rounded-md border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100 transition-colors"
            >
              Load Offline Demo Instead
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="tabular-nums">
              {charCount.toLocaleString()} / 6,000 chars
            </span>
            {trimmedLen > 0 && trimmedLen < 10 && (
              <span className="text-amber-600">
                Enter at least 10 characters to analyze
              </span>
            )}
            {trimmedLen > 6000 && (
              <span className="text-rose-600">
                Exceeds 6,000 character limit
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!canAnalyze}
            onClick={onAnalyze}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {isLoading ? "Analyzing…" : "Analyze Request"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
