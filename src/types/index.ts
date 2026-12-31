import type { Note, Notebook } from "@prisma/client";

export type NoteListItem = Pick<
  Note,
  "id" | "title" | "fileType" | "pinned" | "createdAt" | "updatedAt" | "notebookId"
> & {
  notebook: Pick<Notebook, "id" | "name"> | null;
  pending?: boolean;
};

export type NoteWithNotebook = Note & {
  fileType?: string;
  markdownContent?: string | null;
  notebook: Notebook | null;
};

export type NotebookWithNotes = Notebook & {
  notes: Note[];
};

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export type AuthPayload = {
  auth: boolean;
  iat: number;
  exp: number;
};

export type CreateNoteInput = {
  title: string;
  content: object;
  fileType?: string;
  markdownContent?: string;
  notebookId?: string;
};

export type UpdateNoteInput = Partial<Omit<CreateNoteInput, "notebookId">> & {
  notebookId?: string | null;
  pinned?: boolean;
};
