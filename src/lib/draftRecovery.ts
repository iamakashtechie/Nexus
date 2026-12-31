import type { NoteWithNotebook } from "@/types";

export type Recovery = {
  key: string;
  revision: number;
  savedAt: number;
  noteId: string;
  notebookId: string | null;
  title: string;
  markdown: string;
};

const storeName = "drafts";
const retention = 7 * 24 * 60 * 60 * 1000;
let connection: Promise<IDBDatabase> | undefined;

function open() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("nexus-single-user-recovery", 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "key" });
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Draft storage blocked"));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
    });
    connection.catch(() => {
      connection = undefined;
    });
  }
  return connection;
}

// The browser orders read/write transactions for this store. Wait for commit,
// since a successful put can still be followed by a quota failure.
async function transaction(run: (store: IDBObjectStore) => void) {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    run(tx.objectStore(storeName));
  });
}

export function stash(record: Recovery) {
  return transaction((store) => store.put(record));
}

export async function removeRecovery(record: Recovery) {
  let removed = false;
  await transaction((store) => {
    const read = store.get(record.key);
    read.onsuccess = () => {
      if (read.result?.revision !== record.revision) return;
      store.delete(record.key);
      removed = true;
    };
  });
  return removed;
}

export async function readRecoveries() {
  const records: Recovery[] = [];
  await transaction((store) => {
    const cursor = store.openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      const record: Recovery = row.value;
      if (Date.now() - record.savedAt > retention) row.delete();
      else records.push(record);
      row.continue();
    };
  });
  return records.sort((a, b) => b.savedAt - a.savedAt);
}

export function clearRecoveries() {
  return transaction((store) => store.clear());
}

// Separate page instances never overwrite each other's unsaved text.
export class DraftBackup {
  private key?: string;
  private revision = 0;
  private current?: Recovery;

  capture(note: NoteWithNotebook): Recovery {
    this.key ??= crypto.randomUUID();
    this.current = {
      key: this.key,
      revision: ++this.revision,
      savedAt: Date.now(),
      noteId: note.id,
      notebookId: note.notebookId,
      title: note.title,
      markdown: note.markdownContent ?? "",
    };
    return this.current;
  }

  confirmed() {
    const record = this.current;
    this.current = undefined;
    return record;
  }
}

export function recoveredTitle(title: string) {
  const base = title.trim().replace(/\.md$/i, "") || "Untitled";
  return base.slice(0, 235) + " (recovered).md";
}
