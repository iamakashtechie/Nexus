import test from "node:test";
import assert from "node:assert/strict";
import { legacyPreview, readableText } from "../src/lib/legacyNote.ts";

const text = (text) => ({ type: "text", text });
const paragraph = (...content) => ({ type: "paragraph", content });
const content = {
  type: "doc",
  content: [
    { type: "heading", content: [text("Field journal")] },
    paragraph(text("One"), { type: "hardBreak" }, text("Two")),
    { type: "bulletList", content: [{ type: "listItem", content: [paragraph(text("Sample"))] }] },
    { type: "codeBlock", content: [text("<script>literal</script>")] },
  ],
};

test("legacy JSON remains readable without mutating the source", () => {
  for (const markdownContent of [null, "", undefined]) {
    const note = { content, markdownContent };
    const original = structuredClone(note);
    const expected = "Field journal\nOne\nTwo\n• Sample\n<script>literal</script>";
    assert.equal(legacyPreview(note), expected);
    assert.equal(readableText(note), expected);
    assert.deepEqual(note, original);
  }
});

test("authored Markdown takes precedence over old rich text", () => {
  const note = { content, markdownContent: "  # Current\n\n[[Sample]]\n" };
  assert.equal(legacyPreview(note), null);
  assert.equal(readableText(note), note.markdownContent);
});

test("an empty editor placeholder is not a legacy note", () => {
  for (const markdownContent of ["", "  \n", null]) {
    const note = { content: { type: "doc", content: [paragraph()] }, markdownContent };
    assert.equal(legacyPreview(note), null);
    assert.equal(readableText(note), markdownContent ?? "");
  }
});

test("embedded images in old documents render as plain descriptions", () => {
  const note = { content: { type: "image", attrs: { alt: "Map", src: "https://invalid.example/" } } };
  assert.equal(legacyPreview(note), "[Image: Map]");
});
