"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useRecovery } from "./useRecovery";
import { useApi } from "@/hooks/useApi";
import { readClientCache, writeClientCache } from "@/lib/clientCache";
import { NoteDraft, summary, type Edit, type SaveState } from "@/lib/noteDrafts";
import type { NoteListItem, NoteWithNotebook, CreateNoteInput } from "@/types";

const NOTES_CACHE_KEY = "notes:list";
type Detail = { success: boolean; data: NoteWithNotebook };
type Snapshot = { note: NoteWithNotebook; status: SaveState };

export function useNotes() {
  const { apiFetch } = useApi();
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const recovery = useRecovery(!loading && !loadError);
  const { capture, confirmed } = recovery;
  const [openErrors, setOpenErrors] = useState<Record<string, boolean>>({});
  const [autoSaveEnabled, setAutomatic] = useState(true);
  const [snapshots, setSnapshots] = useState<Record<string, Snapshot>>({});
  const drafts = useRef(new Map<string, NoteDraft>());
  const requests = useRef(new Map<string, Promise<Detail>>());
  const deleting = useRef(new Set<string>());
  const mutating = useRef(new Set<string>());
  const indexVersion = useRef(0);

  const fetchNotes = useCallback(async () => {
    const version = ++indexVersion.current;
    setLoading(true);
    setLoadError(false);
    try {
      const result = await apiFetch<{ success: boolean; data: NoteListItem[] }>("/api/notes");
      if (!result.success) throw Error();
      if (version === indexVersion.current) setNotes(result.data.map(summary));
    } catch {
      if (version === indexVersion.current) setLoadError(true);
    } finally {
      if (version === indexVersion.current) setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    const cached = readClientCache<NoteListItem[]>(NOTES_CACHE_KEY, 60_000);
    if (Array.isArray(cached)) setNotes(cached.filter((n) => !n.pending).map(summary));
    void fetchNotes();
  }, [fetchNotes]);

  useEffect(() => {
    if (!loading && !loadError) {
      writeClientCache(NOTES_CACHE_KEY, notes.filter((n) => !n.pending).map(summary));
    }
  }, [notes, loading, loadError]);

  const remember = useCallback(
    (note: NoteWithNotebook) => {
      const id = note.id;
      if (drafts.current.has(id)) return;
      const draft: NoteDraft = new NoteDraft(
        note,
        async (patch) => {
          const result = await apiFetch<Detail>(`/api/notes/${id}`, {
            method: "PATCH",
            body: JSON.stringify(patch),
          });
          if (!result.success) throw Error("Save failed");
          const { title, updatedAt } = result.data;
          setNotes((items) => items.map((item) => (item.id === id ? { ...item, title, updatedAt } : item)));
          return result.data;
        },
        () => {
          if (drafts.current.get(id) !== draft) return;
          if (draft.status === "saved") confirmed(draft);
          const snapshot = { note: draft.note, status: draft.status };
          setSnapshots((old) => ({ ...old, [id]: snapshot }));
          if (draft.status === "failed") {
            toast.error(`Could not save ${draft.note.title}`, {
              id: "save-" + id,
              duration: Infinity,
              action: { label: "Retry", onClick: () => void draft.save() },
            });
          } else toast.dismiss("save-" + id);
        },
      );
      drafts.current.set(id, draft);
      setSnapshots((old) => ({ ...old, [id]: { note, status: "saved" } }));
    },
    [apiFetch, confirmed],
  );

  // Only the requested ID controls selection. A late response can populate
  // its own cache entry, but cannot select a different note.
  const loadNote = useCallback(
    async (id: string) => {
      if (drafts.current.has(id)) return;
      setOpenErrors((old) => ({ ...old, [id]: false }));
      let request = requests.current.get(id);
      if (!request) {
        request = apiFetch<Detail>(`/api/notes/${id}`);
        requests.current.set(id, request);
      }
      try {
        const result = await request;
        if (!result.success) throw Error();
        if (requests.current.get(id) === request) remember(result.data);
      } catch {
        if (requests.current.get(id) === request) setOpenErrors((old) => ({ ...old, [id]: true }));
      } finally {
        if (requests.current.get(id) === request) requests.current.delete(id);
      }
    },
    [apiFetch, remember],
  );

  const createNote = useCallback(
    async (notebookId: string | null, overrides: Partial<CreateNoteInput> = {}) => {
      const title = overrides.title ?? "Untitled.md";
      const fileType = overrides.fileType ?? ".md";
      const id = "optimistic-note-" + crypto.randomUUID();
      const now = new Date();
      const pending: NoteListItem = {
        id,
        title,
        fileType,
        notebookId,
        notebook: null,
        pinned: false,
        createdAt: now,
        updatedAt: now,
        pending: true,
      };
      setNotes((items) => [pending, ...items]);
      try {
        const result = await apiFetch<Detail>("/api/notes", {
          method: "POST",
          body: JSON.stringify({
            title,
            fileType,
            markdownContent: overrides.markdownContent ?? "",
            content: overrides.content ?? { type: "doc", content: [{ type: "paragraph" }] },
            notebookId: notebookId ?? undefined,
          }),
        });
        if (!result.success) throw Error();
        remember(result.data);
        setNotes((items) => [summary(result.data), ...items.filter((item) => item.id !== id)]);
        return result.data;
      } catch {
        setNotes((items) => items.filter((item) => item.id !== id));
        toast.error("Could not create note");
        return null;
      }
    },
    [apiFetch, remember],
  );

  // Open and unsaved drafts stay resident. Limit the rest of the detail cache.
  const prune = useCallback((open: Set<string>) => {
    const entries = drafts.current;
    if (entries.size <= 32) return;
    const evicted = new Set<string>();
    for (const [id, draft] of entries) {
      if (entries.size <= 32) break;
      if (open.has(id) || draft.dirty || mutating.current.has(id)) continue;
      entries.delete(id);
      evicted.add(id);
    }
    if (evicted.size)
      setSnapshots((old) => {
        const next = { ...old };
        evicted.forEach((id) => {
          delete next[id];
        });
        return next;
      });
  }, []);

  const save = useCallback(async (id: string) => {
    const draft = drafts.current.get(id);
    if (!draft) return true;
    return (await draft.save()) && !draft.dirty;
  }, []);

  const edit = useCallback(
    (id: string, patch: Edit) => {
      const draft = drafts.current.get(id);
      if (!draft || deleting.current.has(id)) return;
      draft.edit(patch, autoSaveEnabled);
      capture(draft);
    },
    [autoSaveEnabled, capture],
  );

  const setAutoSaveEnabled = useCallback((enabled: boolean) => {
    setAutomatic(enabled);
    drafts.current.forEach((draft) => draft.schedule(enabled));
  }, []);

  const deleteNote = useCallback(
    async (id: string) => {
      if (mutating.current.has(id) || drafts.current.get(id)?.dirty) return false;
      mutating.current.add(id);
      deleting.current.add(id);
      try {
        await apiFetch(`/api/notes/${id}`, { method: "DELETE" });
        requests.current.delete(id);
        drafts.current.delete(id);
        setSnapshots((old) => {
          const copy = { ...old };
          delete copy[id];
          return copy;
        });
        setNotes((items) => items.filter((item) => item.id !== id));
        return true;
      } catch {
        toast.error("Could not delete note");
        return false;
      } finally {
        deleting.current.delete(id);
        mutating.current.delete(id);
      }
    },
    [apiFetch],
  );

  const changeMetadata = useCallback(
    async (id: string, patch: { pinned: boolean } | { notebookId: string | null }) => {
      if (mutating.current.has(id)) return false;
      const original = notes.find((item) => item.id === id);
      if (!original || original.pending) return false;
      mutating.current.add(id);
      const apply = (fields: Partial<NoteListItem>) =>
        setNotes((items) => items.map((item) => (item.id === id ? { ...item, ...fields } : item)));
      apply(patch);
      try {
        const result = await apiFetch<Detail>(`/api/notes/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (!result.success) throw Error();
        const { notebook, notebookId, pinned, updatedAt } = result.data;
        const fields = { notebook, notebookId, pinned, updatedAt };
        apply(fields);
        const draft = drafts.current.get(id);
        if (draft) {
          draft.note = { ...draft.note, ...fields };
          const note = draft.note;
          setSnapshots((old) => ({ ...old, [id]: { note, status: draft.status } }));
        } else if (requests.current.has(id)) {
          remember(result.data);
        }
        return true;
      } catch {
        apply("pinned" in patch ? { pinned: original.pinned } : { notebookId: original.notebookId });
        toast.error("Could not update note");
        return false;
      } finally {
        mutating.current.delete(id);
      }
    },
    [apiFetch, notes, remember],
  );

  useEffect(() => {
    const entries = drafts.current;
    const warn = (event: Event) => {
      if (![...entries.values()].some((draft) => draft.dirty)) return;
      event.preventDefault();
      if (event instanceof BeforeUnloadEvent) event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("nexus:can-leave", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("nexus:can-leave", warn);
    };
  }, []);

  function folderChanged(id: string, name?: string) {
    const adjust = <T extends NoteListItem>(item: T): T => {
      if (item.notebookId !== id) return item;
      if (!name) return { ...item, notebookId: null, notebook: null };
      return { ...item, notebook: { ...item.notebook, id, name } };
    };
    setNotes((items) => items.map(adjust));
    drafts.current.forEach((draft) => {
      draft.note = adjust(draft.note);
    });
    setSnapshots((old) =>
      Object.fromEntries(
        Object.entries(old).map(([key, entry]) => [key, { ...entry, note: adjust(entry.note) }]),
      ),
    );
  }

  const status = useCallback((id: string) => drafts.current.get(id)?.status ?? "saved", []);
  return {
    notes,
    recovery,
    configureRecovery: (enabled: boolean) => recovery.configure(enabled, drafts.current.values()),
    loading,
    loadError,
    snapshots,
    openErrors,
    autoSaveEnabled,
    setAutoSaveEnabled,
    createNote,
    loadNote,
    deleteNote,
    folderChanged,
    status,
    prune,
    togglePin: (note: NoteListItem) => changeMetadata(note.id, { pinned: !note.pinned }),
    moveNoteToFolder: (id: string, notebookId: string | null) => changeMetadata(id, { notebookId }),
    edit,
    save,
    fetchNotes,
  };
}
