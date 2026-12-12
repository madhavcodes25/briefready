import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Quote,
  ShieldAlert,
  GitCompareArrows,
  Layers,
} from "lucide-react";

/**
 * Tab 1: Scope Audit
 * Displays the Phase 2 Scope Conflicts & Hidden Dependencies ("Iceberg") callout,
 * plus Confirmed, Unclear, and Missing items with filter pills,
 * clickable verbatim quote pills for Click-to-Trace, and expandable Assumption Traps.
 */
export default function AuditPanel({
  verifiedAnalysis,
  activeItemId,
  onSelectItem,
}) {
  const [filter, setFilter] = useState("all");
  const [expandedTraps, setExpandedTraps] = useState(() => new Set());
  const cardRefs = useRef(new Map());

  const confirmed = Array.isArray(verifiedAnalysis?.confirmed)
    ? verifiedAnalysis.confirmed.filter(Boolean)
    : [];
  const unclear = Array.isArray(verifiedAnalysis?.unclear)
    ? verifiedAnalysis.unclear.filter(Boolean)
    : [];
  const missing = Array.isArray(verifiedAnalysis?.missing)
    ? verifiedAnalysis.missing.filter(Boolean)
    : [];
  const contradictions = Array.isArray(verifiedAnalysis?.contradictions)
    ? verifiedAnalysis.contradictions.filter(Boolean)
    : [];
  const hiddenDependencies = Array.isArray(verifiedAnalysis?.hiddenDependencies)
    ? verifiedAnalysis.hiddenDependencies.filter(Boolean)
    : [];

  const totalCount = confirmed.length + unclear.length + missing.length;
  const hasIcebergsOrConflicts =
    contradictions.length > 0 || hiddenDependencies.length > 0;

  useEffect(() => {
    if (!activeItemId) return;
    const el = cardRefs.current.get(activeItemId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeItemId]);

  const toggleTrap = (id) => {
    setExpandedTraps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const setCardRef = (id, el) => {
    if (el) {
      cardRefs.current.set(id, el);
    } else {
      cardRefs.current.delete(id);
    }
  };

  const filters = [
    { id: "all", label: "All", count: totalCount },
    { id: "confirmed", label: "Confirmed", count: confirmed.length },
    { id: "unclear", label: "Unclear", count: unclear.length },
    { id: "missing", label: "Missing", count: missing.length },
  ];

  const showConfirmed = filter === "all" || filter === "confirmed";
  const showUnclear = filter === "all" || filter === "unclear";
  const showMissing = filter === "all" || filter === "missing";

  return (
    <div className="space-y-5">
      {/* Phase 2: Scope Conflicts & Hidden Dependencies Callout */}
      {hasIcebergsOrConflicts && (
        <section className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50/80 via-white to-amber-50/60 p-4 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                <GitCompareArrows className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Scope Conflicts &amp; Hidden Dependencies
                </h3>
                <p className="text-[11px] text-slate-600">
                  Detected clashing expectations and implied iceberg decisions not yet in scope
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium">
              {contradictions.length > 0 && (
                <span className="rounded-full border border-rose-200 bg-rose-100 px-2.5 py-0.5 text-rose-800">
                  {contradictions.length} Conflict{contradictions.length === 1 ? "" : "s"}
                </span>
              )}
              {hiddenDependencies.length > 0 && (
                <span className="rounded-full border border-amber-200 bg-amber-100 px-2.5 py-0.5 text-amber-800">
                  {hiddenDependencies.length} Iceberg{hiddenDependencies.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </div>

          {/* Contradictions */}
          {contradictions.length > 0 && (
            <div className="space-y-2">
              {contradictions.map((item) => {
                const isSelected = activeItemId === item.id;
                return (
                  <div
                    key={item.id}
                    ref={(el) => setCardRef(item.id, el)}
                    className={`rounded-xl border bg-white p-3.5 transition-all ${
                      isSelected
                        ? "border-indigo-400 ring-2 ring-indigo-500/25 shadow-sm"
                        : "border-rose-200/80"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                        <GitCompareArrows className="h-3.5 w-3.5 text-rose-600" />
                        {item.title}
                      </span>
                      {item.verified === false && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                          <ShieldAlert className="h-3 w-3" />
                          Unverified — Needs Review
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 my-2">
                      {item.quoteA && (
                        <button
                          type="button"
                          onClick={() => onSelectItem?.(item.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] text-rose-900 hover:bg-rose-100 text-left"
                        >
                          <Quote className="h-2.5 w-2.5 shrink-0 text-rose-600" />
                          <span className="italic">"{item.quoteA}"</span>
                        </button>
                      )}
                      <span className="text-[11px] font-semibold uppercase text-slate-400">
                        vs
                      </span>
                      {item.quoteB && (
                        <button
                          type="button"
                          onClick={() => onSelectItem?.(item.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-900 hover:bg-amber-100 text-left"
                        >
                          <Quote className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                          <span className="italic">"{item.quoteB}"</span>
                        </button>
                      )}
                    </div>

                    <p className="text-xs leading-relaxed text-slate-700">
                      {item.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Hidden Dependencies ("Icebergs") */}
          {hiddenDependencies.length > 0 && (
            <div className="space-y-2">
              {hiddenDependencies.map((hd) => {
                const isSelected = activeItemId === hd.id;
                const decisions = Array.isArray(hd.unsettledDecisions)
                  ? hd.unsettledDecisions
                  : [];
                return (
                  <div
                    key={hd.id}
                    ref={(el) => setCardRef(hd.id, el)}
                    className={`rounded-xl border bg-white p-3.5 transition-all ${
                      isSelected
                        ? "border-indigo-400 ring-2 ring-indigo-500/25 shadow-sm"
                        : "border-amber-200/80"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                        <Layers className="h-3.5 w-3.5 text-amber-600" />
                        Iceberg: {hd.triggerFeature}
                      </span>
                      {hd.quote && (
                        <button
                          type="button"
                          onClick={() => onSelectItem?.(hd.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-900 hover:bg-amber-100"
                        >
                          <Quote className="h-2.5 w-2.5 shrink-0 text-amber-600" />
                          <span className="italic">"{hd.quote}"</span>
                        </button>
                      )}
                    </div>

                    {decisions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {decisions.map((decision, dIdx) => (
                          <span
                            key={dIdx}
                            className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                          >
                            {decision}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => {
          const isActive = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                isActive
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[11px] tabular-nums ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {f.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Confirmed Section */}
      {showConfirmed && confirmed.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Confirmed by Client ({confirmed.length})
          </div>
          <div className="space-y-2.5">
            {confirmed.map((item) => {
              const isSelected = activeItemId === item.id;
              return (
                <div
                  key={item.id}
                  ref={(el) => setCardRef(item.id, el)}
                  className={`rounded-xl border bg-white p-4 transition-all ${
                    isSelected
                      ? "border-indigo-400 ring-2 ring-indigo-500/25 shadow-sm"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        {item.category || "Fact"}
                      </span>
                      {item.sourceLabel && (
                        <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                          {item.sourceLabel}
                        </span>
                      )}
                    </div>
                    {item.verified === false && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        <ShieldAlert className="h-3 w-3" />
                        Unverified — Needs Review
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-medium text-slate-900">
                    {item.statement}
                  </p>

                  {item.quote && (
                    <button
                      type="button"
                      onClick={() => onSelectItem?.(item.id)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs text-emerald-800 hover:bg-emerald-100 transition-colors text-left"
                    >
                      <Quote className="h-3 w-3 shrink-0 text-emerald-600" />
                      <span className="italic">"{item.quote}"</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Unclear Section */}
      {showUnclear && unclear.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            Unclear / Needs Review ({unclear.length})
          </div>
          <div className="space-y-2.5">
            {unclear.map((item) => {
              const isSelected = activeItemId === item.id;
              const isExpanded = expandedTraps.has(item.id);
              return (
                <div
                  key={item.id}
                  ref={(el) => setCardRef(item.id, el)}
                  className={`rounded-xl border bg-white p-4 transition-all ${
                    isSelected
                      ? "border-indigo-400 ring-2 ring-indigo-500/25 shadow-sm"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        Vague term: "{item.term}"
                      </span>
                      {item.sourceLabel && (
                        <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                          {item.sourceLabel}
                        </span>
                      )}
                    </div>
                    {item.verified === false && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        <ShieldAlert className="h-3 w-3" />
                        Unverified — Needs Review
                      </span>
                    )}
                  </div>

                  {item.quote && (
                    <button
                      type="button"
                      onClick={() => onSelectItem?.(item.id)}
                      className="mb-2.5 inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-xs text-amber-900 hover:bg-amber-100 transition-colors text-left"
                    >
                      <Quote className="h-3 w-3 shrink-0 text-amber-600" />
                      <span className="italic">"{item.quote}"</span>
                    </button>
                  )}

                  <p className="text-sm text-slate-700">{item.whyUnclear}</p>

                  {item.assumptionTrap && (
                    <div className="mt-3 rounded-lg border border-amber-200/80 bg-amber-50/50">
                      <button
                        type="button"
                        onClick={() => toggleTrap(item.id)}
                        className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50 rounded-lg transition-colors"
                      >
                        <span>Assumption Trap</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 text-amber-700" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-amber-700" />
                        )}
                      </button>
                      {isExpanded && (
                        <div className="border-t border-amber-200/60 px-3 py-2 text-xs leading-relaxed text-amber-900">
                          {item.assumptionTrap}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Missing Section */}
      {showMissing && missing.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-700">
            <HelpCircle className="h-3.5 w-3.5" />
            Missing / Kickoff Blockers ({missing.length})
          </div>
          <div className="space-y-2.5">
            {missing.map((item, idx) => {
              const isHigh = item.importance === "High";
              return (
                <div
                  key={item.id || `m-${idx}`}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-semibold text-slate-900">
                      {item.field || "Unspecified Pillar"}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        isHigh
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                    >
                      {item.importance || "Medium"} Importance
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {item.reason}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {totalCount === 0 && !hasIcebergsOrConflicts && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No audit items found in this analysis.
        </div>
      )}
    </div>
  );
}
