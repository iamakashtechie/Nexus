import test from "node:test";
import assert from "node:assert/strict";
import {
  change,
  close,
  current,
  defaults,
  forget,
  fresh,
  navigate,
  reopen,
  restore,
  travel,
  view,
} from "../src/lib/workspace.ts";

test("each tab remembers its list query and positions, even for duplicate note views", () => {
  let state = fresh();
  const origin = { ...current(state).view, query: "entry", all: true };
  origin.position.scroll = 733;
  state = change(state, { view: origin });
  const note = { kind: "note", id: "a" };
  state = navigate(state, view(note));
  current(state).view.position.caret = 33;
  state = navigate(state, view(note), true);
  assert.equal(current(state).view.position.caret, 0);
  state = close(state, state.active);
  assert.equal(current(state).view.position.caret, 33);
  state = travel(state, "past");
  assert.equal(current(state).view, origin);
  state = travel(state, "future");
  assert.equal(current(state).view.position.caret, 33);
  assert.equal(current(close(state, state.active)).view.place.kind, "library");
});

test("deletion removes invalid destinations from both history directions and open tabs", () => {
  const note = { kind: "note", id: "a" };
  const first = navigate(fresh(), view(note));
  const other = navigate(travel(first, "past"), view(note), true);
  const cleaned = forget(other, "a");
  assert.ok(cleaned.tabs.every((t) => !t.future.length && t.view.place.kind === "library"));
  assert.equal(forget(navigate(first, view({ kind: "pinned" })), "a").tabs[0].past.length, 1);
});

test("startup only restores valid ids and never trusts serialized note text", () => {
  const saved = JSON.stringify({
    active: 1,
    places: [
      { kind: "folder", id: "deleted" },
      { kind: "note", id: "a", body: "private" },
      { kind: "pinned" },
    ],
  });
  const reopen = (startup, raw = saved) => restore(raw, { ...defaults, startup }, new Set(["a"]), new Set());
  assert.deepEqual(reopen("fresh"), fresh());
  assert.deepEqual(reopen("resume", "{"), fresh());
  assert.equal(current(reopen("restore")).view.place.kind, "library");
  assert.deepEqual(current(reopen("resume")).view.place, { kind: "note", id: "a" });
  assert.equal(reopen("resume").tabs.length, 2);
  assert.equal(
    current(reopen("resume", saved.replace('"active":1', '"active":0'))).view.place.kind,
    "library",
  );
});

test("closed views restore in order with history and exclude deleted items", () => {
  const folder = navigate(fresh(), view({ kind: "folder", id: "work" }));
  const note = navigate(folder, view({ kind: "note", id: "n" }));
  const closed = close(note, note.active);
  const twice = close(closed, closed.active);
  assert.equal(current(reopen(twice)).view.place.kind, "library");
  assert.equal(current(reopen(reopen(twice))).view.place.id, "n");
  assert.equal(current(reopen(closed)).past.at(-1).place.id, "work");
  assert.equal(current(reopen(forget(closed, "work"))).past.length, 1);
  assert.equal(current(reopen(forget(closed, "n"))).view.place.kind, "library");
});
