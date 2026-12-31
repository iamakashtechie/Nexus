import test from "node:test";
import assert from "node:assert/strict";
import { DraftBackup, recoveredTitle } from "../src/lib/draftRecovery.ts";
import { formatMarkdown } from "../src/lib/markdownFormat.ts";

function apply(text, start, end, tool) {
  const edit = formatMarkdown(text, start, end, tool);
  return [text.slice(0, edit.from) + edit.insert + text.slice(edit.to), edit.start, edit.end];
}

test("inline formatting preserves the selected phrase and toggles off", () => {
  const bold = apply("hello there", 6, 11, "bold");
  assert.deepEqual(bold, ["hello **there**", 8, 13]);
  assert.deepEqual(apply(...bold, "bold"), ["hello there", 6, 11]);
  assert.deepEqual(apply("a b", 2, 2, "italic"), ["a _text_b", 3, 7]);
});

test("checklist prefixes only the selected lines, including a trailing line break", () => {
  const checked = apply("first\nsecond\nthird", 0, 13, "task");
  assert.equal(checked[0], "- [ ] first\n- [ ] second\nthird");
  assert.equal(apply(...checked, "task")[0], "first\nsecond\nthird");
});

test("different browser pages and successive edits have distinct backup identities", () => {
  const first = new DraftBackup();
  const second = new DraftBackup();
  const note = { id: "a", title: "Name.md", notebookId: null, markdownContent: "Original" };
  const a = first.capture(note);
  const b = first.capture({ ...note, markdownContent: "Revised" });
  assert.equal(a.key, b.key);
  assert.notEqual(a.revision, b.revision);
  assert.notEqual(b.key, second.capture(note).key);
  assert.equal(first.confirmed().markdown, "Revised");
  assert.equal(first.confirmed(), undefined);
  assert.equal(recoveredTitle(note.title), "Name (recovered).md");
  assert.ok(recoveredTitle("x".repeat(255)).length <= 255);
});
