export type Destination =
  { kind: "library" | "recent" | "pinned" | "start" } | { kind: "note" | "folder"; id: string };

export type Position = { scroll: number; caret: number; end: number; textScroll: number };
export type View = {
  place: Destination;
  query: string;
  all: boolean;
  editing: boolean;
  preview: boolean;
  grid: boolean;
  folded: boolean;
  sortByDate: boolean;
  position: Position;
};
export type Tab = { id: number; view: View; past: View[]; future: View[] };
export type Workspace = { tabs: Tab[]; active: number; next: number; closed?: Tab[] };
export type Startup = "fresh" | "restore" | "resume";
export type Preferences = {
  startup: Startup;
  shortcuts: string[];
  folders: string[];
  recent: string[];
  collapsed: boolean;
  quickClosed: boolean;
  grid: boolean;
};

export const library: Destination = { kind: "library" };
export const defaults: Preferences = {
  startup: "fresh",
  shortcuts: [],
  folders: [],
  recent: [],
  collapsed: false,
  quickClosed: false,
  grid: true,
};

export function view(place: Destination, grid = true, editing = false): View {
  return {
    place,
    query: "",
    all: false,
    editing,
    preview: false,
    grid,
    folded: false,
    sortByDate: false,
    position: { scroll: 0, caret: 0, end: 0, textScroll: 0 },
  };
}

function tab(id: number, view: View): Tab {
  return { id, view, past: [], future: [] };
}

export function fresh(grid = true): Workspace {
  return { tabs: [tab(1, view(library, grid))], active: 1, next: 2 };
}

export function current(state: Workspace) {
  return state.tabs.find((t) => t.id === state.active)!;
}

export function change(state: Workspace, patch: Partial<Tab>): Workspace {
  return { ...state, tabs: state.tabs.map((t) => (t.id === state.active ? { ...t, ...patch } : t)) };
}

export function navigate(state: Workspace, target: View, separate = false): Workspace {
  if (separate)
    return {
      ...state,
      tabs: [...state.tabs, tab(state.next, target)],
      active: state.next,
      next: state.next + 1,
    };
  const active = current(state);
  return change(state, { past: [...active.past.slice(-99), active.view], view: target, future: [] });
}

export function travel(state: Workspace, direction: "past" | "future"): Workspace {
  const active = current(state);
  const other = direction === "past" ? "future" : "past";
  const target = active[direction].at(-1);
  if (!target) return state;
  return change(state, {
    view: target,
    [direction]: active[direction].slice(0, -1),
    [other]: [...active[other], active.view],
  });
}

export function close(state: Workspace, id: number): Workspace {
  const removed = state.tabs.find((t) => t.id === id);
  if (!removed) return state;
  state = { ...state, closed: [...(state.closed ?? []).slice(-19), removed] };
  const tabs = state.tabs.filter((t) => t.id !== id);
  if (!tabs.length) return navigate({ ...state, tabs }, view(library, current(state).view.grid), true);
  const index = state.tabs.findIndex((t) => t.id === id);
  return {
    ...state,
    tabs,
    active: id === state.active ? tabs[Math.min(index, tabs.length - 1)].id : state.active,
  };
}

export function reopen(state: Workspace): Workspace {
  const tab = state.closed?.at(-1);
  if (!tab) return state;
  return { ...state, closed: state.closed!.slice(0, -1), tabs: [...state.tabs, tab], active: tab.id };
}

export function forget(state: Workspace, id: string): Workspace {
  const keep = (v: View) => !("id" in v.place && v.place.id === id);
  return {
    ...state,
    closed: state.closed
      ?.filter((t) => keep(t.view))
      .map((t) => ({
        ...t,
        past: t.past.filter(keep),
        future: t.future.filter(keep),
      })),
    tabs: state.tabs.map((t) => {
      const past = t.past.filter(keep);
      const next = keep(t.view) ? t.view : (past.pop() ?? view(library, t.view.grid));
      return { ...t, past, view: next, future: t.future.filter(keep) };
    }),
  };
}

export function readPreferences(): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem("nexus:preferences") || "{}");
    const ids = (list: unknown) => (Array.isArray(list) ? list.filter((x) => typeof x === "string") : []);
    return {
      startup: p.startup === "restore" || p.startup === "resume" ? p.startup : "fresh",
      shortcuts: ids(p.shortcuts),
      folders: ids(p.folders),
      recent: ids(p.recent),
      grid: p.grid !== false,
      quickClosed: p.quickClosed === true,
      collapsed: p.collapsed === true,
    };
  } catch {
    return defaults;
  }
}

export function restore(
  raw: string | null,
  prefs: Preferences,
  notes: Set<string>,
  folders: Set<string>,
): Workspace {
  const fallback = fresh(prefs.grid);
  if (prefs.startup === "fresh" || !raw) return fallback;
  try {
    const saved = JSON.parse(raw);
    const tabs: Tab[] = [];
    let active = 0;
    for (const [i, p] of saved.places.entries()) {
      let dest: Destination;
      if (p.kind === "note" && notes.has(p.id)) dest = { kind: "note", id: p.id };
      else if (p.kind === "folder" && folders.has(p.id)) dest = { kind: "folder", id: p.id };
      else if (["library", "pinned", "recent", "start"].includes(p.kind)) dest = { kind: p.kind };
      else continue;
      if (i === saved.active) active = i + 1;
      tabs.push(tab(i + 1, view(dest, prefs.grid)));
    }
    if (!tabs.length) return fallback;
    const next = saved.places.length + 1;
    if (prefs.startup === "restore" || !active) {
      const home = tabs.find((t) => t.view.place.kind === "library");
      if (!home) tabs.unshift(tab(next, view(library, prefs.grid)));
      active = home?.id ?? next;
    }
    return { tabs, active, next: next + 1 };
  } catch {
    return fallback;
  }
}

export function rememberId(ids: string[], id: string) {
  return [id, ...ids.filter((item) => item !== id)].slice(0, 100);
}

export function displayName(title: string) {
  return title.replace(/\.md$/i, "") || "Untitled";
}
