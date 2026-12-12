import { useEffect, useState } from "react";
import { X, Save, Trash2, FolderOpen, Database, Clock } from "lucide-react";
import { listDrafts, saveDraft, getDraft, deleteDraft } from "../services/api";

/**
 * Slide-over drawer for saving the current brief and loading/deleting saved drafts.
 * Gracefully displays "Local Session Mode (DB optional)" when MongoDB is disconnected.
 */
export default function DraftsDrawer({
  isOpen,
  onClose,
  dbConnected,
  hasActiveBrief,
  rawText,
  replies = [],
  analysis,
  onLoadDraft,
}) {
  const [drafts, setDrafts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const fetchDrafts = async () => {
    if (!dbConnected) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listDrafts();
      setDrafts(Array.isArray(res?.drafts) ? res.drafts : []);
    } catch (err) {
      setError(err.message || "Failed to load saved drafts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && dbConnected) {
      fetchDrafts();
    }
  }, [isOpen, dbConnected]);

  if (!isOpen) return null;

  const handleSaveCurrent = async () => {
    if (!dbConnected || !hasActiveBrief) return;
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      await saveDraft({
        rawText,
        replies,
        analysis,
        updatedBrief: analysis,
      });
      setStatusMessage("Draft saved to history.");
      await fetchDrafts();
    } catch (err) {
      setError(err.message || "Could not save draft.");
    } finally {
      setSaving(false);
    }
  };

  const handleLoad = async (id) => {
    setLoading(true);
    setError(null);
    try {
      const draft = await getDraft(id);
      onLoadDraft?.(draft);
      onClose();
    } catch (err) {
      setError(err.message || "Could not load draft.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    setError(null);
    try {
      await deleteDraft(id);
      setDrafts((prev) => prev.filter((d) => d._id !== id));
    } catch (err) {
      setError(err.message || "Could not delete draft.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Saved Briefs &amp; History
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!dbConnected ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              <Database className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              <p className="text-sm font-semibold text-slate-800">
                Local Session Mode (DB optional)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                MongoDB is not connected or the backend server is offline. You
                can still audit, edit, and export briefs in this browser session.
              </p>
            </div>
          ) : (
            <>
              {hasActiveBrief && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveCurrent}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving Current Brief…" : "Save Current Brief"}
                </button>
              )}

              {statusMessage && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  {statusMessage}
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              {loading && drafts.length === 0 ? (
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-14 rounded-xl bg-slate-100" />
                  <div className="h-14 rounded-xl bg-slate-100" />
                  <div className="h-14 rounded-xl bg-slate-100" />
                </div>
              ) : drafts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No saved drafts yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {drafts.map((draft) => (
                    <div
                      key={draft._id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-slate-300 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {draft.projectTitle || "Untitled Brief"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {draft.createdAt
                            ? new Date(draft.createdAt).toLocaleString()
                            : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoad(draft._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(draft._id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Delete draft"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
