import test from "node:test";
import assert from "node:assert/strict";
import { formatMarkdown } from "../src/lib/markdownFormat.ts";
test("numbering and heading replacements preserve text", () => {
  assert.equal(formatMarkdown("one\ntwo", 0, 7, "numbered").insert, "1. one\n2. two");
  assert.equal(formatMarkdown("## title", 0, 8, "h3").insert, "### title");
  assert.equal(formatMarkdown("## title", 0, 8, "paragraph").insert, "title");
});
test("structured insertion retains selected text and selects editable placeholders", () => {
  const code = "a\n```\nb";
  const edit = formatMarkdown(code, 0, code.length, "fence");
  assert.equal(edit.insert.slice(edit.start, edit.end), code);
  assert.ok(edit.insert.startsWith("````\n"));
  const image = formatMarkdown("alt", 0, 3, "image");
  assert.equal(image.insert.slice(image.start, image.end), "https://");
});
