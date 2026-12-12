import { useState } from "react";
import { CheckSquare, Square, Pencil, Check, X, FileCheck2 } from "lucide-react";
import ResponsibilityTable from "./ResponsibilityTable";

const PROVENANCE_BADGE = {
  "Client Quoted": {
    label: "Client Quoted",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  TBC: {
    label: "To be confirmed",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
  "Builder Proposed": {
    label: "Builder Proposed — Pending client confirmation",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
};

/**
 * Tab 2: Editable Brief & Ownership
 * Inline-editable briefFields with live provenance badges, deliverables checklist,
 * and the ResponsibilityTable matrix.
 */
export default function BriefEditor({
  verifiedAnalysis,
  onUpdateField,
  onToggleDeliverable,
  onSelectOwner,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftValue, setDraftValue] = useState("");

  const briefFields = Array.isArray(verifiedAnalysis?.briefFields)
    ? verifiedAnalysis.briefFields.filter(Boolean)
    : [];
  const deliverables = Array.isArray(verifiedAnalysis?.deliverables)
    ? verifiedAnalysis.deliverables.filter(Boolean)
    : [];

  const startEditing = (field) => {
    setEditingId(field.id);
    setDraftValue(field.value === "To be confirmed" ? "" : field.value || "");
  };

  const commitEdit = (fieldId) => {
    onUpdateField?.(fieldId, draftValue);
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftValue("");
  };

  return (
    <div className="space-y-6">
      {/* Core Brief Fields */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Structured Brief Fields
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Click any field to propose or clarify
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {briefFields.map((field) => {
            const isEditing = editingId === field.id;
            const prov =
              PROVENANCE_BADGE[field.provenance] || PROVENANCE_BADGE.TBC;

            return (
              <div key={field.id} className="px-4 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {field.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {field.sourceLabel && (
                      <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                        {field.sourceLabel}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${prov.className}`}
                    >
                      {prov.label}
                    </span>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="text"
                      autoFocus
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitEdit(field.id);
                        if (e.key === "Escape") cancelEdit();
                      }}
                      placeholder="Enter proposed value (leave blank for TBC)..."
                      className="flex-1 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    />
                    <button
                      type="button"
                      onClick={() => commitEdit(field.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50"
                      aria-label="Cancel edit"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => startEditing(field)}
                    className="group flex items-center justify-between gap-3 rounded-lg border border-transparent px-2 py-1 -mx-2 cursor-pointer hover:border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <span
                      className={`text-sm ${
                        field.provenance === "TBC"
                          ? "italic text-slate-400"
                          : "font-medium text-slate-900"
                      }`}
                    >
                      {field.value || "To be confirmed"}
                    </span>
                    <Pencil className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-slate-600" />
                  </div>
                )}

                {field.quote && (
                  <p className="mt-1 text-xs text-emerald-700 italic">
                    Source: "{field.quote}"
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Deliverables Checklist */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Deliverables &amp; Definition of Done ({deliverables.length})
          </h3>
          <span className="text-xs text-slate-500">
            {deliverables.filter((d) => d.completed).length} checked
          </span>
        </div>

        {deliverables.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No deliverables extracted.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {deliverables.map((deliv) => (
              <div
                key={deliv.id}
                onClick={() => onToggleDeliverable?.(deliv.id)}
                className="flex items-start gap-3 px-4 py-3.5 cursor-pointer hover:bg-slate-50/70 transition-colors"
              >
                <button
                  type="button"
                  aria-label={`Toggle ${deliv.title}`}
                  className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600"
                >
                  {deliv.completed ? (
                    <CheckSquare className="h-4.5 w-4.5 text-emerald-600" />
                  ) : (
                    <Square className="h-4.5 w-4.5" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-semibold ${
                      deliv.completed
                        ? "line-through text-slate-400"
                        : "text-slate-900"
                    }`}
                  >
                    {deliv.title}
                  </p>
                  {deliv.quote && (
                    <p className="mt-0.5 text-xs text-emerald-700 italic">
                      Quoted: "{deliv.quote}"
                    </p>
                  )}
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    <span className="font-medium text-slate-700">DoD:</span>{" "}
                    {deliv.definitionOfDone}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Responsibility Matrix */}
      <ResponsibilityTable
        responsibilities={verifiedAnalysis?.responsibilities}
        onSelectOwner={onSelectOwner}
      />
    </div>
  );
}
