import type { NoteListItem, NoteWithNotebook } from "@/types";

export type Edit = Partial<Pick<NoteWithNotebook, "title" | "markdownContent">>;
export type SaveState = "saved" | "saving" | "unsaved" | "failed";

export function summary(note: NoteListItem): NoteListItem {
  const { id, title, pinned, fileType, notebookId, notebook, createdAt, updatedAt } = note;
  return {
    id,
    title,
    pinned,
    fileType,
    notebookId,
    createdAt,
    updatedAt,
    notebook: notebook && { id: notebook.id, name: notebook.name },
  };
}

/** One queue per note, shared by every tab viewing it. Only acknowledge the sent revision. */
export class NoteDraft {
  note: NoteWithNotebook;
  private pending: Edit = {};
  private revision = 0;
  private confirmed = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private flight?: Promise<boolean>;
  private failed = false;
  private write: (patch: Edit) => Promise<NoteWithNotebook>;
  private notify: () => void;

  constructor(note: NoteWithNotebook, write: (patch: Edit) => Promise<NoteWithNotebook>, notify: () => void) {
    this.note = note;
    this.write = write;
    this.notify = notify;
  }

  get dirty() {
    return this.confirmed !== this.revision;
  }

  get status(): SaveState {
    if (this.flight) return "saving";
    if (this.failed) return "failed";
    return this.dirty ? "unsaved" : "saved";
  }

  edit(patch: Edit, automatic: boolean) {
    this.note = { ...this.note, ...patch };
    this.pending = { ...this.pending, ...patch };
    this.revision++;
    this.schedule(automatic);
    this.notify();
  }

  schedule(automatic: boolean) {
    clearTimeout(this.timer);
    if (automatic && this.dirty && !this.failed) {
      this.timer = setTimeout(() => void this.save(), 900);
    }
  }

  async save(): Promise<boolean> {
    clearTimeout(this.timer);
    if (this.flight) {
      if (!(await this.flight)) return false;
      return this.save();
    }
    if (!this.dirty) return true;
    const sent = this.pending;
    const revision = this.revision;
    this.pending = {};
    this.flight = Promise.resolve()
      .then(() => this.write(sent))
      .then(
        (result) => {
          this.confirmed = revision;
          this.failed = false;
          // Pin and folder operations have their own lifecycle. A delayed response
          // must never revert them, or replace text typed after the request.
          this.note = {
            ...this.note,
            ...(sent.title !== undefined && this.pending.title === undefined ? { title: result.title } : {}),
            updatedAt: result.updatedAt,
          };
          return true;
        },
        () => {
          this.pending = { ...sent, ...this.pending };
          this.failed = true;
          clearTimeout(this.timer);
          return false;
        },
      )
      .finally(() => {
        this.flight = undefined;
        this.notify();
      });
    this.notify();
    return this.flight;
  }
}
