"use client";

import { useEffect, useState } from "react";
import { Link2, ExternalLink, Loader2 } from "lucide-react";
import { useApi } from "@/hooks/useApi";
import { normalizeNoteTitle } from "@/lib/fileType";
import type { NoteWithNotebook } from "@/types";

type Link = Pick<NoteWithNotebook, "id" | "title">;

type BacklinksResponse = {
  success: boolean;
  data: Link[];
};

type BacklinksPanelProps = {
  activeNote: NoteWithNotebook | null;
  onSelect: (id: string) => void;
};

export function BacklinksPanel({ activeNote, onSelect }: BacklinksPanelProps) {
  const { apiFetch } = useApi();
  const [backlinks, setBacklinks] = useState<Link[]>([]);
  const [outgoing, setOutgoing] = useState<Link[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!activeNote) {
      setBacklinks([]);
      setOutgoing([]);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiFetch<BacklinksResponse>(
          `/api/notes/${activeNote.id}/backlinks`, { signal: controller.signal }
        );
        if (cancelled) return;
        if (res.success) {
          setBacklinks(res.data);
          const links = extractOutgoingLinks(activeNote);
          if (links.length > 0) {
            const r2 = await apiFetch<BacklinksResponse>(
              `/api/notes?titles=${encodeURIComponent(links.join(","))}`, { signal: controller.signal }
            );
            if (!cancelled && r2.success) setOutgoing(r2.data);
          } else {
            setOutgoing([]);
          }
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const timer = setTimeout(load, 450);
    return () => {
      controller.abort();
      clearTimeout(timer);
      cancelled = true;
    };
  }, [activeNote, apiFetch]);

  if (!activeNote) return null;
  const total = backlinks.length + outgoing.length;
  if (!loading && total === 0) return null;

  return (
    <div
      data-testid="backlinks-panel"
      className="border-t border-border/40 bg-surface/30 px-5 md:px-8 py-3 shrink-0"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted font-semibold w-full"
      >
        <Link2 size={11} />
        Links
        <span className="text-muted normal-case font-normal tracking-normal">
          {loading ? (
            <Loader2 size={11} className="inline animate-spin" />
          ) : (
            `${total} ${total === 1 ? "note" : "notes"}`
          )}
        </span>
      </button>
      {open && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 mt-3">
          <Section
            label="Backlinks"
            empty="No notes link here yet."
            notes={backlinks}
            onSelect={onSelect}
          />
          <Section
            label="Outgoing"
            empty="No internal links in this note."
            notes={outgoing}
            onSelect={onSelect}
          />
        </div>
      )}
    </div>
  );
}

function Section({
  label,
  empty,
  notes,
  onSelect,
}: {
  label: string;
  empty: string;
  notes: Link[];
  onSelect: (id: string) => void;
}) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted mb-1.5">
        {label}
      </div>
      {notes.length === 0 ? (
        <p className="text-[11px] text-muted italic">{empty}</p>
      ) : (
        <ul className="space-y-1">
          {notes.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => onSelect(n.id)}
                className="flex min-h-11 md:min-h-7 items-center gap-1.5 text-[12px] text-text/80 hover:text-text hover:underline w-full text-left truncate"
              >
                <ExternalLink size={10} className="text-muted shrink-0" />
                <span className="truncate">{normalizeNoteTitle(n.title)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function extractOutgoingLinks(note: NoteWithNotebook): string[] {
  const titles = new Set<string>();
  const md = note.markdownContent ?? "";
  const re = /\[\[([^\]\n]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md))) titles.add(m[1].trim());
  collectFromContent(note.content, titles);
  return Array.from(titles);
}

function collectFromContent(node: unknown, titles: Set<string>) {
  if (!node || typeof node !== "object") return;
  const data = node as {
    type?: string;
    text?: string;
    attrs?: { title?: string };
    content?: unknown[];
  };
  if (data.type === "text" && typeof data.text === "string") {
    const re = /\[\[([^\]\n]+)\]\]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(data.text))) titles.add(m[1].trim());
  }
  if (data.attrs?.title) titles.add(String(data.attrs.title));
  if (Array.isArray(data.content)) data.content.forEach((c) => collectFromContent(c, titles));
}
