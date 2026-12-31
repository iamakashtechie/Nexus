"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useNotes } from "./useNotes";
import { useNotebooks } from "./useNotebooks";
import {
  change,
  close,
  current,
  defaults,
  forget,
  fresh,
  library,
  navigate,
  readPreferences,
  rememberId,
  reopen,
  restore,
  travel,
  view,
  type Destination,
  type View,
  type Workspace,
} from "@/lib/workspace";

// Keep the same phone interaction model when a touch screen rotates.
const small = "(max-width: 740px), (pointer: coarse) and (max-width: 1024px) and (max-height: 540px)";
const sessionKey = "nexus:workspace";

export function useWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const fromWorkspace = useRef(false);
  const [picked, setPicked] = useState<string[] | null>(null);
  const notes = useNotes();
  const folders = useNotebooks();
  const [prefs, setPrefs] = useState(defaults);
  const [state, setState] = useState(() => fresh());
  const [ready, setReady] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [focus, setFocus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<{ id: string; retry: () => void } | null>(null);
  const lock = useRef(false);
  const active = current(state);
  const here = active.view;
  const place = here.place;
  const noteId = place.kind === "note" ? place.id : null;
  const selecting = mobile && picked !== null && !noteId;
  const loading = notes.loading || folders.loading;
  const error = notes.loadError || folders.loadError;

  useEffect(() => {
    const media = matchMedia(small);
    function resize() {
      setMobile(media.matches);
      if (!media.matches) setPicked(null);
    }
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  useEffect(() => {
    if (ready || loading || error) return;
    const prefs = readPreferences();
    setPrefs(prefs);
    let initial = fresh(matchMedia(small).matches ? false : prefs.grid);
    if (!matchMedia(small).matches) {
      try {
        initial = restore(
          localStorage.getItem(sessionKey),
          prefs,
          new Set(notes.notes.map((n) => n.id)),
          new Set(folders.notebooks.map((f) => f.id)),
        );
      } catch {
        /* Storage is optional. */
      }
    }
    setState(initial);
    setReady(true);
  }, [ready, loading, error, notes.notes, folders.notebooks]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem("nexus:preferences", JSON.stringify(prefs));
    } catch {}
  }, [prefs, ready]);

  useEffect(() => {
    if (!ready || mobile || matchMedia(small).matches) return;
    try {
      if (prefs.startup === "fresh") localStorage.removeItem(sessionKey);
      else
        localStorage.setItem(
          sessionKey,
          JSON.stringify({
            places: state.tabs.map((t) => t.view.place),
            active: state.tabs.indexOf(active),
          }),
        );
    } catch {}
  }, [ready, mobile, prefs.startup, state, active]);

  const prune = notes.prune;
  useEffect(() => {
    prune(new Set(state.tabs.flatMap((t) => (t.view.place.kind === "note" ? [t.view.place.id] : []))));
  }, [state.tabs, prune, notes.snapshots]);

  const loadNote = notes.loadNote;
  useEffect(() => {
    if (noteId) void loadNote(noteId);
    if (place.kind === "folder" || place.kind === "note") {
      const key = place.kind === "folder" ? "folders" : "recent";
      setPrefs((old) => ({ ...old, [key]: rememberId(old[key], place.id) }));
    }
  }, [noteId, place, loadNote]);

  // Only release the last view once its entire draft has been acknowledged.
  // A second tab for the same note can keep the draft open.
  async function guard(ids: string[], action: () => void | Promise<void>, force = false) {
    if (lock.current) return;
    setWarning(null);
    lock.current = true;
    setBusy(true);
    try {
      for (const id of ids) {
        const status = notes.status(id);
        if (status === "saved") continue;
        if ((!force && (!notes.autoSaveEnabled || status === "failed")) || !(await notes.save(id))) {
          setWarning({ id, retry: () => void guard(ids, action, true) });
          return;
        }
      }
      await action();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function transition(next: Workspace) {
    const kept = new Set(next.tabs.flatMap((t) => (t.view.place.kind === "note" ? [t.view.place.id] : [])));
    const leaving = state.tabs.flatMap(({ view: { place } }) =>
      place.kind === "note" && !kept.has(place.id) ? [place.id] : [],
    );
    void guard(leaving, () => {
      setPicked(null);
      setState(next);
      setFocus(false);
    });
  }

  function open(target: Destination, separate = false) {
    if ((!separate || mobile) && "id" in target && "id" in place && target.id === place.id) return;
    transition(
      navigate(
        state,
        view(target, target.kind === "note" ? false : noteId ? !mobile && prefs.grid : here.grid),
        separate && !mobile,
      ),
    );
  }

  function back() {
    if (selecting) setPicked(null);
    else if (focus) setFocus(false);
    else if (active.past.length) transition(travel(state, "past"));
    else if (place.kind !== "library")
      transition(change(state, { view: view(library, here.grid), future: [here] }));
  }

  const patch = useCallback((fields: Partial<View>) => {
    setState((old) => change(old, { view: { ...current(old).view, ...fields } }));
  }, []);

  // Keep a same-document history entry while there's a view to go back to.
  // Browser Back and the toolbar both pass through the same save guard.
  const canBack = !!active.past.length || place.kind !== "library";
  const handleBack = useEffectEvent(() => {
    if (lock.current) return;
    const dialog = Array.from(document.querySelectorAll<HTMLDialogElement>("dialog[open]")).at(-1);
    if (dialog) dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    else if (selecting || canBack) back();
  });
  useEffect(() => {
    if (!ready || pathname !== "/notes" || (!mobile && !canBack)) return;
    function arm() {
      if (!history.state?.nexusView) history.pushState({ nexusView: true }, "", location.href);
    }
    arm();
    function pop() {
      if (location.pathname !== "/notes") return;
      arm();
      handleBack();
    }
    // Handle the same-document entry before the router updates its subscribers.
    window.addEventListener("popstate", pop, true);
    return () => window.removeEventListener("popstate", pop, true);
  }, [ready, pathname, mobile, canBack]);

  function remove(id: string) {
    setState((old) => forget(old, id));
    setPrefs((old) => ({
      ...old,
      folders: old.folders.filter((i) => i !== id),
      recent: old.recent.filter((i) => i !== id),
      shortcuts: old.shortcuts.filter((i) => i !== id),
    }));
    setFocus(false);
  }

  return {
    notes,
    folders,
    picked,
    setPicked,
    selecting,
    openSettings: () => {
      fromWorkspace.current = true;
      setPicked(null);
      router.push("/settings");
    },
    leaveSettings: () => {
      if (fromWorkspace.current) router.back();
      else router.replace("/notes");
    },
    prefs,
    setPrefs,
    state,
    mobile,
    focus,
    setFocus,
    ready,
    error,
    busy,
    guard,
    warning,
    cancelWarning: () => setWarning(null),
    active,
    here,
    place,
    noteId,
    open,
    patch,
    back,
    canBack,
    remove,
    forward: () => transition(travel(state, "future")),
    select: (id: number) => transition({ ...state, active: id }),
    openTabs: (targets: Destination[]) =>
      transition(targets.reduce((next, target) => navigate(next, view(target, here.grid), true), state)),
    reopenTab: () => transition(reopen(state)),
    closeTab: (id: number) => transition(close(state, id)),
    created: (id: string) => {
      setPicked(null);
      setState((old) => navigate(old, view({ kind: "note", id }, false, true)));
      setFocus(false);
    },
  };
}
export type WorkspaceController = ReturnType<typeof useWorkspace>;
