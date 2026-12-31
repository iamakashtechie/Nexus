// TipTap documents remain untouched in PostgreSQL. Never interpret legacy
// text as Markdown/HTML: a literal image URL must not trigger a request.
function plainText(value: unknown): string {
  if (Array.isArray(value)) return value.map(plainText).join("\n");
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return String(value);
  if (!value || typeof value !== "object") return "";
  const node = value as { type?: string; text?: unknown; attrs?: { alt?: unknown }; content?: unknown[] };
  if (typeof node.text === "string") return node.text;
  if (node.type === "hardBreak") return "\n";
  if (node.type === "horizontalRule") return "\n———\n";
  if (node.type === "image")
    return typeof node.attrs?.alt === "string" && node.attrs.alt
      ? "[Image: " + node.attrs.alt + "]"
      : "[Image]";
  const body = Array.isArray(node.content) ? node.content.map(plainText).join("") : "";
  switch (node.type) {
    case "listItem":
    case "taskItem":
      return "• " + body.trimEnd() + "\n";
    case "paragraph":
    case "heading":
    case "codeBlock":
    case "blockquote":
    case "tableRow":
      return body + "\n";
    default:
      return body;
  }
}

type StoredBody = { markdownContent?: string | null; content: unknown };

export function legacyPreview(note: StoredBody): string | null {
  if (note.markdownContent?.trim()) return null;
  const text = plainText(note.content).replace(/\n+$/, "");
  return text.trim() ? text : null;
}

export function readableText(note: StoredBody): string {
  return legacyPreview(note) ?? note.markdownContent ?? "";
}
