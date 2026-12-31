import test from "node:test";
import assert from "node:assert/strict";
import { NoteDraft, summary } from "../src/lib/noteDrafts.ts";
import { titleForType } from "../src/lib/fileType.ts";
import { updateNoteSchema } from "../src/lib/validations.ts";

const note = {
  id: "cnote1",
  title: "A.md",
  fileType: ".md",
  content: {},
  markdownContent: "old",
  notebook: null,
};

test("a late save cannot erase newer text or change a second draft", async () => {
  const requests = [];
  const a = new NoteDraft(
    note,
    (patch) => new Promise((resolve) => requests.push({ patch, resolve })),
    () => {},
  );
  const b = new NoteDraft(
    { ...note, id: "cnote2" },
    async (patch) => patch,
    () => {},
  );
  a.edit({ markdownContent: "first" }, false);
  const first = a.save();
  a.edit({ markdownContent: "next" }, false);
  const second = a.save();
  b.edit({ title: "independent.md" }, false);
  await b.save();
  assert.equal(requests.length, 1);
  requests[0].resolve({ ...note, markdownContent: "first" });
  await first;
  assert.equal(a.note.markdownContent, "next");
  assert.equal(a.dirty, true);
  assert.equal(b.status, "saved");
  assert.equal(b.note.title, "independent.md");
  assert.deepEqual(requests[1].patch, { markdownContent: "next" });
  requests[1].resolve({ ...note, markdownContent: "next" });
  await second;
  assert.equal(a.status, "saved");
});

test("failed writes retry merged fields, including edits made during the request", async () => {
  const calls = [];
  const a = new NoteDraft(
    note,
    async (patch) => {
      calls.push(patch);
      if (calls.length === 1) throw Error("disconnected");
      return { ...note, ...patch };
    },
    () => {},
  );
  a.edit({ title: "new.md", markdownContent: "first" }, false);
  const saving = a.save();
  a.edit({ markdownContent: "last" }, false);
  assert.equal(await saving, false);
  assert.equal(a.status, "failed");
  assert.equal(await a.save(), true);
  assert.deepEqual(calls[1], { title: "new.md", markdownContent: "last" });
  assert.equal(a.dirty, false);
});

test("cache projection, unfiling and title extensions", () => {
  const cached = summary(note);
  assert.ok(!("content" in cached || "markdownContent" in cached));
  assert.equal(updateNoteSchema.parse({ notebookId: null }).notebookId, null);
  assert.equal(titleForType("report.txt", ".md"), "report.txt.md");
  assert.equal(titleForType("report.md", ".md"), "report.md");
});
