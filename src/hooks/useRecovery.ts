"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { NoteDraft } from "@/lib/noteDrafts";
import {
  clearRecoveries,
  DraftBackup,
  readRecoveries,
  removeRecovery,
  stash,
  type Recovery,
} from "@/lib/draftRecovery";

const preference = "nexus:local-draft-recovery";

export function useRecovery(authenticated: boolean) {
  const [available, setAvailable] = useState<Recovery[]>([]);
  const [error, setError] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const backups = useRef(new WeakMap<NoteDraft, DraftBackup>());
  const active = useRef(true);

  useEffect(() => {
    if (!authenticated) return;
    let live = true;
    function sync() {
      try {
        active.current = localStorage.getItem(preference) !== "off";
        setEnabled(active.current);
        if (!active.current) {
          setAvailable([]);
          return;
        }
        readRecoveries()
          .then((records) => {
            if (live && active.current) setAvailable(records);
          })
          .catch(() => setError(true));
      } catch {
        active.current = false;
        setError(true);
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === preference) sync();
    }
    sync();
    window.addEventListener("storage", onStorage);
    return () => {
      live = false;
      window.removeEventListener("storage", onStorage);
    };
  }, [authenticated]);

  const capture = useCallback((draft: NoteDraft) => {
    if (!active.current || !draft.dirty) return;
    let backup = backups.current.get(draft);
    if (!backup) {
      backup = new DraftBackup();
      backups.current.set(draft, backup);
    }
    try {
      void stash(backup.capture(draft.note)).catch(() => setError(true));
    } catch {
      setError(true);
    }
  }, []);

  const confirmed = useCallback((draft: NoteDraft) => {
    if (draft.dirty) return;
    const record = backups.current.get(draft)?.confirmed();
    if (record) void removeRecovery(record).catch(() => setError(true));
  }, []);

  async function dismiss(record: Recovery) {
    try {
      await removeRecovery(record);
      setAvailable((old) => old.filter((r) => r.key !== record.key));
    } catch {
      setError(true);
    }
  }

  async function configure(next: boolean, entries: Iterable<NoteDraft>) {
    try {
      localStorage.setItem(preference, next ? "on" : "off");
      active.current = next;
      setEnabled(next);
      setError(false);
      if (next) {
        for (const draft of entries) capture(draft);
      } else {
        await clearRecoveries();
        setAvailable([]);
      }
    } catch {
      setError(true);
    }
  }

  return { available, error, enabled, capture, confirmed, dismiss, configure };
}
