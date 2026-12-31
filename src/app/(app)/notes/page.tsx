"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  EllipsisVertical,
  ListChecks,
  Eye,
  Home,
  LayoutGrid,
  List,
  Maximize,
  Minimize,
  PanelLeft,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Actions, type Menu } from "@/components/workspace/Actions";
import { Dialog, label, Places, Tabs, target } from "@/components/workspace/Controls";
import { RecoveryNotice } from "@/components/workspace/Recovery";
import { Explorer, SidePanel } from "@/components/workspace/Explorer";
import { useController } from "@/components/workspace/WorkspaceProvider";
import { legacyPreview } from "@/lib/legacyNote";
import { displayName, library } from "@/lib/workspace";
import { NameSearch } from "@/components/workspace/NameSearch";

const NoteEditor = dynamic(() => import("@/components/notes/NoteEditor").then((m) => m.NoteEditor), {
  ssr: false,
  loading: () => <p className="nx-empty">Loading editor…</p>,
});

export default function NotesPage() {
  const w = useController();
  const { place, here, active, prefs, mobile, focus, notes, folders, noteId } = w;
  const [menu, show] = useState<Menu | null>(null);
  const [globalSearch, setGlobalSearch] = useState(false);
  const [context, setContext] = useState(false);
  const [searchView, setSearchView] = useState<typeof here.position | null>(null);
  const searching = searchView === here.position;
  function setSearching(value: boolean) {
    setSearchView(value ? here.position : null);
  }
  const main = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const title = label(w, place);
  const item = notes.notes.find((n) => n.id === noteId);
  const folderId = place.kind === "folder" ? place.id : (item?.notebookId ?? null);
  const folder = folders.notebooks.find((f) => f.id === folderId);
  const entry = noteId ? notes.snapshots[noteId] : undefined;
  const legacy = entry ? legacyPreview(entry.note) : null;
  const status = entry?.status;
  const writing = !!noteId;
  const start = place.kind === "start";
  const sidebar = !mobile && !start && !focus && !prefs.collapsed;
  const showSearch = !writing && !start && (searching || !!here.query);
  const key = active.id + "-" + ("id" in place ? place.id : place.kind);

  useEffect(() => {
    document.title = title + " · Nexus";
  }, [title]);

  useEffect(() => {
    if (document.activeElement?.closest(".nx-tabs")) return;
    main.current?.focus({ preventScroll: true });
  }, [key]);

  useEffect(() => {
    if (searching) search.current?.focus();
  }, [searching]);

  function create() {
    void w.guard(noteId ? [noteId] : [], async () => {
      const created = await notes.createNote(folderId);
      if (created) w.created(created.id);
    });
  }
  function toggleGrid() {
    w.patch({ grid: !here.grid });
    if (!mobile && !writing) w.setPrefs({ ...prefs, grid: !here.grid });
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        menu ||
        w.busy ||
        e.isComposing ||
        w.warning ||
        e.defaultPrevented ||
        document.querySelector("dialog[open]")
      )
        return;
      const k = e.key.toLowerCase();
      if (w.selecting) {
        if (k === "escape" || k === "backspace") {
          e.preventDefault();
          w.setPicked(null);
        }
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        k === "a" &&
        !writing &&
        !window.getSelection()?.toString() &&
        (e.target === main.current || e.target === document.body)
      ) {
        e.preventDefault();
        main.current
          ?.querySelector(".nx-selectable")
          ?.dispatchEvent(
            new KeyboardEvent("keydown", { key: "a", ctrlKey: true, bubbles: true, cancelable: true }),
          );
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (k === "s" && !e.shiftKey) {
          e.preventDefault();
          setGlobalSearch(true);
          return;
        }
        if (!mobile && (k === "t" || (k === "w" && !e.shiftKey))) {
          e.preventDefault();
          if (e.repeat) return;
          if (k === "w") w.closeTab(active.id);
          else if (e.shiftKey) w.reopenTab();
          else w.open({ kind: "start" }, true);
          return;
        }
      }
      const typing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest("input,textarea,select"));
      if (!typing && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === "Backspace") {
        e.preventDefault();
        if (!e.repeat) w.back();
        return;
      }
      if (e.key === "F10" && e.shiftKey) {
        e.preventDefault();
        setContext(true);
        return;
      }
      if (e.key === "Escape") {
        if (focus) w.setFocus(false);
        else if (showSearch) {
          w.patch({ query: "" });
          setSearching(false);
        }
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === "s" && noteId) {
          e.preventDefault();
          void notes.save(noteId);
        } else if (e.key.toLowerCase() === "f" && !writing) {
          e.preventDefault();
          if (start) main.current?.querySelector("input")?.focus();
          else {
            setSearching(true);
            search.current?.focus();
          }
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function openNote(id: string) {
    w.open({ kind: "note", id });
  }
  const saveButton = noteId && (
    <button
      className={"nx-save " + status}
      aria-live="polite"
      disabled={!status || status === "saving" || status === "saved"}
      onClick={() => void notes.save(noteId)}
    >
      {status === "failed"
        ? "Retry"
        : status === "saving"
          ? "Saving…"
          : status === "unsaved"
            ? "Save"
            : "Saved"}
    </button>
  );
  const focusButton = (
    <button
      title={focus ? "Exit focus mode" : "Focus mode"}
      aria-label={focus ? "Exit focus mode" : "Focus mode"}
      onClick={() => w.setFocus(!focus)}
    >
      {focus ? <Minimize /> : <Maximize />}
    </button>
  );

  const newButton = (
    <button className="nx-primary" aria-label="New" title="New" onClick={() => show("new")}>
      {mobile || focus ? (
        <Plus />
      ) : (
        <>
          New <ChevronDown />
        </>
      )}
    </button>
  );
  const viewButton = (
    <button
      title={here.grid ? "List view" : "Grid view"}
      aria-label={here.grid ? "List view" : "Grid view"}
      onClick={toggleGrid}
    >
      {here.grid ? <List /> : <LayoutGrid />}
    </button>
  );
  const findButton = (
    <button
      title="Search library (Alt+S)"
      aria-label="Search library"
      aria-keyshortcuts="Alt+s"
      onClick={() => setGlobalSearch(true)}
    >
      <Search />
    </button>
  );

  if (!w.ready)
    return (
      <main className="nx nx-loading">
        {w.error ? (
          <>
            <p role="alert">Could not open your library.</p>
            <button
              onClick={() => {
                void notes.fetchNotes();
                void folders.fetchNotebooks();
              }}
            >
              Retry
            </button>
          </>
        ) : (
          <span role="status">Opening Library…</span>
        )}
      </main>
    );

  return (
    <div className={"nx" + (focus ? " nx-focus" : "")}>
      <div className="nx-shell" inert={w.busy}>
        <a className="nx-skip" href="#content">
          Skip to content
        </a>
        {!mobile && !focus && <Tabs w={w} />}
        {!focus && !w.selecting && (
          <header className="nx-tools">
            {!mobile && !start && (
              <button
                className={sidebar ? "nx-active" : ""}
                aria-expanded={sidebar}
                aria-label={sidebar ? "Collapse sidebar" : "Expand sidebar"}
                title={sidebar ? "Collapse sidebar" : "Expand sidebar"}
                onClick={() => w.setPrefs({ ...prefs, collapsed: !prefs.collapsed })}
              >
                <PanelLeft />
              </button>
            )}
            {(!mobile || w.canBack) && (
              <button aria-label="Back" disabled={!w.canBack} onClick={w.back}>
                <ChevronLeft />
              </button>
            )}
            {!mobile && (
              <button aria-label="Forward" disabled={!active.future.length} onClick={w.forward}>
                <ChevronRight />
              </button>
            )}
            {showSearch ? (
              <label className="nx-search">
                <Search size={16} />
                <input
                  type="search"
                  ref={search}
                  placeholder="Search by name"
                  aria-label="Search by name"
                  value={here.query}
                  onChange={(e) => {
                    setSearching(true);
                    w.patch({ query: e.target.value });
                  }}
                />
                <button
                  aria-label="Close search"
                  onClick={() => {
                    w.patch({ query: "" });
                    setSearching(false);
                  }}
                >
                  <X />
                </button>
              </label>
            ) : mobile ? (
              <div className="nx-mobiletitle">
                <h1>{title}</h1>
                {place.kind === "library" && (
                  <small>
                    {folders.notebooks.length} folders · {notes.notes.length} notes
                  </small>
                )}
              </div>
            ) : (
              <div className="nx-path">
                <button {...target(w, library)}>
                  <Home size={16} />
                  Library
                </button>
                {writing && folder && (
                  <>
                    <ChevronRight />
                    <button {...target(w, { kind: "folder", id: folder.id })}>{folder.name}</button>
                  </>
                )}
                {!start && place.kind !== "library" && (
                  <>
                    <ChevronRight />
                    <h1>{title}</h1>
                  </>
                )}
              </div>
            )}
            {(!showSearch || !mobile) && findButton}
            {(!writing || sidebar) && viewButton}
            {newButton}
            {writing ? (
              <>
                {saveButton}
                {!mobile && item && (
                  <button
                    aria-label={item.pinned ? "Unpin note" : "Pin note"}
                    aria-pressed={item.pinned}
                    onClick={() => void notes.togglePin(item)}
                  >
                    <Pin />
                  </button>
                )}
                {entry && legacy === null && (
                  <button
                    title={here.editing ? "Read" : "Edit"}
                    aria-label={here.editing ? "Read" : "Edit"}
                    onClick={() => w.patch({ editing: !here.editing })}
                  >
                    {here.editing ? <Eye /> : <Pencil />}
                    {!mobile && (here.editing ? "Read" : "Edit")}
                  </button>
                )}
                {!mobile && focusButton}
                <button aria-label="Note actions" onClick={() => item && show(item)}>
                  <Ellipsis />
                </button>
              </>
            ) : mobile ? (
              <button aria-label="More options" onClick={() => setContext(true)}>
                <EllipsisVertical />
              </button>
            ) : (
              !sidebar &&
              !showSearch && (
                <button aria-label="Settings" onClick={w.openSettings}>
                  <Settings />
                </button>
              )
            )}
          </header>
        )}
        {focus && (
          <div className="nx-exit">
            {newButton}
            {status !== "saved" && saveButton}
            {focusButton}
          </div>
        )}
        {!w.selecting && <RecoveryNotice w={w} />}
        <div className="nx-body">
          {sidebar && <SidePanel w={w} actions={show} settings={w.openSettings} />}
          <main
            id="content"
            tabIndex={-1}
            aria-label={title}
            ref={main}
            onContextMenu={(e) => {
              if (w.selecting || e.defaultPrevented || (e.target as Element).closest("dialog")) return;
              e.preventDefault();
              setContext(true);
            }}
          >
            {!writing ? (
              <Explorer key={key} w={w} actions={show} />
            ) : entry && noteId ? (
              <NoteEditor
                key={key}
                note={entry.note}
                position={here.position}
                legacy={legacy}
                isEditing={legacy === null && here.editing}
                livePreview={here.preview}
                canPreview={!mobile && !focus}
                togglePreview={() => w.patch({ preview: !here.preview })}
                onChangeTitle={(title) => notes.edit(noteId, { title })}
                onChangeMarkdown={(markdownContent) => notes.edit(noteId, { markdownContent })}
                onTogglePin={() => item && void notes.togglePin(item)}
                onSelectBacklink={openNote}
                onWikiLinkClick={(name) => {
                  const match = notes.notes.find(
                    (n) => displayName(n.title).toLowerCase() === displayName(name).toLowerCase(),
                  );
                  if (match) openNote(match.id);
                  else toast.error("Note not found");
                }}
              />
            ) : noteId && notes.openErrors[noteId] ? (
              <div className="nx-empty" role="alert">
                Could not open note.
                <button onClick={() => void notes.loadNote(noteId)}>Retry</button>
              </div>
            ) : (
              <p className="nx-empty">Opening note…</p>
            )}
          </main>
        </div>
        {mobile && !writing && !w.selecting && <Places w={w} />}
        {!mobile && !writing && (
          <footer>
            {folders.notebooks.length} folders · {notes.notes.length} notes
          </footer>
        )}
      </div>
      {menu && <Actions w={w} menu={menu} show={show} create={create} />}
      {globalSearch && <NameSearch w={w} close={() => setGlobalSearch(false)} />}
      {context && (
        <Dialog title={title} cancel={() => setContext(false)}>
          {mobile && !writing && (
            <button
              onClick={() => {
                setContext(false);
                w.setPicked([]);
              }}
            >
              <ListChecks />
              Select items
            </button>
          )}
          <button
            onClick={() => {
              setContext(false);
              create();
            }}
          >
            <Plus />
            New note
          </button>
          <button
            onClick={() => {
              setContext(false);
              show("folder");
            }}
          >
            <Plus />
            New folder
          </button>
          <button
            onClick={() => {
              setContext(false);
              setGlobalSearch(true);
            }}
          >
            <Search />
            Search library
          </button>
          {(!writing || sidebar) && (
            <button
              onClick={() => {
                setContext(false);
                toggleGrid();
              }}
            >
              {here.grid ? <List /> : <LayoutGrid />}
              {here.grid ? "List view" : "Grid view"}
            </button>
          )}
          {!writing && !start && (
            <button
              onClick={() => {
                setContext(false);
                setSearching(true);
              }}
            >
              <Search />
              Filter this view
            </button>
          )}
          {item && (
            <button
              onClick={() => {
                setContext(false);
                show(item);
              }}
            >
              <Ellipsis />
              Note actions
            </button>
          )}
          {!mobile && (
            <button
              onClick={() => {
                setContext(false);
                w.open({ kind: "start" }, true);
              }}
            >
              <Plus />
              New tab
            </button>
          )}
          {!mobile && !!w.state.closed?.length && (
            <button
              onClick={() => {
                setContext(false);
                w.reopenTab();
              }}
            >
              Reopen closed tab
            </button>
          )}
          <button
            onClick={() => {
              setContext(false);
              w.openSettings();
            }}
          >
            <Settings />
            Settings
          </button>
        </Dialog>
      )}
    </div>
  );
}
