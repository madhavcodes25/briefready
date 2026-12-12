import { useMemo, useState } from "react";
import {
  MessageSquare,
  Copy,
  Check,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { formatClientQuestions, formatProjectBrief } from "../engine";

const PRIORITY_BADGE = {
  High: "border-rose-200 bg-rose-50 text-rose-700",
  Medium: "border-amber-200 bg-amber-50 text-amber-700",
  Low: "border-slate-200 bg-slate-100 text-slate-700",
};

const CHANNELS = [
  { id: "whatsapp", label: "WhatsApp / Slack" },
  { id: "email", label: "Formal Email" },
  { id: "plain", label: "Plain" },
];

/**
 * Tab 3: Client Questions & Export
 * Displays prioritized clarifying questions with A/B/C option pills,
 * channel-formatted question export, and Markdown Project Brief export.
 */
export default function QuestionsPanel({ verifiedAnalysis }) {
  const [channel, setChannel] = useState("whatsapp");
  const [includeScopeBoundary, setIncludeScopeBoundary] = useState(true);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const questions = useMemo(() => {
    const list = Array.isArray(verifiedAnalysis?.clientQuestions)
      ? verifiedAnalysis.clientQuestions.filter(Boolean)
      : [];
    const order = { High: 0, Medium: 1, Low: 2 };
    return [...list].sort(
      (a, b) => (order[a?.priority] ?? 99) - (order[b?.priority] ?? 99)
    );
  }, [verifiedAnalysis]);

  const formattedQuestions = useMemo(
    () => formatClientQuestions(verifiedAnalysis, channel),
    [verifiedAnalysis, channel]
  );

  const formattedBrief = useMemo(
    () =>
      formatProjectBrief(verifiedAnalysis, {
        includeScopeBoundary,
        format: "markdown",
      }),
    [verifiedAnalysis, includeScopeBoundary]
  );

  const copyToClipboard = async (text, setFlag) => {
    try {
      await navigator.clipboard.writeText(text);
      setFlag(true);
      setTimeout(() => setFlag(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setFlag(true);
      setTimeout(() => setFlag(false), 2000);
    }
  };

  const toggleOption = (questionId, idx) => {
    setSelectedOptions((prev) => ({
      ...prev,
      [questionId]: prev[questionId] === idx ? undefined : idx,
    }));
  };

  return (
    <div className="space-y-6">
      {/* Prioritized Questions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Clarifying Questions ({questions.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Sorted by kickoff priority
          </span>
        </div>

        {questions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            No open questions — scope is ready for sign-off.
          </div>
        ) : (
          <div className="space-y-2.5">
            {questions.map((q, qIdx) => {
              const badgeStyle =
                PRIORITY_BADGE[q.priority] || PRIORITY_BADGE.Medium;
              const options = Array.isArray(q.options) ? q.options : [];
              const chosenIdx = selectedOptions[q.id];
              const isAnswered = q.answered === true;

              return (
                <div
                  key={q.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    isAnswered
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isAnswered ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <Check className="h-3 w-3" />
                          Answered{q.sourceLabel ? ` in ${q.sourceLabel}` : ""}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                        >
                          {q.priority || "Medium"}
                        </span>
                      )}
                      {q.resolvesField && (
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          Resolves: {q.resolvesField}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                      #{qIdx + 1}
                    </span>
                  </div>

                  <p
                    className={`text-sm font-medium ${
                      isAnswered
                        ? "line-through text-slate-400"
                        : "text-slate-900"
                    }`}
                  >
                    {q.question}
                  </p>

                  {isAnswered && q.answerQuote && (
                    <p className="mt-2 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs text-emerald-800 italic">
                      Client replied: "{q.answerQuote}"
                    </p>
                  )}

                  {!isAnswered && options.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {options.map((opt, idx) => {
                        const letter = String.fromCharCode(65 + idx);
                        const isSelected = chosenIdx === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => toggleOption(q.id, idx)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-all text-left ${
                              isSelected
                                ? "border-indigo-400 bg-indigo-50 text-indigo-800 font-medium ring-1 ring-indigo-300"
                                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"
                            }`}
                          >
                            <span
                              className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold ${
                                isSelected
                                  ? "bg-indigo-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {letter}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Channel Formatter & Copy Questions */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {CHANNELS.map((ch) => {
              const active = channel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannel(ch.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              copyToClipboard(formattedQuestions, setCopiedQuestions)
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
          >
            {copiedQuestions ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Questions
              </>
            )}
          </button>
        </div>

        <pre className="max-h-64 overflow-y-auto bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap font-mono">
          {formattedQuestions}
        </pre>
      </section>

      {/* Brief Export Card */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Brief Export (Markdown)
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
              <button
                type="button"
                role="switch"
                aria-checked={includeScopeBoundary}
                onClick={() => setIncludeScopeBoundary((prev) => !prev)}
                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  includeScopeBoundary ? "bg-indigo-600" : "bg-slate-200"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    includeScopeBoundary ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                Include Scope Freeze Boundary Footer
              </span>
            </label>

            <button
              type="button"
              onClick={() => copyToClipboard(formattedBrief, setCopiedBrief)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              {copiedBrief ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Brief (Markdown)
                </>
              )}
            </button>
          </div>
        </div>

        <pre className="max-h-80 overflow-y-auto bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap font-mono">
          {formattedBrief}
        </pre>
      </section>
    </div>
  );
}
