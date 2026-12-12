import { useEffect, useMemo, useRef } from "react";
import { PencilLine, Quote } from "lucide-react";
import { buildHighlightRanges } from "../engine";

/**
 * Sticky left-hand panel displaying the exact original client message with
 * verified confirmed (emerald) and unclear (amber) quote highlights and
 * bidirectional Click-to-Trace scrolling.
 */
export default function SourceViewer({
  rawText,
  verifiedAnalysis,
  activeItemId,
  onSelectHighlight,
  onEditRequest,
}) {
  const spanRefs = useRef(new Map());

  const segments = useMemo(
    () => buildHighlightRanges(rawText, verifiedAnalysis),
    [rawText, verifiedAnalysis]
  );

  useEffect(() => {
    if (!activeItemId) return;
    const targetEl = spanRefs.current.get(activeItemId);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeItemId]);

  const setSpanRef = (itemIds, el) => {
    if (!Array.isArray(itemIds)) return;
    for (const id of itemIds) {
      if (el) {
        spanRefs.current.set(id, el);
      } else {
        spanRefs.current.delete(id);
      }
    }
  };

  return (
    <aside className="lg:sticky lg:top-20">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Quote className="h-3.5 w-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Original Client Message
              </h2>
              <p className="text-[11px] text-slate-500">
                Click any highlight to trace its audit card
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onEditRequest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <PencilLine className="h-3.5 w-3.5" />
            Edit / New Request
          </button>
        </div>

        {/* Highlighted Body */}
        <div className="max-h-[60vh] overflow-y-auto px-5 py-4 text-sm leading-7 text-slate-800 whitespace-pre-wrap">
          {segments.length === 0 ? (
            <span className="text-slate-400">No source text loaded.</span>
          ) : (
            segments.map((seg, idx) => {
              if (seg.type === "plain") {
                return <span key={idx}>{seg.text}</span>;
              }

              const isActive =
                activeItemId &&
                (seg.itemId === activeItemId ||
                  (Array.isArray(seg.itemIds) &&
                    seg.itemIds.includes(activeItemId)));

              const highlightClass =
                seg.type === "unclear"
                  ? "bg-amber-50 text-amber-950 border-b-2 border-amber-400 hover:bg-amber-100"
                  : "bg-emerald-50 text-emerald-950 border-b-2 border-emerald-400 hover:bg-emerald-100";

              return (
                <button
                  key={`${seg.itemId || "seg"}-${idx}`}
                  type="button"
                  ref={(el) => setSpanRef(seg.itemIds, el)}
                  onClick={() =>
                    onSelectHighlight?.(seg.itemId, seg.type, seg.itemIds)
                  }
                  className={`inline cursor-pointer rounded px-0.5 text-left transition-all ${highlightClass} ${
                    isActive
                      ? "ring-2 ring-indigo-600 ring-offset-1 trace-active-ring"
                      : ""
                  }`}
                >
                  {seg.text}
                </button>
              );
            })
          )}
        </div>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 rounded-b-2xl text-[11px] text-slate-600">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400 bg-emerald-100" />
              Confirmed Quote
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-amber-400 bg-amber-100" />
              Unclear / Vague
            </span>
          </div>
          <span className="tabular-nums text-slate-400">
            {(typeof rawText === "string" ? rawText.length : 0).toLocaleString()} chars
          </span>
        </div>
      </div>
    </aside>
  );
}
