import { readableText } from "@/lib/legacyNote";
import { detectFileTypeFromTitle, normalizeFileType } from "@/lib/fileType";

const INVALID_FILE_CHARS = /[<>:"/\\|?*\x00-\x1F]/g;

type DownloadableNote = {
  title: string;
  fileType?: string | null;
  content: unknown;
  markdownContent?: string | null;
};

export function sanitizeFileSegment(value: string, fallback: string): string {
  const sanitized = value
    .replace(INVALID_FILE_CHARS, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[. ]+|[. ]+$/g, "");

  return sanitized || fallback;
}

export function buildNoteDownloadName(note: DownloadableNote): string {
  const normalizedType = detectFileTypeFromTitle(note.title) ?? normalizeFileType(note.fileType);
  const baseTitle = note.title.trim().replace(/\.[a-z0-9][a-z0-9+\-]*$/i, "") || "Untitled";

  return `${sanitizeFileSegment(baseTitle, "Untitled")}${normalizedType}`;
}

export function buildNotebookZipName(notebookName: string): string {
  const date = new Date().toISOString().slice(0, 10);
  const safeNotebookName = sanitizeFileSegment(notebookName, "Notebook");

  return `${safeNotebookName}-${date}.zip`;
}

export function buildNoteDownloadBody(note: DownloadableNote): string {
  return readableText(note);
}

// HTTP headers need an ASCII fallback even when the note title is Unicode.
export function attachmentHeader(filename: string) {
  const safe = filename.replace(INVALID_FILE_CHARS, "_");
  const ascii = safe.replace(/[^ -~]/g, "_");
  const encoded = encodeURIComponent(safe).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16));
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
