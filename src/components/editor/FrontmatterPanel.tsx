"use client";

import { useState } from "react";
import { Pin, Settings2 } from "lucide-react";
import type { NoteWithNotebook } from "@/types";

type FrontmatterPanelProps = {
  note: NoteWithNotebook;
  onTogglePin: () => void;
};

export function FrontmatterPanel({
  note,
  onTogglePin,
}: FrontmatterPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      data-testid="frontmatter-panel"
      className="border-t border-border/40 bg-surface/30 px-5 md:px-8 py-3 shrink-0"
    >
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted font-semibold"
      >
        <Settings2 size={11} />
        Properties
      </button>
      {open && (
        <div className="mt-3 grid grid-cols-1 md:grid-cols-[160px_1fr] gap-x-6 gap-y-3 text-[12px]">
          <Row label="Pinned" icon={<Pin size={11} />}>
            <button
              type="button"
              onClick={onTogglePin}
              className={`text-[11px] px-2.5 py-1 rounded-md border transition-colors ${
                note.pinned
                  ? "bg-text text-bg border-transparent"
                  : "border-border text-muted hover:text-text"
              }`}
            >
              {note.pinned ? "Pinned" : "Pin note"}
            </button>
          </Row>
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="contents">
      <div className="flex items-center gap-1.5 text-muted text-[11px] uppercase tracking-wider">
        {icon}
        {label}
      </div>
      <div>{children}</div>
    </div>
  );
}
