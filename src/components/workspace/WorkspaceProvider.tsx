"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useWorkspace, type WorkspaceController } from "@/hooks/useWorkspace";
import { Dialog } from "./Controls";

// Keep tabs, history and the draft queue alive across /notes and /settings.
const Controller = createContext<WorkspaceController | null>(null);

export function useController() {
  const w = useContext(Controller);
  if (!w) throw new Error("Missing WorkspaceProvider");
  return w;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const w = useWorkspace();
  const { notes } = w;
  return (
    <Controller value={w}>
      {children}
      {w.warning && (
        <div className="nx nx-guard">
          <Dialog title="Unsaved changes" cancel={w.cancelWarning}>
            <p>
              “{notes.snapshots[w.warning.id]?.note.title}” has unsaved edits. Save before leaving this view.
            </p>
            <button className="nx-primary" onClick={w.warning.retry}>
              {notes.status(w.warning.id) === "failed" ? "Retry" : "Save"}
            </button>
            <button onClick={w.cancelWarning}>Keep editing</button>
          </Dialog>
        </div>
      )}
    </Controller>
  );
}
