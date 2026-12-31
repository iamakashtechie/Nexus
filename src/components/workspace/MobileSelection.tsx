import { useEffect, useState } from "react";
import {
  Bookmark,
  BookmarkMinus,
  Download,
  EllipsisVertical,
  FolderInput,
  Pin,
  PinOff,
  Share2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import type { NotebookWithCount } from "@/hooks/useNotebooks";
import type { NoteListItem } from "@/types";
import { saveBlob } from "@/hooks/useDownload";
import { Dialog, FileArt, label } from "./Controls";

type Props = { w: WorkspaceController };

export function MobileHeading({ w, count, visible }: Props & { count: number; visible: string[] }) {
  const all = !!count && count === visible.length;
  useEffect(() => {
    function selectAll(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "a" &&
        !w.busy &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        w.setPicked(visible);
      }
    }
    window.addEventListener("keydown", selectAll);
    return () => window.removeEventListener("keydown", selectAll);
  }, [w, visible]);
  return (
    <header className="nx-choice">
      <button onClick={() => w.setPicked(null)}>Cancel</button>
      <h1 aria-live="polite" aria-atomic="true">
        {count} selected
      </h1>
      <button disabled={!visible.length} onClick={() => w.setPicked(all ? [] : visible)}>
        {all ? "Clear all" : "Select all"}
      </button>
      <p>
        {label(w, w.place)}
        {w.here.query && " · " + w.here.query}
      </p>
    </header>
  );
}

function quantity(count: number, noun: string) {
  return count + " " + noun + (count === 1 ? "" : "s");
}

export function MobileBar({
  w,
  notes,
  folders,
}: Props & { notes: NoteListItem[]; folders: NotebookWithCount[] }) {
  const [sheet, show] = useState<"more" | "move" | "delete" | null>(null);
  const [fallback, setFallback] = useState<File | null>(null);
  const close = () => {
    show(null);
    setFallback(null);
  };
  const count = notes.length + folders.length;
  const pin = notes.some((n) => !n.pinned);
  const shortcut = folders.some((f) => !w.prefs.shortcuts.includes(f.id));
  const folderIds = new Set(folders.map((f) => f.id));
  const noteIds = notes.map((n) => n.id);
  const included = w.notes.notes.filter((n) => !n.pending && n.notebookId && folderIds.has(n.notebookId));
  const exportIds = [...new Set([...noteIds, ...included.map((n) => n.id)])];
  const mixed = !!folders.length && !!notes.length;
  const summary = [
    folders.length && quantity(folders.length, "folder"),
    notes.length && quantity(notes.length, "note"),
  ]
    .filter(Boolean)
    .join(" and ");
  const canShare = typeof navigator.share === "function" && typeof navigator.canShare === "function";

  function shortcuts() {
    w.setPrefs((old) => ({
      ...old,
      shortcuts: shortcut
        ? [...new Set([...old.shortcuts, ...folderIds])]
        : old.shortcuts.filter((id) => !folderIds.has(id)),
    }));
    w.setPicked(null);
    toast.success(shortcut ? "Added to Quick access" : "Removed from Quick access");
  }

  function run(action: "delete" | "pin" | "move", destination: string | null = null) {
    close();
    void w.guard(action === "delete" ? exportIds : noteIds, async () => {
      const failed: string[] = [];
      for (const n of notes) {
        let ok = true;
        if (action === "delete") {
          ok = await w.notes.deleteNote(n.id);
          if (ok) w.remove(n.id);
        } else if (action === "pin" && n.pinned !== pin) ok = await w.notes.togglePin(n);
        else if (action === "move" && n.notebookId !== destination)
          ok = await w.notes.moveNoteToFolder(n.id, destination);
        if (!ok) failed.push(n.id);
      }
      if (action === "delete")
        for (const f of folders) {
          if (await w.folders.deleteNotebook(f.id)) {
            w.notes.folderChanged(f.id);
            w.remove(f.id);
          } else failed.push(f.id);
        }
      w.setPicked(failed.length ? failed : null);
      if (failed.length)
        toast.error(
          "Could not update " + quantity(failed.length, "item") + ". Try the remaining selection again.",
        );
      else
        toast.success(
          action === "delete"
            ? "Deleted " + summary
            : action === "pin"
              ? (pin ? "Pinned " : "Unpinned ") + quantity(notes.length, "note")
              : "Moved " + quantity(notes.length, "note"),
        );
    });
  }

  function archive(share: boolean) {
    close();
    void w.guard(exportIds, async () => {
      try {
        const res = await fetch("/api/notes/download", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + (localStorage.getItem("nexus_token") ?? ""),
          },
          body: JSON.stringify(exportIds),
        });
        if (res.status === 401) window.dispatchEvent(new Event("nexus:unauthorized"));
        if (!res.ok || !res.headers.get("content-type")?.includes("application/zip")) throw Error();
        const file = new File([await res.blob()], "nexus-selection.zip", { type: "application/zip" });
        if (!share) return saveBlob(file, file.name);
        try {
          if (navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
          else setFallback(file);
        } catch (error) {
          if (!(error instanceof DOMException && error.name === "AbortError")) setFallback(file);
        }
      } catch {
        toast.error("Could not export the selected notes. Check your connection and try again.");
      }
    });
  }

  return (
    <>
      <div role="group" aria-label="Selection actions" className="nx-bulk">
        <button disabled={!exportIds.length} onClick={() => archive(canShare)}>
          {canShare ? <Share2 /> : <Download />}
          {canShare ? "Share" : "Download"}
        </button>
        {!mixed &&
          (folders.length ? (
            <button onClick={shortcuts} title={shortcut ? "Add to Quick access" : "Remove from Quick access"}>
              {shortcut ? <Bookmark /> : <BookmarkMinus />}
              {shortcut ? "Shortcut" : "Unlink"}
            </button>
          ) : (
            <button disabled={!count} onClick={() => run("pin")}>
              {pin || !count ? <Pin /> : <PinOff />}
              {pin || !count ? "Pin" : "Unpin"}
            </button>
          ))}
        {!folders.length && (
          <button disabled={!notes.length} onClick={() => show("move")}>
            <FolderInput />
            Move
          </button>
        )}
        <button disabled={!count} onClick={() => show("delete")}>
          <Trash2 />
          Delete
        </button>
        <button disabled={!count} onClick={() => show("more")}>
          <EllipsisVertical />
          More
        </button>
      </div>
      {sheet === "move" && (
        <Dialog title={"Move " + quantity(notes.length, "note")} cancel={close}>
          {[null, ...w.folders.notebooks.filter((f) => !f.pending)].map((f) => (
            <button
              key={f?.id ?? "root"}
              disabled={notes.every((n) => n.notebookId === (f?.id ?? null))}
              onClick={() => run("move", f?.id ?? null)}
            >
              <FileArt folder />
              {f?.name ?? "Unfiled"}
            </button>
          ))}
        </Dialog>
      )}
      {sheet === "delete" && (
        <Dialog title={"Delete " + summary + "?"} cancel={close}>
          <p>
            This permanently deletes the selected items.{" "}
            {folders.length > 0 && "Other notes in these folders will move to Unfiled."}
          </p>
          <button className="nx-danger" onClick={() => run("delete")}>
            <Trash2 />
            Delete
          </button>
          <button onClick={close}>Cancel</button>
        </Dialog>
      )}
      {sheet === "more" && (
        <Dialog title={summary} cancel={close}>
          <p>
            {quantity(exportIds.length, "note")} available for export
            {folders.length > 0 && ", including notes inside selected folders"}.{" "}
            {mixed && "Select only notes to move or pin them."}
          </p>
          {canShare && (
            <button disabled={!exportIds.length} onClick={() => archive(false)}>
              <Download />
              Download ZIP
            </button>
          )}
          {mixed && (
            <>
              <button
                onClick={() => {
                  w.setPicked(noteIds);
                  close();
                }}
              >
                <FileArt />
                Keep only notes selected
              </button>
              <button
                onClick={() => {
                  w.setPicked([...folderIds]);
                  close();
                }}
              >
                <FileArt folder />
                Keep only folders selected
              </button>
            </>
          )}
          <button
            onClick={() => {
              w.setPicked([]);
              close();
            }}
          >
            Clear selection
          </button>
        </Dialog>
      )}
      {fallback && (
        <Dialog title="Share unavailable" cancel={close}>
          <p>Download the ZIP and share it from your files app.</p>
          <button
            onClick={() => {
              saveBlob(fallback, fallback.name);
              close();
            }}
          >
            <Download />
            Download ZIP
          </button>
        </Dialog>
      )}
    </>
  );
}
