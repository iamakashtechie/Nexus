import { useState, useId, useMemo, useRef, useLayoutEffect } from "react";
import { Search } from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { displayName } from "@/lib/workspace";
import { Dialog, FileArt } from "./Controls";

const batch = 40;

export function NameSearch({ w, close }: { w: WorkspaceController; close: () => void }) {
  const [text, setText] = useState("");
  const [index, setIndex] = useState(0);
  const searchId = useId();
  const [limit, setLimit] = useState(batch);
  const matches = useRef<HTMLDivElement>(null);
  const query = text.trim().toLowerCase();
  const { notes, snapshots } = w.notes;
  const { notebooks } = w.folders;
  const library = useMemo(() => {
    const folders = new Map(notebooks.filter((f) => !f.pending).map((f) => [f.id, f.name]));
    return [
      ...Array.from(folders, ([id, name]) => ({ id, name, folder: true, detail: "Folder" })),
      ...notes
        .filter((n) => !n.pending)
        .map((n) => ({
          id: n.id,
          name: snapshots[n.id]?.note.title ?? n.title,
          folder: false,
          detail: folders.get(n.notebookId ?? "") ?? "Unfiled",
        })),
    ]
      .map((item) => ({ ...item, lower: item.name.toLowerCase() }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [notebooks, notes, snapshots]);
  const items = useMemo(() => {
    if (!query) return library;
    const starts = [],
      contains = [];
    for (const item of library) {
      if (item.lower.startsWith(query)) starts.push(item);
      else if (item.lower.includes(query)) contains.push(item);
    }
    return starts.concat(contains);
  }, [library, query]);

  useLayoutEffect(() => {
    matches.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, query]);

  function open(i: number, separate = false) {
    const item = items[i];
    if (!item) return;
    close();
    w.open({ kind: item.folder ? "folder" : "note", id: item.id }, separate);
  }
  return (
    <Dialog className="nx-find" title="Search library" cancel={close}>
      <label className="nx-search">
        <Search />
        <input
          aria-describedby={searchId}
          autoFocus
          type="search"
          placeholder="Folder or file name"
          aria-label="Folder or file name"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setLimit(batch);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              open(index, e.ctrlKey || e.metaKey);
            }
            if (items.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              const next = (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
              if (next >= limit) setLimit(next + batch);
              setIndex(next);
            }
          }}
        />
      </label>
      <p role="status" id={searchId}>
        {items.length ? items.length + " " + (items.length === 1 ? "match" : "matches") : "No matching names"}
        <span className="sr-only">
          {items[index] && " · " + items[index].name + " · " + items[index].detail}
        </span>
      </p>
      <div className="nx-matches" ref={matches}>
        {items.slice(0, limit).map((item, i) => (
          <button
            key={item.id}
            aria-current={index === i}
            onFocus={() => setIndex(i)}
            onClick={(e) => open(i, e.ctrlKey || e.metaKey)}
          >
            <FileArt folder={item.folder} />
            <span>{item.folder ? item.name : displayName(item.name)}</span>
            <small>{item.detail}</small>
          </button>
        ))}
        {items.length > limit && (
          <button
            className="nx-link"
            onClick={() => {
              setLimit(limit + batch);
              requestAnimationFrame(() => matches.current?.querySelectorAll("button")[limit]?.focus());
            }}
          >
            Show more results
          </button>
        )}
      </div>
    </Dialog>
  );
}
