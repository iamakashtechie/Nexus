"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LogOut,
  RefreshCw,
  FileText,
  FilePlus,
  FolderPlus,
  Folder,
  MoreVertical,
  ChevronsDownUp,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";
import { normalizeNoteTitle } from "@/lib/fileType";
import type { MenuItem } from "@/components/ui/ContextMenu";
import type { NoteListItem } from "@/types";
import type { NotebookWithCount } from "@/hooks/useNotebooks";
import { SearchBar } from "./SearchBar";
import { FolderTreeNode } from "./FolderTreeNode";

type SidebarProps = {
  search: string;
  onSearchChange: (s: string) => void;
  notebooks: NotebookWithCount[];
  activeNotebookId: string | null;
  onSelectNotebook: (id: string | null) => void;
  onCreateNotebook: (name: string) => Promise<boolean>;
  onRenameNotebook: (id: string, name: string) => Promise<void>;
  onDeleteNotebook: (nb: NotebookWithCount) => void;
  onDownloadNotebookZip: (nb: NotebookWithCount) => void;
  onNotebookContextMenu: (e: React.MouseEvent, items: MenuItem[]) => void;
  onOpenNotebookActionsSheet: (nb: NotebookWithCount) => void;
  notes: NoteListItem[];
  loadingNotes: boolean;
  activeNoteId: string | null;
  onSelectNote: (note: NoteListItem) => void;
  onCreateNote: () => void;
  onLogout: () => void;
  onRefresh: () => void;
  onNoteContextMenu: (
    e: React.MouseEvent,
    note: NoteListItem,
    rect?: DOMRect
  ) => void;
  onOpenNoteActionsSheet: (note: NoteListItem) => void;
  onTogglePin: (note: NoteListItem) => void;
};

export function Sidebar({
  search,
  onSearchChange,
  notebooks,
  activeNotebookId,
  onSelectNotebook,
  onCreateNotebook,
  onRenameNotebook,
  onDeleteNotebook,
  onDownloadNotebookZip,
  onNotebookContextMenu,
  onOpenNotebookActionsSheet,
  notes,
  loadingNotes,
  activeNoteId,
  onSelectNote,
  onCreateNote,
  onLogout,
  onRefresh,
  onNoteContextMenu,
  onOpenNoteActionsSheet,
  onTogglePin,
}: SidebarProps) {
  // ── Tree view state ──────────────────────────────────────────────
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    new Set()
  );
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem("nexus_sidebar_collapsed");
    setIsCollapsed(stored === "true");
  }, []);

  const toggleSidebar = () => {
    setIsCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem("nexus_sidebar_collapsed", String(next));
      return next;
    });
  };

  // Toggle a folder's expanded state and mark it as active (for note creation context)
  const toggleFolder = useCallback(
    (id: string) => {
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
      onSelectNotebook(id);
    },
    [onSelectNotebook]
  );

  // ── Group notes by notebook ──────────────────────────────────────
  const notesByNotebook = useMemo(() => {
    const byFolder: Record<string, NoteListItem[]> = {};
    const unfiled: NoteListItem[] = [];
    for (const note of notes) {
      if (note.notebookId) {
        (byFolder[note.notebookId] ??= []).push(note);
      } else {
        unfiled.push(note);
      }
    }
    return { byFolder, unfiled };
  }, [notes]);

  // ── Search-aware expansion ───────────────────────────────────────
  const hasSearch = search.trim().length > 0;

  // During search, auto-expand folders that contain matching notes
  const effectiveExpanded = useMemo(() => {
    if (!hasSearch) return expandedFolders;
    const autoExpanded = new Set<string>();
    for (const note of notes) {
      if (note.notebookId) autoExpanded.add(note.notebookId);
    }
    return autoExpanded;
  }, [hasSearch, expandedFolders, notes]);

  // During search, only show folders that have matching notes
  const visibleNotebooks = useMemo(() => {
    if (!hasSearch) return notebooks;
    return notebooks.filter(
      (nb) => (notesByNotebook.byFolder[nb.id]?.length ?? 0) > 0
    );
  }, [hasSearch, notebooks, notesByNotebook.byFolder]);

  // ── New folder creation ──────────────────────────────────────────
  const handleSubmitNewFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    void onCreateNotebook(trimmed).then((ok) => {
      if (ok) {
        setCreatingFolder(false);
        setNewFolderName("");
      }
    });
  };

  // ── Render ───────────────────────────────────────────────────────
  return (
    <aside
      className={`flex-col w-full md:w-72 shrink-0 border-r border-border bg-surface relative ${
        !activeNoteId ? "flex" : "hidden md:flex"
      } ${isCollapsed ? "md:w-12" : ""}`}
    >
      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-border/50 shrink-0 z-10 bg-surface">
        <div className={`flex items-center ${isCollapsed ? "md:justify-center" : "gap-2.5"}`}>
          <div className="w-6 h-6 rounded-[4px] bg-text text-bg flex items-center justify-center font-bold text-[11px] tracking-tighter">
            N
          </div>
          <span className={`font-semibold text-base md:text-sm tracking-tight text-text ${
            isCollapsed ? "md:hidden" : ""
          }`}>
            Nexus
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={toggleSidebar}
            className="hidden md:flex p-1.5 rounded-md text-muted hover:text-text hover:bg-surface-hover transition-colors"
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
          <div className={`hidden md:flex items-center gap-1 ${
            isCollapsed ? "md:hidden" : ""
          }`}>
            <ThemeSwitcher />
            <button
              onClick={onLogout}
              className="p-1.5 rounded-md text-muted hover:text-text hover:bg-surface-hover transition-colors"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Scrollable tree view ────────────────────────────────── */}
      <div className={`flex-1 overflow-y-auto pb-24 md:pb-4 ${
        isCollapsed ? "md:hidden" : ""
      }`}>
        <SearchBar value={search} onChange={onSearchChange} />

        <div className="px-2 pt-0.5">
          {/* Section header with actions (VSCode style) */}
          <div className="px-1.5 pb-1.5 flex items-center justify-between">
            <h3 className="text-[11px] font-semibold text-muted uppercase tracking-wider">
              Explorer
            </h3>
            <div className="flex items-center gap-1 md:gap-0.5">
              <button
                data-testid="new-note-btn"
                onClick={onCreateNote}
                className="p-1.5 md:p-1 rounded-md text-muted hover:text-text hover:bg-surface-hover transition-colors min-h-[34px] min-w-[34px] md:min-h-0 md:min-w-0 flex items-center justify-center"
                title="New Note"
                aria-label="New Note"
              >
                <FilePlus className="w-[17px] h-[17px] md:w-[15px] md:h-[15px]" />
              </button>
              <button
                onClick={() => setCreatingFolder(true)}
                className="p-1.5 md:p-1 rounded-md text-muted hover:text-text hover:bg-surface-hover transition-colors min-h-[34px] min-w-[34px] md:min-h-0 md:min-w-0 flex items-center justify-center"
                title="New Folder"
                aria-label="New Folder"
              >
                <FolderPlus className="w-[17px] h-[17px] md:w-[15px] md:h-[15px]" />
              </button>
              <button
                onClick={onRefresh}
                className="p-1.5 md:p-1 rounded-md text-muted hover:text-text hover:bg-surface-hover transition-colors min-h-[34px] min-w-[34px] md:min-h-0 md:min-w-0 flex items-center justify-center"
                title="Refresh"
                aria-label="Refresh"
              >
                <RefreshCw
                  className={`w-[16px] h-[16px] md:w-[14px] md:h-[14px] ${
                    loadingNotes ? "animate-spin" : ""
                  }`}
                />
              </button>
              <button
                onClick={() => setExpandedFolders(new Set())}
                className="p-1.5 md:p-1 rounded-md text-muted hover:text-text hover:bg-surface-hover transition-colors min-h-[34px] min-w-[34px] md:min-h-0 md:min-w-0 flex items-center justify-center"
                title="Collapse All Folders"
                aria-label="Collapse All Folders"
              >
                <ChevronsDownUp className="w-[17px] h-[17px] md:w-[15px] md:h-[15px]" />
              </button>
            </div>
          </div>

          {/* Loading state */}
          {loadingNotes ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted">
              <RefreshCw
                size={20}
                strokeWidth={1.5}
                className="mb-2 animate-spin"
              />
              <p className="text-xs mt-1">Loading…</p>
            </div>
          ) : (
            <>
              {/* ── "All Notes" entry ─────────────────────────── */}
              <button
                onClick={() => onSelectNotebook(null)}
                className={`w-full flex items-center gap-[5px] px-1.5 py-[7px] text-[15px] md:text-[13px] rounded-lg transition-colors min-h-[40px] md:min-h-[34px] mb-px ${
                  activeNotebookId === null
                    ? "bg-surface-hover/80 text-text font-medium"
                    : "text-muted hover:bg-surface-hover/50 hover:text-text"
                }`}
              >
                <Folder size={15} className="ml-[19px]" />
                <span>All Notes</span>
              </button>

              {/* ── Inline New Folder Form (top placement) ───── */}
              {creatingFolder && (
                <form
                  className="flex items-center gap-2 px-3 py-1.5 ml-1 my-1"
                  onSubmit={handleSubmitNewFolder}
                >
                  <FolderPlus
                    size={14}
                    className="shrink-0 text-accent/70"
                  />
                  <input
                    autoFocus
                    placeholder="Folder name"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onBlur={() => {
                      setCreatingFolder(false);
                      setNewFolderName("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setCreatingFolder(false);
                        setNewFolderName("");
                      }
                    }}
                    className="flex-1 text-[12px] bg-transparent outline-none border-b border-accent text-text py-0.5 placeholder:text-muted/40"
                  />
                </form>
              )}

              {/* ── Folder tree ───────────────────────────────── */}
              {visibleNotebooks.map((nb) => {
                const folderNotes =
                  notesByNotebook.byFolder[nb.id] ?? [];
                return (
                  <FolderTreeNode
                    key={nb.id}
                    notebook={nb}
                    isExpanded={effectiveExpanded.has(nb.id)}
                    isActive={activeNotebookId === nb.id}
                    onToggle={() => toggleFolder(nb.id)}
                    noteCount={folderNotes.length}
                    onContextMenu={onNotebookContextMenu}
                    onOpenActionsSheet={onOpenNotebookActionsSheet}
                    onRename={onRenameNotebook}
                    onDelete={onDeleteNotebook}
                    onDownloadZip={onDownloadNotebookZip}
                  >
                    {folderNotes.length > 0 ? (
                      folderNotes.map((note) => (
                        <NoteTreeItem
                          key={note.id}
                          note={note}
                          isActive={activeNoteId === note.id}
                          onSelect={onSelectNote}
                          onContextMenu={onNoteContextMenu}
                          onOpenActionsSheet={onOpenNoteActionsSheet}
                          onTogglePin={onTogglePin}
                        />
                      ))
                    ) : (
                      <p className="text-[11px] text-muted/40 px-2.5 py-2 italic">
                        No notes yet
                      </p>
                    )}
                  </FolderTreeNode>
                );
              })}

              {/* ── Unfiled notes ─────────────────────────────── */}
              {notesByNotebook.unfiled.length > 0 && notebooks.length > 0 && (
                <div className="mt-2">
                  <div className="px-1.5 pb-1 pt-1">
                    <p className="text-[10px] font-semibold text-muted/40 uppercase tracking-wider">
                      Unfiled
                    </p>
                  </div>
                  {notesByNotebook.unfiled.map((note) => (
                    <NoteTreeItem
                      key={note.id}
                      note={note}
                      isActive={activeNoteId === note.id}
                      onSelect={onSelectNote}
                      onContextMenu={onNoteContextMenu}
                      onOpenActionsSheet={onOpenNoteActionsSheet}
                      onTogglePin={onTogglePin}
                    />
                  ))}
                </div>
              )}

              {/* If there are no folders, show all notes directly */}
              {notebooks.length === 0 &&
                notesByNotebook.unfiled.map((note) => (
                  <NoteTreeItem
                    key={note.id}
                    note={note}
                    isActive={activeNoteId === note.id}
                    onSelect={onSelectNote}
                    onContextMenu={onNoteContextMenu}
                    onOpenActionsSheet={onOpenNoteActionsSheet}
                    onTogglePin={onTogglePin}
                  />
                ))}

              {/* ── Empty state ────────────────────────────────── */}
              {!loadingNotes &&
                notebooks.length === 0 &&
                notes.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 text-muted">
                    <FileText
                      size={24}
                      strokeWidth={1.5}
                      className="mb-2 opacity-40"
                    />
                    <p className="text-xs">No notes yet</p>
                  </div>
                )}
            </>
          )}
        </div>
      </div>

      {/* ── Mobile footer ───────────────────────────────────────── */}
      <div className="md:hidden p-4 border-t border-border/50 flex items-center justify-between shrink-0">
        <button
          onClick={onLogout}
          className="text-[13px] text-muted flex items-center gap-2"
        >
          <LogOut size={16} />
          Logout
        </button>
        <ThemeSwitcher />
      </div>
    </aside>
  );
}

// ── Note item for the tree view ────────────────────────────────────
// Compact variant of the old NoteListItem, designed for nesting inside folders.

type NoteTreeItemProps = {
  note: NoteListItem;
  isActive: boolean;
  onSelect: (note: NoteListItem) => void;
  onContextMenu: (
    e: React.MouseEvent,
    note: NoteListItem,
    rect?: DOMRect
  ) => void;
  onOpenActionsSheet: (note: NoteListItem) => void;
  onTogglePin: (note: NoteListItem) => void;
};

function NoteTreeItem({
  note,
  isActive,
  onSelect,
  onContextMenu,
  onOpenActionsSheet,
  onTogglePin,
}: NoteTreeItemProps) {
  return (
    <div
      onClick={() => onSelect(note)}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu(e, note);
      }}
      className={`group relative flex items-center gap-2 px-2.5 py-[6px] rounded-lg cursor-pointer transition-all mb-px min-h-[36px] md:min-h-[30px] ${
        isActive
          ? "bg-surface-hover/80 text-text"
          : "hover:bg-surface-hover/50 text-text/80"
      } ${note.pending ? "opacity-60" : ""}`}
    >
      <FileText size={14} strokeWidth={1.5} className="shrink-0 text-muted/50" />
      <div className="flex-1 min-w-0">
        <p
          className={`text-[14px] md:text-[12.5px] truncate leading-tight ${
            isActive ? "font-medium text-text" : "font-normal"
          }`}
        >
          {normalizeNoteTitle(note.title)}
          {note.pending && (
            <span className="ml-1 text-[10px] text-muted/60">Saving…</span>
          )}
        </p>
      </div>

      {/* Pin indicator */}
      {note.pinned && (
        <span className="w-1.5 h-1.5 rounded-full bg-accent/50 shrink-0" />
      )}

      {/* Date — subtle, only on desktop hover */}
      <span className="hidden md:group-hover:hidden md:block text-[10px] text-muted/40 tabular-nums shrink-0">
        {new Date(note.updatedAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })}
      </span>

      {/* Mobile actions button */}
      <button
        className="md:hidden p-1.5 -mr-1 text-muted min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md hover:bg-surface-hover transition-colors"
        onClick={(e) => {
          e.stopPropagation();
          onOpenActionsSheet(note);
        }}
        aria-label="Note actions"
      >
        <MoreVertical size={14} />
      </button>

      {/* Desktop hover actions */}
      <div className="hidden md:group-hover:flex items-center gap-0.5 shrink-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(note);
          }}
          className="text-muted hover:text-accent p-1 rounded-md transition-colors"
          title={note.pinned ? "Unpin" : "Pin"}
        >
          <PinIcon filled={!!note.pinned} size={13} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            const rect = (
              e.currentTarget as HTMLElement
            ).getBoundingClientRect();
            onContextMenu(e, note, rect);
          }}
          className="text-muted hover:text-text p-1 rounded-md transition-colors"
          title="More"
        >
          <MoreVertical size={13} />
        </button>
      </div>
    </div>
  );
}

// ── Pin icon ───────────────────────────────────────────────────────

function PinIcon({ filled, size = 16 }: { filled: boolean; size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}