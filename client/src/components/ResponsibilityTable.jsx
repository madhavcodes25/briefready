import { Users } from "lucide-react";

const OWNERS = ["Client", "Builder", "TBC"];

/**
 * Displays every asset/task responsibility with a 1-click segmented pill toggle
 * (Client | Builder | TBC) backed by `cycleResponsibilityOwner`.
 */
export default function ResponsibilityTable({ responsibilities, onSelectOwner }) {
  const rows = Array.isArray(responsibilities) ? responsibilities.filter(Boolean) : [];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-slate-500" />
          <h3 className="text-sm font-semibold text-slate-900">
            Responsibility Matrix
          </h3>
        </div>
        <span className="text-xs text-slate-500">
          Assign clear ownership before kickoff
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500">
          No responsibilities listed.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {rows.map((resp) => (
            <div
              key={resp.id}
              className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{resp.item}</p>
                {resp.quote ? (
                  <p className="mt-0.5 text-xs text-emerald-700 italic truncate">
                    Quoted: "{resp.quote}"
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Not explicitly assigned in client message
                  </p>
                )}
              </div>

              <div
                className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                role="group"
                aria-label={`Owner for ${resp.item}`}
              >
                {OWNERS.map((owner) => {
                  const isActive = resp.owner === owner;
                  let activeClass = "bg-white text-slate-900 shadow-xs";
                  if (isActive && owner === "Client") {
                    activeClass =
                      "bg-emerald-600 text-white shadow-xs";
                  } else if (isActive && owner === "Builder") {
                    activeClass =
                      "bg-indigo-600 text-white shadow-xs";
                  } else if (isActive && owner === "TBC") {
                    activeClass =
                      "bg-rose-600 text-white shadow-xs";
                  }

                  return (
                    <button
                      key={owner}
                      type="button"
                      onClick={() => onSelectOwner?.(resp.id, owner)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                        isActive
                          ? activeClass
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {owner}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
