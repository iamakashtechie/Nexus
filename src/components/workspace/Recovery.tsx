import { useState } from "react";
import { History, Trash2, X } from "lucide-react";
import { recoveredTitle, type Recovery } from "@/lib/draftRecovery";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { Dialog } from "./Controls";

export function RecoveryNotice({ w }: { w: WorkspaceController }) {
  const { recovery } = w.notes;
  const [review, setReview] = useState<Recovery | null>(null);
  const [discard, setDiscard] = useState(false);
  const [hideError, setHideError] = useState(false);
  const records = recovery.available;

  function close() {
    setReview(null);
    setDiscard(false);
  }

  function recover(record: Recovery) {
    close();
    void w.guard(w.noteId ? [w.noteId] : [], async () => {
      const folder = w.folders.notebooks.find((f) => f.id === record.notebookId);
      const created = await w.notes.createNote(folder?.id ?? null, {
        title: recoveredTitle(record.title),
        markdownContent: record.markdown,
      });
      if (!created) return;
      await recovery.dismiss(record);
      w.created(created.id);
    });
  }

  return (
    <>
      {recovery.error && !hideError && (
        <div className="nx-notice" role="alert">
          Local draft storage is unavailable. Save before leaving.
          <button aria-label="Dismiss storage warning" onClick={() => setHideError(true)}>
            <X size={16} />
          </button>
        </div>
      )}
      {records.length > 0 && !w.focus && (
        <div className="nx-notice" role="status">
          <History size={16} />
          {records.length} local {records.length === 1 ? "draft" : "drafts"}
          <button onClick={() => setReview(records[0])}>Review drafts</button>
        </div>
      )}
      {review && (
        <Dialog title={discard ? "Discard local draft?" : "Recover a draft"} cancel={close}>
          {records.length > 1 && !discard && (
            <label>
              Draft
              <select
                value={review.key}
                onChange={(e) => setReview(records.find((r) => r.key === e.target.value)!)}
              >
                {records.map((r) => (
                  <option value={r.key} key={r.key}>
                    {r.title} · {new Date(r.savedAt).toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p>
            <strong>{review.title || "Untitled"}</strong>
            <br />
            {new Date(review.savedAt).toLocaleString()}
          </p>
          <pre className="nx-draft-preview" tabIndex={0}>
            {review.markdown || "(Empty note)"}
          </pre>
          {discard ? (
            <>
              <p>This permanently removes the selected backup from this browser.</p>
              <button
                className="nx-danger"
                onClick={() => {
                  close();
                  void recovery.dismiss(review);
                }}
              >
                Discard permanently
              </button>
              <button onClick={() => setDiscard(false)}>Cancel</button>
            </>
          ) : (
            <>
              <p>Recovery creates a separate note and keeps the original unchanged.</p>
              <button className="nx-primary" onClick={() => recover(review)}>
                Recover as a copy
              </button>
              <button className="nx-danger" onClick={() => setDiscard(true)}>
                <Trash2 />
                Discard draft
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
