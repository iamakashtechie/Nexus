import {
  createContext,
  useEffect,
  useContext,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import type { Destination } from "@/lib/workspace";
import { MobileBar, MobileHeading } from "./MobileSelection";
import { Dialog } from "./Controls";

type Rect = { left: number; top: number; width: number; height: number };
type Drag = { x: number; y: number; initial: string[]; pointer: number; active: boolean };
const rowSelector = ".nx-row[data-id]";
function rows(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll<HTMLElement>(rowSelector));
}
function hit(target: EventTarget) {
  return (target as HTMLElement).closest<HTMLElement>(rowSelector);
}
function between(ids: string[], anchor: string, to: string) {
  const a = ids.indexOf(anchor),
    b = ids.indexOf(to);
  return a < 0 ? [to] : ids.slice(Math.min(a, b), Math.max(a, b) + 1);
}

export function Selection({
  w,
  children,
  className,
  scope = "",
  panel,
  visible = [],
}: {
  w: WorkspaceController;
  children: ReactNode;
  className: string;
  scope?: string;
  panel?: Ref<HTMLDivElement>;
  visible?: string[];
}) {
  // A filter change should clear selection without remounting the search field.
  const [scopeKey, setScopeKey] = useState(scope);
  const [selected, set] = useState<string[]>([]);
  const [menu, show] = useState(false);
  const [rect, draw] = useState<Rect | null>(null);
  const anchor = useRef("");
  useEffect(() => {
    anchor.current = "";
  }, [scope]);
  const drag = useRef<Drag | null>(null);
  const [dest, move] = useState("");
  if (scopeKey !== scope) {
    setScopeKey(scope);
    set([]);
    show(false);
  }
  const hold = useRef<{ x: number; y: number; timer: number } | null>(null);
  const ignoreTap = useRef(false);
  function cancelHold() {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  }
  useEffect(() => cancelHold, [scope, w.mobile, w.selecting]);
  const chosen = new Set(w.mobile ? w.picked : selected);
  const notes = w.notes.notes.filter((n) => chosen.has(n.id));
  const folders = w.folders.notebooks.filter((f) => chosen.has(f.id));
  const targets: Destination[] = [
    ...folders.map((f) => ({ kind: "folder" as const, id: f.id })),
    ...notes.map((n) => ({ kind: "note" as const, id: n.id })),
  ];
  const count = targets.length;
  function select(panel: HTMLElement, id: string, toggle: boolean, extend: boolean) {
    const range = extend
      ? between(
          rows(panel).map((r) => r.dataset.id!),
          anchor.current,
          id,
        )
      : [id];
    if (!extend || !anchor.current) anchor.current = id;
    if (toggle && !extend && chosen.has(id)) set(selected.filter((i) => i !== id));
    else set(toggle ? [...new Set([...selected, ...range])] : range);
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    if (w.mobile) {
      if (ignoreTap.current && e.detail) {
        ignoreTap.current = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (w.selecting && (e.target as Element).closest(".nx-item")) {
        e.preventDefault();
        e.stopPropagation();
        const id = hit(e.target)?.dataset.id;
        if (id)
          w.setPicked((old) => (old?.includes(id) ? old.filter((i) => i !== id) : [...(old ?? []), id]));
      }
      return;
    }
    if (!e.detail) return;
    if (drag.current?.active) {
      drag.current = null;
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const target = e.target as Element;
    if (target.closest(".nx-more") || !target.closest(".nx-item")) return;
    const id = hit(target)?.dataset.id;
    if (!id) return;
    e.stopPropagation();
    e.preventDefault();
    if (e.detail === 2 && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      w.open({ kind: w.folders.notebooks.some((f) => f.id === id) ? "folder" : "note", id });
    } else select(e.currentTarget, id, e.ctrlKey || e.metaKey, e.shiftKey);
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (w.mobile || (e.target as Element).closest("input,select,textarea,dialog")) return;
    const panel = e.currentTarget;
    const id = hit(e.target)?.dataset.id;
    if (e.key === "Escape" && count) {
      set([]);
    } else if (e.key.toLowerCase() === "a" && (e.ctrlKey || e.metaKey))
      set(rows(panel).map((r) => r.dataset.id!));
    else if (id && e.key === " " && (e.target as Element).closest(".nx-item"))
      select(panel, id, true, e.shiftKey);
    else if (id && (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))) {
      hit(e.target)?.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    } else if (id && e.shiftKey && ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      const all = rows(panel),
        offset = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      const next = all[all.indexOf(hit(e.target)!) + offset];
      if (next) {
        if (!anchor.current) anchor.current = id;
        next.querySelector<HTMLButtonElement>(".nx-item")?.focus();
        select(panel, next.dataset.id!, false, true);
      }
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    drag.current = null;
    if (w.mobile) {
      cancelHold();
      ignoreTap.current = false;
      const id = hit(e.target)?.dataset.id;
      if (
        w.selecting ||
        !id ||
        !e.isPrimary ||
        e.pointerType === "mouse" ||
        !(e.target as Element).closest(".nx-item")
      )
        return;
      hold.current = {
        x: e.clientX,
        y: e.clientY,
        timer: window.setTimeout(() => {
          hold.current = null;
          ignoreTap.current = true;
          w.setPicked([id]);
        }, 450),
      };
      return;
    }
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = e.target as Element;
    if (el.closest("input,dialog,label,button:not(.nx-item)")) return;
    const panel = e.currentTarget;
    const bounds = panel.getBoundingClientRect();
    if (e.clientX >= bounds.left + panel.clientWidth) return;
    const initial = e.ctrlKey || e.metaKey || e.shiftKey ? selected : [];
    if (!hit(el)) {
      set(initial);
      panel.focus({ preventScroll: true });
    }
    drag.current = {
      x: e.clientX - bounds.left + panel.scrollLeft,
      y: e.clientY - bounds.top + panel.scrollTop,
      initial,
      pointer: e.pointerId,
      active: false,
    };
  }
  function tracking(e: PointerEvent<HTMLDivElement>) {
    const press = hold.current;
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) cancelHold();
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !(e.buttons & 1)) return;
    const panel = e.currentTarget;
    const b = panel.getBoundingClientRect();
    const x = d.x + b.left - panel.scrollLeft,
      y = d.y + b.top - panel.scrollTop;
    if (!d.active && Math.hypot(e.clientX - x, e.clientY - y) < 5) return;
    d.active = true;
    panel.setPointerCapture(d.pointer);
    const left = Math.min(x, e.clientX),
      right = Math.max(x, e.clientX),
      top = Math.min(y, e.clientY),
      bottom = Math.max(y, e.clientY);
    draw({
      left: Math.max(left, b.left),
      top: Math.max(top, b.top),
      width: Math.min(right, b.right) - Math.max(left, b.left),
      height: Math.min(bottom, b.bottom) - Math.max(top, b.top),
    });
    const ids = rows(panel)
      .filter((row) => {
        const r = row.getBoundingClientRect();
        return r.right >= left && r.left <= right && r.bottom >= top && r.top <= bottom;
      })
      .map((r) => r.dataset.id!);
    set([...new Set([...d.initial, ...ids])]);
    anchor.current = ids[0] ?? "";
    if (e.clientY > b.bottom - 12) panel.scrollTop += 14;
    if (e.clientY < b.top + 12) panel.scrollTop -= 14;
  }
  function done() {
    set([]);
    show(false);
  }
  return (
    <>
      {w.selecting && <MobileHeading w={w} count={count} visible={visible} />}
      <div
        ref={panel}
        className={className + " nx-selectable"}
        tabIndex={-1}
        onPointerDown={down}
        onPointerMove={tracking}
        onScroll={cancelHold}
        onPointerUp={() => {
          cancelHold();
          draw(null);
        }}
        onPointerCancel={() => {
          cancelHold();
          draw(null);
          drag.current = null;
        }}
        onClickCapture={click}
        onKeyDown={key}
        onContextMenuCapture={(e) => {
          if ((e.target as Element).closest("dialog")) return;
          if (w.mobile) {
            if (w.selecting || hold.current || ignoreTap.current) {
              e.preventDefault();
              e.stopPropagation();
            }
            return;
          }
          const id = hit(e.target)?.dataset.id;
          if (count > 1 && (!id || chosen.has(id))) {
            e.preventDefault();
            e.stopPropagation();
            show(true);
          } else if (id) set([id]);
        }}
      >
        <SelectedContext value={chosen}>{children}</SelectedContext>
        {rect && <div className="nx-marquee" style={rect} />}
      </div>
      {w.selecting && <MobileBar w={w} notes={notes} folders={folders} />}
      {!w.mobile && count > 0 && (
        <div className="nx-picked">
          <button onClick={() => show(true)}>
            <span role="status">{count} selected</span> · Actions
          </button>
          <button onClick={done} aria-label="Clear selection">
            ×
          </button>
        </div>
      )}
      {!w.mobile && menu && (
        <Dialog title={count + " selected"} cancel={() => show(false)}>
          <button
            onClick={() => {
              done();
              w.openTabs(targets);
            }}
          >
            Open in new tabs
          </button>
          {!!folders.length && (
            <button
              onClick={() => {
                w.setPrefs({
                  ...w.prefs,
                  shortcuts: [...new Set([...w.prefs.shortcuts, ...folders.map((f) => f.id)])],
                });
                done();
              }}
            >
              Add folders to Quick access
            </button>
          )}
          {!!notes.length && (
            <>
              <button
                onClick={() => {
                  const pin = notes.some((n) => !n.pinned);
                  done();
                  void w.guard(
                    notes.map((n) => n.id),
                    async () => {
                      for (const n of notes) if (n.pinned !== pin) await w.notes.togglePin(n);
                    },
                  );
                }}
              >
                {notes.every((n) => n.pinned) ? "Unpin" : "Pin"} selected notes
              </button>
              <label>
                Move notes to
                <select value={dest} onChange={(e) => move(e.target.value)}>
                  <option value="">Unfiled</option>
                  {w.folders.notebooks.map((f) => (
                    <option value={f.id} key={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={() => {
                  done();
                  void w.guard(
                    notes.map((n) => n.id),
                    async () => {
                      for (const n of notes) await w.notes.moveNoteToFolder(n.id, dest || null);
                    },
                  );
                }}
              >
                Move {notes.length} {notes.length === 1 ? "note" : "notes"}
              </button>
            </>
          )}
          <button onClick={done}>Clear selection</button>
        </Dialog>
      )}
    </>
  );
}

const SelectedContext = createContext(new Set<string>());
export function usePicked() {
  return useContext(SelectedContext);
}
