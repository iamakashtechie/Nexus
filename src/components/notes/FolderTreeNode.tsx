"use client";

import { useState } from "react";
import {
  ChevronRight,
  Folder,
  FolderOpen,
  MoreVertical,
  Edit3,
  FileDown,
  Trash2,
} from "lucide-react";
import type { MenuItem } from "@/components/ui/ContextMenu";
import type { NotebookWithCount } from "@/hooks/useNotebooks";

type FolderTreeNodeProps = {
  notebook: NotebookWithCount;
  isExpanded: boolean;
  isActive: boolean;
  onToggle: () => void;
  noteCount: number;
  onContextMenu: (e: React.MouseEvent, items: MenuItem[]) => void;
  onOpenActionsSheet: (nb: NotebookWithCount) => void;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (nb: NotebookWithCount) => void;
  onDownloadZip: (nb: NotebookWithCount) => void;
  children?: React.ReactNode;
};

export function FolderTreeNode({
  notebook,
  isExpanded,
  isActive,
  onToggle,
  noteCount,
  onContextMenu,
  onOpenActionsSheet,
  onRename,
  onDelete,
  onDownloadZip,
  children,
}: FolderTreeNodeProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");

  const handleStartRename = () => {
    setIsRenaming(true);
    setRenameValue(notebook.name);
  };

  const handleSubmitRename = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    void onRename(notebook.id, trimmed);
    setIsRenaming(false);
    setRenameValue("");
  };

  const handleCancelRename = () => {
    setIsRenaming(false);
    setRenameValue("");
  };

  const contextMenuItems: MenuItem[] = [
    {
      label: "Download Folder (.zip)",
      icon: <FileDown size={14} />,
      onClick: () => onDownloadZip(notebook),
    },
    {
      label: "Rename",
      icon: <Edit3 size={14} />,
      onClick: handleStartRename,
    },
    {
      label: "Delete Folder",
      icon: <Trash2 size={14} />,
      onClick: () => onDelete(notebook),
      danger: true,
      divider: true,
    },
  ];

  if (isRenaming) {
    return (
      <form
        className="flex items-center gap-2 px-3 py-1.5 ml-1"
        onSubmit={handleSubmitRename}
      >
        <Folder size={14} className="shrink-0 text-muted/50" />
        <input
          autoFocus
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          onBlur={handleCancelRename}
          onKeyDown={(e) => {
            if (e.key === "Escape") handleCancelRename();
          }}
          className="flex-1 text-[13px] bg-transparent outline-none border-b border-accent/50 text-text py-0.5 placeholder:text-muted/50"
        />
      </form>
    );
  }

  return (
    <div className="mb-px">
      {/* Folder row */}
      <div
        onClick={onToggle}
        onContextMenu={(e) => {
          e.preventDefault();
          onContextMenu(e, contextMenuItems);
        }}
        className={`w-full flex items-center justify-between gap-1 px-1.5 py-[7px] text-[15px] md:text-[13px] rounded-lg cursor-pointer transition-colors min-h-[40px] md:min-h-[34px] group ${
          isActive
            ? "bg-surface-hover/80 text-text font-medium"
            : "text-muted hover:bg-surface-hover/50 hover:text-text"
        } ${notebook.pending ? "opacity-60" : ""}`}
      >
        <span className="flex items-center gap-[5px] truncate min-w-0">
          <ChevronRight
            size={14}
            strokeWidth={2}
            className={`shrink-0 text-muted/50 transition-transform duration-150 ease-out ${
              isExpanded ? "rotate-90" : ""
            }`}
          />
          {isExpanded ? (
            <FolderOpen size={15} className="shrink-0 text-accent/70" />
          ) : (
            <Folder size={15} className="shrink-0" />
          )}
          <span className="truncate">{notebook.name}</span>
          {notebook.pending && (
            <span className="text-[10px] text-muted/60">Saving…</span>
          )}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {!isExpanded && noteCount > 0 && (
            <span className="text-[10px] text-muted/40 tabular-nums px-1.5 py-0.5 bg-surface-hover/40 rounded-md">
              {noteCount}
            </span>
          )}
          <button
            className="md:hidden p-1.5 -mr-0.5 text-muted hover:text-text rounded-md transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              onOpenActionsSheet(notebook);
            }}
            aria-label="Folder actions"
          >
            <MoreVertical size={14} />
          </button>
        </div>
      </div>

      {/* Collapsible children — CSS grid trick for smooth height animation */}
      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${
          isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <div className="pl-[18px] ml-[11px] border-l border-border/25 py-px">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
