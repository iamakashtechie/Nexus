import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  History,
  MoreHorizontal,
  Pin,
  BookmarkPlus,
  Search,
  Settings,
} from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import type { NotebookWithCount } from "@/hooks/useNotebooks";
import type { NoteListItem } from "@/types";
import { displayName, library } from "@/lib/workspace";
import { Selection, usePicked } from "./Selection";
import { Dialog, FileArt, Places, target } from "./Controls";

type Props = {
  w: WorkspaceController;
  actions: (item: NotebookWithCount | NoteListItem) => void;
};

const shortDate = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
function date(value: Date) {
  const d = new Date(value);
  return d.toDateString() === new Date().toDateString() ? "Today" : shortDate.format(d);
}
function modified(a: NoteListItem, b: NoteListItem) {
  return +new Date(b.updatedAt) - +new Date(a.updatedAt);
}

function NoteRow({ w, note, actions, compact = false }: Props & { note: NoteListItem; compact?: boolean }) {
  const picked = usePicked();
  const title = displayName(w.notes.snapshots[note.id]?.note.title ?? note.title);
  const folder = w.folders.notebooks.find((f) => f.id === note.notebookId)?.name ?? "Unfiled";
  return (
    <div
      data-id={note.pending ? undefined : note.id}
      className="nx-row"
      onContextMenu={(e) => {
        e.preventDefault();
        if (!note.pending) actions(note);
      }}
    >
      <button
        disabled={note.pending}
        {...target(w, { kind: "note", id: note.id })}
        className="nx-item"
        title={title}
        role={w.selecting ? "checkbox" : undefined}
        aria-checked={w.selecting ? picked.has(note.id) : undefined}
        aria-pressed={w.mobile ? undefined : picked.has(note.id)}
        aria-current={w.noteId === note.id ? "page" : undefined}
      >
        <FileArt />
        <span className="nx-name">
          <span>{title}</span>
          {(compact || w.mobile) && (
            <small>
              {!compact && folder + " · "}
              {date(note.updatedAt)}
            </small>
          )}
        </span>
        {note.pinned && <Pin size={14} aria-label="Pinned" />}
        {w.selecting && <Tick />}
        {!compact && !w.mobile && (
          <>
            <small>{folder}</small>
            <time>{date(note.updatedAt)}</time>
          </>
        )}
      </button>
      {!compact && !w.selecting && (
        <button
          className="nx-more"
          disabled={note.pending}
          aria-label={"Actions for " + title}
          onClick={() => actions(note)}
        >
          <MoreHorizontal size={18} />
        </button>
      )}
    </div>
  );
}

function Shortcuts({ w }: { w: WorkspaceController }) {
  const [open, setOpen] = useState(false);
  const { prefs, folders } = w;
  const choices = folders.notebooks.filter((f) => !f.pending);
  if (!choices.length) return null;
  const hasShortcuts = choices.some((f) => prefs.shortcuts.includes(f.id));
  return (
    <>
      <button className="nx-manage" onClick={() => setOpen(true)}>
        <BookmarkPlus size={16} />
        {hasShortcuts ? "Edit shortcuts" : "Add shortcuts"}
      </button>
      {open && (
        <Dialog title="Quick access" cancel={() => setOpen(false)}>
          <p>Choose folders for the sidebar and new tabs.</p>
          <div className="nx-shortcut-list">
            {choices.map((f) => (
              <label key={f.id}>
                <input
                  type="checkbox"
                  checked={prefs.shortcuts.includes(f.id)}
                  onChange={(e) =>
                    w.setPrefs({
                      ...prefs,
                      shortcuts: e.target.checked
                        ? [...prefs.shortcuts, f.id]
                        : prefs.shortcuts.filter((id) => id !== f.id),
                    })
                  }
                />
                <FileArt folder />
                <span>{f.name}</span>
              </label>
            ))}
          </div>
          <button className="nx-primary" onClick={() => setOpen(false)}>
            Done
          </button>
        </Dialog>
      )}
    </>
  );
}

export function SidePanel({ w, actions, settings }: Props & { settings: () => void }) {
  const { prefs, folders, notes, noteId, here } = w;
  const note = notes.notes.find((n) => n.id === noteId);
  const folder = folders.notebooks.find((f) => f.id === note?.notebookId);
  const siblings = note
    ? notes.notes.filter(
        (n) => n.notebookId === note.notebookId && n.title.toLowerCase().includes(here.query.toLowerCase()),
      )
    : [];
  return (
    <aside className="nx-side" aria-label="Sidebar">
      {note ? (
        <>
          <button className="nx-parent" {...target(w, folder ? { kind: "folder", id: folder.id } : library)}>
            <FileArt folder />
            <span>{folder?.name ?? "Unfiled"}</span>
            <ChevronRight size={16} />
          </button>
          <label className="nx-search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Filter notes"
              placeholder="Filter notes"
              value={here.query}
              onChange={(e) => w.patch({ query: e.target.value })}
            />
          </label>
          <Selection
            key={note.id + here.query}
            w={w}
            className={"nx-siblings" + (here.grid ? " nx-grid" : "")}
          >
            {siblings.map((n) => (
              <NoteRow key={n.id} w={w} actions={actions} note={n} compact />
            ))}
            {!siblings.length && <p className="nx-empty">No matching notes</p>}
          </Selection>
        </>
      ) : (
        <Places w={w} />
      )}
      <div className="nx-shortcuts">
        <button
          aria-expanded={!prefs.quickClosed}
          onClick={() => w.setPrefs({ ...prefs, quickClosed: !prefs.quickClosed })}
        >
          Quick access {prefs.quickClosed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
        </button>
        {!prefs.quickClosed && (
          <>
            {prefs.shortcuts.map((id) => {
              const f = folders.notebooks.find((n) => n.id === id);
              return (
                f && (
                  <button
                    key={id}
                    {...target(w, { kind: "folder", id })}
                    title={f.name}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      actions(f);
                    }}
                    aria-current={w.place.kind === "folder" && w.place.id === id ? "page" : undefined}
                  >
                    <Folder size={16} />
                    <span>{f.name}</span>
                  </button>
                )
              );
            })}
            <Shortcuts w={w} />
          </>
        )}
      </div>
      <button className="nx-settings" onClick={settings}>
        <Settings size={17} />
        Settings
      </button>
    </aside>
  );
}

export function Explorer({ w, actions }: Props) {
  const { place, here, prefs, mobile } = w;
  const panel = useRef<HTMLDivElement>(null);
  const position = here.position;
  useLayoutEffect(() => {
    const el = panel.current!;
    el.scrollTop = position.scroll;
    return () => {
      position.scroll = el.scrollTop;
    };
  }, [position]);

  const start = place.kind === "start";
  const home = place.kind === "library";
  const folders = w.folders.notebooks;
  const notes = w.notes.notes;
  const query = here.query.trim().toLowerCase();
  const search = !!query && (start || home);
  const recent = prefs.folders
    .flatMap((id) => folders.find((f) => f.id === id) ?? [])
    .slice(0, start && !mobile ? 3 : 1);
  const counts = new Map<string, number>();
  const dates = new Map<string, number>();
  for (const n of notes) {
    if (!n.notebookId) continue;
    counts.set(n.notebookId, 1 + (counts.get(n.notebookId) ?? 0));
    dates.set(n.notebookId, Math.max(dates.get(n.notebookId) ?? 0, +new Date(n.updatedAt)));
  }
  const stamp = (f: NotebookWithCount) => new Date(Math.max(+new Date(f.updatedAt), dates.get(f.id) ?? 0));
  let shown = folders
    .filter((f) => f.name.toLowerCase().includes(query))
    .sort((a, b) =>
      here.sortByDate ? +stamp(b) - +stamp(a) : a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
  if (start && !search) {
    const ids = [...new Set([...prefs.shortcuts, ...prefs.folders])];
    shown = ids
      .flatMap((id) => folders.find((f) => f.id === id) ?? [])
      .slice(0, Math.max(4, prefs.shortcuts.length));
  }
  const recentOrder = new Map(prefs.recent.map((id, i) => [id, i]));
  const recentView = !search && (place.kind === "recent" || start);
  let rows = notes
    .filter((n) => {
      if (place.kind === "folder" && n.notebookId !== place.id) return false;
      if (place.kind === "pinned" && !n.pinned) return false;
      if (home && !search && !here.all && n.notebookId) return false;
      return n.title.toLowerCase().includes(query);
    })
    .sort((a, b) =>
      recentView
        ? (recentOrder.get(a.id) ?? Infinity) - (recentOrder.get(b.id) ?? Infinity) || modified(a, b)
        : Number(b.pinned) - Number(a.pinned) ||
          (here.sortByDate ? modified(a, b) : a.title.localeCompare(b.title, undefined, { numeric: true })),
    );
  if (start && !query) rows = rows.slice(0, 8);
  const heading = search
    ? "Matching notes"
    : recentView
      ? "Recent notes"
      : home
        ? here.all
          ? "All notes"
          : "Unfiled"
        : "Notes";
  const grid = here.grid;
  return (
    <Selection
      scope={JSON.stringify([here.query, here.folded, here.all])}
      w={w}
      panel={panel}
      visible={
        w.selecting
          ? [...((home || start) && !here.folded ? shown : []), ...rows]
              .filter((item) => !item.pending)
              .map((item) => item.id)
          : []
      }
      className={"nx-scroll" + (start ? " nx-start" : "")}
    >
      {start && !w.selecting && (
        <div className="nx-startsearch">
          <label className="nx-search">
            <Search size={17} />
            <input
              type="search"
              value={here.query}
              placeholder="Search folders and notes"
              aria-label="Search folders and notes"
              onChange={(e) => w.patch({ query: e.target.value })}
            />
          </label>
          <button {...target(w, { kind: "pinned" })}>
            <Pin size={16} />
            Pinned
          </button>
        </div>
      )}
      {!w.selecting && (
        <div className="nx-line">
          {recent.length > 0 && (home || start || place.kind === "recent") && (
            <div className="nx-last">
              <History size={15} />
              {start ? "Recent folders" : "Recent"}
              <ChevronRight size={14} />
              {recent.map((f) => (
                <button key={f.id} className="nx-link" {...target(w, { kind: "folder", id: f.id })}>
                  {f.name}
                </button>
              ))}
            </div>
          )}
          {start && !search ? (
            <button className="nx-link nx-end" {...target(w, library)}>
              All folders <ArrowRight size={15} />
            </button>
          ) : (
            !recentView && (
              <button
                className="nx-end"
                onClick={() => w.patch({ sortByDate: !here.sortByDate })}
                title={here.sortByDate ? "Sort by name" : "Sort by date"}
              >
                {here.sortByDate ? <ArrowDownWideNarrow size={16} /> : <ArrowDownAZ size={16} />}
                {here.sortByDate ? "Modified" : "Name"}
              </button>
            )
          )}
        </div>
      )}
      {(home || start) && (
        <section className="nx-folders">
          {w.selecting ? (
            <h2 className="nx-line">Folders · {here.folded ? "Collapsed" : shown.length}</h2>
          ) : (
            <button
              aria-expanded={!here.folded}
              className="nx-section"
              onClick={() => w.patch({ folded: !here.folded })}
            >
              {start && !search ? "Quick access" : "Folders · " + shown.length}
              {here.folded ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
            </button>
          )}
          {start && !w.selecting && !search && <Shortcuts w={w} />}
          {!here.folded && (
            <div className={grid ? "nx-grid" : "nx-list"}>
              {shown.map((f) => {
                const count = counts.get(f.id) ?? 0;
                return (
                  <div
                    key={f.id}
                    data-id={f.pending ? undefined : f.id}
                    className="nx-row"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (!f.pending) actions(f);
                    }}
                  >
                    <FolderButton w={w} folder={f} title={f.name} disabled={f.pending}>
                      <FileArt folder marked={prefs.shortcuts.includes(f.id)} />
                      <span className="nx-name">
                        <span>{f.name}</span>
                        {mobile && (
                          <small>
                            {count} {count === 1 ? "note" : "notes"} · {date(stamp(f))}
                          </small>
                        )}
                      </span>
                      {!grid && !mobile && (
                        <>
                          <small>
                            {count} {count === 1 ? "note" : "notes"}
                          </small>
                          <time>{date(stamp(f))}</time>
                        </>
                      )}
                      {w.selecting && <Tick />}
                    </FolderButton>
                    {!w.selecting && (
                      <button
                        className="nx-more"
                        disabled={f.pending}
                        aria-label={"Actions for " + f.name}
                        onClick={() => actions(f)}
                      >
                        <MoreHorizontal size={18} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!shown.length && !here.folded && (
            <p className="nx-empty">
              {query
                ? "No matching folders"
                : start && folders.length
                  ? "Choose your favorite folders above."
                  : "Use New to create your first folder."}
            </p>
          )}
        </section>
      )}
      <section className="nx-results">
        <div className="nx-line">
          <h2>
            {heading} · {rows.length}
          </h2>
          {home && !search && !w.selecting && (
            <button className="nx-link" onClick={() => w.patch({ all: !here.all })}>
              {here.all ? "Show unfiled" : "Show all notes"}
              <ArrowRightLeft size={15} />
            </button>
          )}
          {start && !query && !w.selecting && (
            <button className="nx-link" {...target(w, { kind: "recent" })}>
              View all
              <ArrowRight size={15} />
            </button>
          )}
        </div>
        <div className={grid ? "nx-grid" : "nx-list"}>
          {rows.map((n) => (
            <NoteRow key={n.id} w={w} note={n} actions={actions} />
          ))}
        </div>
        {!rows.length && (
          <p className="nx-empty">
            {query
              ? "No matching notes"
              : place.kind === "pinned"
                ? "Pin a note to see it here."
                : home && !here.all
                  ? "No unfiled notes"
                  : "No notes here yet"}
          </p>
        )}
      </section>
    </Selection>
  );
}

function FolderButton({
  w,
  folder,
  ...props
}: React.ComponentProps<"button"> & { w: WorkspaceController; folder: NotebookWithCount }) {
  const picked = usePicked();
  return (
    <button
      {...props}
      className="nx-item"
      role={w.selecting ? "checkbox" : undefined}
      aria-checked={w.selecting ? picked.has(folder.id) : undefined}
      aria-pressed={w.mobile ? undefined : picked.has(folder.id)}
      {...target(w, { kind: "folder", id: folder.id })}
    />
  );
}

function Tick() {
  return (
    <span className="nx-tick" aria-hidden="true">
      <Check size={16} />
    </span>
  );
}
