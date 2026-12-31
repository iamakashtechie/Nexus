import { useState } from "react";
import {
  Archive,
  Bookmark,
  Download,
  FilePlus,
  FolderInput,
  FolderPlus,
  ListChecks,
  Pencil,
  Pin,
  Printer,
  Settings,
  Trash2,
  SquareArrowOutUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { useDownload } from "@/hooks/useDownload";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import type { NotebookWithCount } from "@/hooks/useNotebooks";
import type { NoteListItem } from "@/types";
import { displayName } from "@/lib/workspace";
import { Dialog } from "./Controls";

export type Item = NotebookWithCount | NoteListItem;
export type Menu = "new" | "folder" | Item;
type Props = {
  w: WorkspaceController;
  menu: Menu;
  show: (menu: Menu | null) => void;
  create: () => void;
};

export function Actions({ w, menu, show, create }: Props) {
  const [step, setStep] = useState<"main" | "rename" | "delete" | "move">("main");
  const [name, setName] = useState(typeof menu === "object" && "name" in menu ? menu.name : "");
  const { notes, folders, prefs } = w;
  const { downloadFile } = useDownload();
  const cancel = () => show(null);
  const dirty = Object.keys(notes.snapshots).filter((id) => notes.status(id) !== "saved");
  const download = (path: string, filename: string) => {
    cancel();
    void w.guard(dirty, async () => {
      try {
        await downloadFile(path, filename, "Download started");
      } catch {
        toast.error("Could not download file");
      }
    });
  };
  if (menu === "new")
    return (
      <Dialog title="New" cancel={cancel}>
        <button
          onClick={() => {
            cancel();
            create();
          }}
        >
          <FilePlus />
          New note
        </button>
        <button onClick={() => show("folder")}>
          <FolderPlus />
          New folder
        </button>
      </Dialog>
    );

  const folder = typeof menu === "object" && "name" in menu ? menu : undefined;
  if (menu === "folder" || step === "rename")
    return (
      <Dialog title={folder ? "Rename folder" : "New folder"} cancel={cancel}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            void w.guard([], async () => {
              const saved = await folders.saveFolder(name.trim(), folder);
              if (!saved) return;
              if (folder) notes.folderChanged(folder.id, saved.name);
              cancel();
            });
          }}
        >
          <label>
            Folder name
            <input
              type="text"
              autoFocus
              required
              maxLength={100}
              pattern=".*\S.*"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button className="nx-primary" disabled={w.busy}>
            {folder ? "Rename" : "Create folder"}
          </button>
        </form>
      </Dialog>
    );

  const note = "title" in menu ? menu : undefined;
  const title = note ? displayName(note.title) : folder!.name;
  const id = menu.id;
  const marked = prefs.shortcuts.includes(id);
  if (step === "delete")
    return (
      <Dialog title={note ? "Delete note?" : "Delete folder?"} cancel={cancel}>
        <p>
          “{title}” will be permanently deleted. {folder && "Its notes will move to Unfiled."}
        </p>
        <button
          className="nx-danger"
          disabled={w.busy}
          onClick={() => {
            cancel();
            void w.guard(note ? [id] : [], async () => {
              const deleted = note ? await notes.deleteNote(id) : await folders.deleteNotebook(id);
              if (!deleted) return;
              if (folder) notes.folderChanged(id);
              w.remove(id);
            });
          }}
        >
          <Trash2 />
          Delete
        </button>
        <button onClick={cancel}>Cancel</button>
      </Dialog>
    );

  if (step === "move" && note)
    return (
      <Dialog title="Move to folder" cancel={cancel}>
        {[null, ...folders.notebooks.filter((f) => !f.pending)].map((f) => (
          <button
            key={f?.id ?? "root"}
            disabled={note.notebookId === (f?.id ?? null)}
            onClick={() => {
              cancel();
              void notes.moveNoteToFolder(id, f?.id ?? null);
            }}
          >
            {f?.name ?? "Unfiled"}
          </button>
        ))}
      </Dialog>
    );

  return (
    <Dialog title={title} cancel={cancel}>
      {w.mobile && !w.noteId && (
        <button
          onClick={() => {
            cancel();
            w.setPicked([id]);
          }}
        >
          <ListChecks /> Select
        </button>
      )}
      {!w.mobile && (
        <button
          onClick={() => {
            cancel();
            w.open({ kind: note ? "note" : "folder", id }, true);
          }}
        >
          <SquareArrowOutUpRight />
          Open in new tab
        </button>
      )}
      {folder && (
        <>
          <button
            onClick={() => {
              w.setPrefs({
                ...prefs,
                shortcuts: marked ? prefs.shortcuts.filter((f) => f !== id) : [...prefs.shortcuts, id],
              });
              cancel();
            }}
          >
            <Bookmark />
            {marked ? "Remove from Quick access" : "Add to Quick access"}
          </button>
          <button onClick={() => setStep("rename")}>
            <Pencil />
            Rename folder
          </button>
          <button onClick={() => download("/api/notebooks/" + id + "/download", title + ".zip")}>
            <Archive />
            Download folder
          </button>
        </>
      )}
      {note && (
        <>
          <button
            onClick={() => {
              cancel();
              void notes.togglePin(note);
            }}
          >
            <Pin />
            {note.pinned ? "Unpin note" : "Pin note"}
          </button>
          <button onClick={() => setStep("move")}>
            <FolderInput />
            Move to folder
          </button>
          <button onClick={() => download("/api/notes/" + id + "/download", note.title)}>
            <Download />
            Download note
          </button>
          {w.noteId === id && (
            <button
              onClick={() => {
                cancel();
                requestAnimationFrame(() => window.print());
              }}
            >
              <Printer />
              Print or save PDF
            </button>
          )}
        </>
      )}
      <button className="nx-danger" onClick={() => setStep("delete")}>
        <Trash2 />
        {note ? "Delete note" : "Delete folder"}
      </button>
      {w.noteId === id && (
        <button
          onClick={() => {
            cancel();
            w.openSettings();
          }}
        >
          <Settings />
          Settings
        </button>
      )}
    </Dialog>
  );
}
