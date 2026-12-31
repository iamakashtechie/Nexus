const inline = { bold: "**", italic: "_", strike: "~~", code: "`" };
const blocks = {
  h1: "# ",
  h3: "### ",
  h4: "#### ",
  h5: "##### ",
  h6: "###### ",
  heading: "## ",
  bullet: "- ",
  task: "- [ ] ",
  quote: "> ",
};
export type Format =
  | keyof typeof inline
  | keyof typeof blocks
  | "numbered"
  | "fence"
  | "table"
  | "image"
  | "rule"
  | "mermaid"
  | "indent"
  | "outdent"
  | "paragraph";

// Return both the replacement range and the resulting selection so toolbar
// clicks, touch and keyboard shortcuts behave identically.
export function formatMarkdown(text: string, start: number, end: number, format: Format) {
  const selected = text.slice(start, end);
  if (format in inline) {
    const mark = inline[format as keyof typeof inline];
    const before = start - mark.length;
    if (before >= 0 && text.slice(before, start) === mark && text.startsWith(mark, end)) {
      return { from: before, to: end + mark.length, insert: selected, start: before, end: end - mark.length };
    }
    const body = selected || (format === "code" ? "code" : "text");
    const offset = start + mark.length;
    return { from: start, to: end, insert: mark + body + mark, start: offset, end: offset + body.length };
  }

  if (format === "image") {
    const alt = selected || "Description";
    const insert = "![" + alt + "](https://)";
    return { from: start, to: end, insert, start: start + alt.length + 4, end: start + insert.length - 1 };
  }
  if (format === "table" || format === "rule" || format === "fence" || format === "mermaid") {
    const fence = "\x60".repeat(
      Math.max(3, ...Array.from(selected.matchAll(/\x60+/g), (m) => m[0].length + 1)),
    );
    const prefix = start && !text.slice(0, start).endsWith("\n\n") ? "\n\n" : "";
    const body =
      format === "table"
        ? "| Column 1 | Column 2 |\n| --- | --- |\n| Value | Value |"
        : format === "rule"
          ? "---"
          : fence +
            (format === "mermaid" ? "mermaid" : "") +
            "\n" +
            (selected || (format === "mermaid" ? "flowchart LR\n  A --> B" : "code")) +
            "\n" +
            fence;
    const keep = (format === "table" || format === "rule") && selected ? selected + "\n\n" : "";
    const insert = prefix + keep + body + "\n\n";
    const first = start + prefix.length + keep.length;
    const cursor = first + (format === "rule" ? 5 : format === "table" ? 2 : body.indexOf("\n") + 1);
    return {
      from: start,
      to: end,
      insert,
      start: cursor,
      end:
        format === "rule" ? cursor : format === "table" ? cursor + 8 : first + body.length - fence.length - 1,
    };
  }
  const from = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  const to = selected.endsWith("\n") ? end - 1 : end;
  const lines = text.slice(from, to).split("\n");

  const mark = blocks[format as keyof typeof blocks] ?? "";
  const remove = lines.every((line) =>
    format === "numbered" ? /^\d+\. /.test(line) : line.startsWith(mark),
  );
  const insert = lines
    .map((line, i) => {
      if (format === "indent") return "    " + line;
      if (format === "outdent") return line.replace(/^(?:\t| {1,4})/, "");
      if (format === "numbered") return (remove ? "" : i + 1 + ". ") + line.replace(/^\d+\. /, "");
      if (format === "paragraph" || mark.startsWith("#"))
        return (remove ? "" : mark) + line.replace(/^#{1,6} /, "");
      return remove ? line.slice(mark.length) : mark + line;
    })
    .join("\n");
  const offset = from + insert.length;
  return { from, to, insert, start: selected ? from : offset, end: offset };
}
