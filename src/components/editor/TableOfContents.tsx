"use client";
import { useState } from "react";
import { Dialog } from "@/components/workspace/Controls";

type HeadingNode = { text: string; level: number; offset: number; line: number };
export function extractHeadings(markdown: string) {
  const result: HeadingNode[] = [];
  let offset = 0;
  let fence = "";
  markdown.split("\n").forEach((line, i) => {
    const start = offset;
    offset += line.length + 1;
    const marker = line.match(/^ {0,3}(\x60{3,}|~{3,})(.*)$/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1].startsWith(fence) && !marker[2].trim()) fence = "";
      return;
    }
    if (fence) return;
    const h = line.match(/^ {0,3}(#{1,6})\s+(.+)$/);
    if (h)
      result.push({
        offset: start,
        line: i + 1,
        level: h[1].length,
        text: h[2]
          .replace(/\s+#+\s*$/, "")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
          .replace(/[*\x60]|\[\[|\]\]/g, "")
          .trim(),
      });
  });
  return result;
}

export function TableOfContents({
  headings,
  onJump,
  onClose,
}: {
  headings: HeadingNode[];
  onJump: (heading: HeadingNode, index: number) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const entries = headings
    .map((h, index) => ({ h, index }))
    .filter(({ h }) => h.text.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <Dialog title="Outline" className="nx-outline" cancel={onClose}>
      {headings.length ? (
        <>
          <label>
            Find a heading
            <input
              type="text"
              autoFocus
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing && entries.length) {
                  // Closing the dialog returns focus to Outline before Enter's default action.
                  e.preventDefault();
                  onJump(entries[0].h, entries[0].index);
                }
              }}
            />
          </label>
          <p role="status">
            {entries.length} {entries.length === 1 ? "heading" : "headings"}
          </p>
          <nav aria-label="Document headings">
            {entries.map(({ h, index }) => (
              <button
                key={h.offset}
                style={{ paddingLeft: 8 + (h.level - 1) * 12 }}
                onClick={() => onJump(h, index)}
              >
                <b>H{h.level}</b>
                <span>{h.text}</span>
                <small>Line {h.line}</small>
              </button>
            ))}
          </nav>
        </>
      ) : (
        <p>Start a line with # and a space to add your first heading.</p>
      )}
    </Dialog>
  );
}
