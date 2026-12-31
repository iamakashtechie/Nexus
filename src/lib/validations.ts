import { z } from "zod";

export const loginSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

export const createNoteSchema = z.object({
  title: z.string().max(255),
  content: z.record(z.string(), z.unknown()),
  fileType: z.string().regex(/^\.[a-z0-9][a-z0-9+\-]*$/i).optional(),
  markdownContent: z.string().optional(),
  notebookId: z.string().cuid().optional(),
});

export const updateNoteSchema = createNoteSchema.partial().extend({
  notebookId: z.string().cuid().nullable().optional(),
  pinned: z.boolean().optional(),
});

export const createNotebookSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
});

export const noteIdSchema = z.object({
  id: z.string().cuid("Invalid note ID"),
});
