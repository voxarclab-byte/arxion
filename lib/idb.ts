import type { Paper } from "./types";

const DB_NAME = "arxion";
const STORE = "papers";

export type SavedPaper = Paper & { savedAt: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function savePaper(paper: Paper): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put({ ...paper, savedAt: new Date().toISOString() });
  await txDone(tx);
  db.close();
}

export async function removePaper(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await txDone(tx);
  db.close();
}

export async function listPapers(): Promise<SavedPaper[]> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readonly");
  const request = tx.objectStore(STORE).getAll();
  const rows = await new Promise<SavedPaper[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as SavedPaper[]);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return rows.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
}

export async function paperIsSaved(id: string): Promise<boolean> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readonly");
  const request = tx.objectStore(STORE).get(id);
  const row = await new Promise<SavedPaper | undefined>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as SavedPaper | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return Boolean(row);
}

export async function clearPapers(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).clear();
  await txDone(tx);
  db.close();
}
