"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { Notebook } from "@prisma/client";
import { useApi } from "@/hooks/useApi";
import { readClientCache, writeClientCache } from "@/lib/clientCache";

export type NotebookWithCount = Notebook & {
  _count: { notes: number };
  pending?: boolean;
};

const key = "notebooks:list";

export function useNotebooks() {
  const { apiFetch } = useApi();
  const [notebooks, setNotebooks] = useState<NotebookWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const fetchNotebooks = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const result = await apiFetch<{ data: NotebookWithCount[] }>("/api/notebooks");
      setNotebooks(result.data);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    const cached = readClientCache<NotebookWithCount[]>(key, 300_000);
    if (Array.isArray(cached)) setNotebooks(cached.filter((n) => !n.pending));
    void fetchNotebooks();
  }, [fetchNotebooks]);

  useEffect(() => {
    if (!loading && !loadError)
      writeClientCache(
        key,
        notebooks.filter((n) => !n.pending),
      );
  }, [notebooks, loading, loadError]);

  async function saveFolder(name: string, original?: NotebookWithCount) {
    const id = original?.id ?? crypto.randomUUID();
    const now = new Date();
    const pending = { id, name, createdAt: now, updatedAt: now, _count: { notes: 0 }, pending: true };
    setNotebooks((list) =>
      original ? list.map((n) => (n.id === id ? { ...n, name } : n)) : [...list, pending],
    );
    try {
      const result = await apiFetch<{ data: NotebookWithCount }>(
        original ? "/api/notebooks/" + id : "/api/notebooks",
        {
          method: original ? "PATCH" : "POST",
          body: JSON.stringify({ name }),
        },
      );
      setNotebooks((list) => list.map((n) => (n.id === id ? result.data : n)));
      return result.data;
    } catch {
      setNotebooks((list) =>
        original ? list.map((n) => (n.id === id ? original : n)) : list.filter((n) => n.id !== id),
      );
      toast.error("Could not save folder");
      return null;
    }
  }

  async function deleteNotebook(id: string) {
    try {
      await apiFetch("/api/notebooks/" + id, { method: "DELETE" });
      setNotebooks((list) => list.filter((n) => n.id !== id));
      return true;
    } catch {
      toast.error("Could not delete folder");
      return false;
    }
  }

  return { notebooks, fetchNotebooks, saveFolder, deleteNotebook, loading, loadError };
}
