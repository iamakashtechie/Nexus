import { useEffect, useId, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { Clock3, FileText, Folder, Folders, Grid2X2, Pin, Plus, Settings, X } from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { displayName, type Destination } from "@/lib/workspace";

export function FileArt({ folder, marked }: { folder?: boolean; marked?: boolean }) {
  const id = useId();
  return folder ? (
    <svg aria-hidden="true" className="nx-art" viewBox="0 0 88 74">
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="var(--folder-top)" />
        <stop offset="1" stopColor="var(--folder-base)" />
      </linearGradient>
      <path
        d="M2 12Q2 4 10 4H30Q34 4 37 7L41 11H78Q86 11 86 19V63Q86 70 78 70H10Q2 70 2 62Z"
        fill="var(--folder-tab)"
        stroke="var(--folder-base)"
      />
      <rect x="7" y="16" width="74" height="43" rx="5" fill="var(--paper)" />
      <path
        d="M2 25Q2 19 9 19H34Q38 19 42 16H78Q86 16 86 24V63Q86 71 78 71H10Q2 71 2 63Z"
        fill={"url(#" + id + ")"}
        stroke="#ffffff38"
      />
      {marked && <path d="M67 21h10v16l-5-3.5-5 3.5z" fill="var(--ink)" />}
    </svg>
  ) : (
    <svg className="nx-art" aria-hidden="true" viewBox="0 0 44 46">
      <path d="M9 1h18l11 11v29q0 4-4 4H9q-4 0-4-4V5q0-4 4-4" fill="var(--paper)" />
      <path d="M27 1v8q0 3 3 3h8" fill="var(--fold)" />
      <path d="M11 18h20M11 23h15" fill="none" stroke="var(--ink)" strokeWidth="2.3" strokeLinecap="round" />
      <rect x="8" y="28" width="33" height="15" rx="3" fill="var(--ink)" />
      <path d="M13 39v-7l3.5 4 3.5-4v7m5 0v-7q7-1 7 3.5t-7 3.5" fill="none" stroke="white" strokeWidth="2" />
    </svg>
  );
}

export function label(w: WorkspaceController, p: Destination) {
  if (p.kind === "note")
    return displayName(
      w.notes.snapshots[p.id]?.note.title ?? w.notes.notes.find((n) => n.id === p.id)?.title ?? "",
    );
  if (p.kind === "folder") return w.folders.notebooks.find((n) => n.id === p.id)?.name ?? "Folder";
  return { library: "Library", recent: "Recent", pinned: "Pinned", start: "New tab" }[p.kind];
}

const icons = {
  library: Folders,
  recent: Clock3,
  pinned: Pin,
  start: Grid2X2,
  folder: Folder,
  note: FileText,
};
export const places = ["library", "recent", "pinned"] as const;

export function target(w: WorkspaceController, p: Destination) {
  function follow(e: MouseEvent) {
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    w.open(p, e.ctrlKey || e.metaKey || e.button === 1);
  }
  return { onClick: follow, onAuxClick: follow };
}

export function Places({ w }: { w: WorkspaceController }) {
  return (
    <nav className="nx-places" aria-label="Browse">
      {places.map((kind) => {
        const Icon = icons[kind];
        return (
          <button
            key={kind}
            {...target(w, { kind })}
            aria-current={w.place.kind === kind ? "page" : undefined}
          >
            <Icon size={17} />
            {label(w, { kind })}
          </button>
        );
      })}
      {w.mobile && (
        <button onClick={w.openSettings}>
          <Settings size={20} />
          Settings
        </button>
      )}
    </nav>
  );
}

export function Tabs({ w }: { w: WorkspaceController }) {
  const strip = useRef<HTMLDivElement>(null);
  const { tabs, active } = w.state;
  useEffect(() => {
    strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "nearest" });
  }, [active]);
  return (
    <nav className="nx-tabs" aria-label="Open tabs">
      <button className="nx-brand" aria-label="Go to Library" onClick={() => w.open({ kind: "library" })}>
        <svg width="25" viewBox="0 0 26 24" aria-hidden="true">
          <path fill="var(--folder-base)" d="M2 6l6-4v15l-6 5zm16 0 6-4v16l-6 4z" />
          <path fill="var(--paper)" d="M2 6l6-4 16 16-6 4z" />
        </svg>
      </button>
      <div
        ref={strip}
        className="nx-strip"
        onKeyDown={(e) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End", "Delete"].includes(e.key)) return;
          const buttons = Array.from(strip.current!.querySelectorAll<HTMLButtonElement>(".nx-tab-main"));
          const index = buttons.indexOf(e.target as HTMLButtonElement);
          if (index < 0) return;
          e.preventDefault();
          if (e.key === "Delete") {
            w.closeTab(tabs[index].id);
            return;
          }
          const next =
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? tabs.length - 1
                : (index + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
          buttons[next].focus();
          w.select(tabs[next].id);
        }}
      >
        {tabs.map((t) => {
          const p = t.view.place,
            title = label(w, p),
            Icon = icons[p.kind];
          const status = p.kind === "note" ? w.notes.snapshots[p.id]?.status : undefined;
          return (
            <div
              key={t.id}
              className={"nx-tab" + (active === t.id ? " selected" : "")}
              onAuxClick={(e) => {
                if (e.button === 1) w.closeTab(t.id);
              }}
            >
              <button
                className="nx-tab-main"
                title={title}
                aria-current={t.id === active ? "page" : undefined}
                onClick={() => w.select(t.id)}
              >
                <Icon size={15} />
                <span>{title}</span>
                {status && status !== "saved" && (
                  <b title={status} aria-label={status}>
                    {status === "failed" ? "!" : "•"}
                  </b>
                )}
              </button>
              <button aria-label={"Close " + title} onClick={() => w.closeTab(t.id)}>
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
      <button
        aria-label="New tab"
        title="New tab (Alt+T)"
        aria-keyshortcuts="Alt+t"
        onClick={() => w.open({ kind: "start" }, true)}
      >
        <Plus size={19} />
      </button>
    </nav>
  );
}

export function Dialog({
  title,
  children,
  className = "",
  cancel,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  cancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const start = useRef<number | null>(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const field = dialog.querySelector<HTMLInputElement>("input[type=text],input[type=search]");
    field?.focus();
    field?.select();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className={"nx-dialog " + className}
      ref={ref}
      aria-labelledby={id}
      onCancel={cancel}
      onClick={(e) => {
        if (e.target === ref.current) cancel();
      }}
    >
      <section>
        <header
          onPointerDown={(e) => {
            if (
              e.pointerType !== "touch" ||
              (e.target as Element).closest("button") ||
              !e.currentTarget.matches(".nx-dialog:not(.nx-find) header")
            )
              return;
            start.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerCancel={() => {
            start.current = null;
          }}
          onPointerUp={(e) => {
            if (start.current !== null && e.clientY - start.current > 56) cancel();
            start.current = null;
          }}
        >
          <h2 id={id}>{title}</h2>
          <button aria-label="Close dialog" onClick={cancel}>
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
