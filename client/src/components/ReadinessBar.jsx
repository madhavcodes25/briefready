import { useState } from "react";
import { Info } from "lucide-react";

const TOKEN_STYLES = {
  emerald: {
    bar: "bg-emerald-600",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    scoreText: "text-emerald-700",
  },
  amber: {
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    scoreText: "text-amber-700",
  },
  red: {
    bar: "bg-rose-600",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    scoreText: "text-rose-700",
  },
};

/**
 * Displays the live 0-100% scope readiness score, animated progress bar,
 * risk tier badge, and compact breakdown chips/tooltip.
 */
export default function ReadinessBar({ readiness }) {
  const [showBreakdown, setShowBreakdown] = useState(false);

  if (!readiness) return null;

  const { score = 0, tier = "", colorToken = "amber", breakdown = {} } = readiness;
  const styles = TOKEN_STYLES[colorToken] || TOKEN_STYLES.amber;

  return (
    <div className="relative flex items-center gap-3">
      <div className="flex flex-col gap-1 min-w-[180px] sm:min-w-[220px]">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-600">Scope Readiness</span>
          <span className={`font-semibold tabular-nums ${styles.scoreText}`}>
            {score}%
          </span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuenow={score}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Scope readiness score"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${styles.bar}`}
            style={{ width: `${score}%` }}
          />
        </div>
      </div>

      <span
        className={`hidden md:inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles.badge}`}
      >
        {tier}
      </span>

      <button
        type="button"
        onClick={() => setShowBreakdown((prev) => !prev)}
        onMouseEnter={() => setShowBreakdown(true)}
        onMouseLeave={() => setShowBreakdown(false)}
        className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        aria-label="Toggle readiness breakdown"
      >
        <Info className="h-4 w-4" />
      </button>

      {showBreakdown && (
        <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-semibold text-slate-900">
              Score Breakdown
            </span>
            <span className={`text-xs font-semibold ${styles.scoreText}`}>
              {score}/100
            </span>
          </div>
          <div className="mb-2 md:hidden">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles.badge}`}
            >
              {tier}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
              Quoted: {breakdown.confirmedFields ?? 0}
            </span>
            <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
              Proposed: {breakdown.proposedFields ?? 0}
            </span>
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
              TBC: {breakdown.tbcFields ?? 0}
            </span>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
              Unclear: {breakdown.unclearCount ?? 0}
            </span>
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
              High Missing: {breakdown.highRiskMissingCount ?? 0}
            </span>
            {(breakdown.contradictionsCount ?? 0) > 0 && (
              <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                Conflicts: {breakdown.contradictionsCount}
              </span>
            )}
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
              Owners: {breakdown.assignedResponsibilities ?? 0}/
              {breakdown.totalResponsibilities ?? 0}
            </span>
            {(breakdown.unmatchedQuotesCount ?? 0) > 0 && (
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                Unmatched: {breakdown.unmatchedQuotesCount}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
