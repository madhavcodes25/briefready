import { useEffect, useMemo, useRef, useState } from "react";
import {
  PencilLine,
  Quote,
  MessageSquarePlus,
  Send,
  AlertCircle,
  CornerDownRight,
} from "lucide-react";
import { buildHighlightRanges } from "../engine";

/**
 * Sticky left-hand panel displaying the client conversation thread
 * (Original Request -> Reply #1 -> Reply #2) with verified confirmed (emerald)
 * and unclear (amber) quote highlights, bidirectional Click-to-Trace scrolling,
 * and an inline "Paste Client's Reply" iterative merge workflow.
 */
export default function SourceViewer({
  rawText,
  replies = [],
  verifiedAnalysis,
  activeItemId,
  onSelectHighlight,
  onEditRequest,
  onMergeReply,
  isMergingReply = false,
  mergeError = null,
  suggestedReply = "",
}) {
  const spanRefs = useRef(new Map());
  const [composerOpen, setComposerOpen] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");

  const turns = useMemo(() => {
    const list = [
      {
        label: "Original Request",
        sourceLabel: null,
        text: typeof rawText === "string" ? rawText : "",
      },
    ];
    if (Array.isArray(replies)) {
      replies.forEach((reply, idx) => {
        if (!reply || typeof reply.text !== "string") return;
        const label = reply.label || `Reply #${reply.replyNumber ?? idx + 1}`;
        list.push({
          label,
          sourceLabel: label,
          text: reply.text,
        });
      });
    }
    return list;
  }, [rawText, replies]);

  const turnSegments = useMemo(
    () =>
      turns.map((turn) => ({
        ...turn,
        segments: buildHighlightRanges(
          turn.text,
          verifiedAnalysis,
          turn.sourceLabel
        ),
      })),
    [turns, verifiedAnalysis]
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

  const handleSubmitReply = async (e) => {
    e.preventDefault();
    const trimmed = replyDraft.trim();
    if (trimmed.length < 2 || isMergingReply) return;
    const ok = await onMergeReply?.(trimmed);
    if (ok) {
      setReplyDraft("");
      setComposerOpen(false);
    }
  };

  const totalChars = turns.reduce((acc, t) => acc + t.text.length, 0);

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
                Client Conversation Thread
              </h2>
              <p className="text-[11px] text-slate-500">
                Click any highlight to trace across {turns.length} turn
                {turns.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onEditRequest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <PencilLine className="h-3.5 w-3.5" />
            New Request
          </button>
        </div>

        {/* Highlighted Thread Body */}
        <div className="max-h-[54vh] overflow-y-auto px-5 py-4 space-y-4">
          {turnSegments.map((turn, turnIdx) => (
            <div
              key={turn.label}
              className={
                turnIdx > 0
                  ? "rounded-xl border border-indigo-100 bg-indigo-50/30 p-3.5"
                  : ""
              }
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider ${
                    turnIdx === 0 ? "text-slate-500" : "text-indigo-700"
                  }`}
                >
                  {turnIdx > 0 && <CornerDownRight className="h-3 w-3" />}
                  {turn.label}
                </span>
              </div>

              <div className="text-sm leading-7 text-slate-800 whitespace-pre-wrap">
                {turn.segments.length === 0 ? (
                  <span className="text-slate-400">No source text loaded.</span>
                ) : (
                  turn.segments.map((seg, idx) => {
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
                          onSelectHighlight?.(
                            seg.itemId,
                            seg.type,
                            seg.itemIds
                          )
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
            </div>
          ))}
        </div>

        {/* Paste Client's Reply Action & Composer */}
        <div className="border-t border-slate-100 px-4 py-3 space-y-3">
          {!composerOpen ? (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100/80 transition-colors"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Paste Client&apos;s Reply (Reply #{replies.length + 1})
            </button>
          ) : (
            <form onSubmit={handleSubmitReply} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="client-reply-input"
                  className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700"
                >
                  Reply #{replies.length + 1} from Client
                </label>
                {suggestedReply && !replyDraft && (
                  <button
                    type="button"
                    onClick={() => setReplyDraft(suggestedReply)}
                    className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 underline"
                  >
                    Fill sample reply
                  </button>
                )}
              </div>

              <textarea
                id="client-reply-input"
                rows={3}
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                disabled={isMergingReply}
                placeholder='e.g. "1A, 2B. Budget is $1,500 and launch date is June 15."'
                className="w-full resize-y rounded-xl border border-indigo-200 bg-slate-50/60 p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />

              {mergeError && (
                <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{mergeError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  disabled={isMergingReply}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={replyDraft.trim().length < 2 || isMergingReply}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <Send className="h-3 w-3" />
                  {isMergingReply ? "Merging Reply…" : "Merge into Brief"}
                </button>
              </div>
            </form>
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
              Unclear / Conflict
            </span>
          </div>
          <span className="tabular-nums text-slate-400">
            {totalChars.toLocaleString()} chars
          </span>
        </div>
      </div>
    </aside>
  );
}
