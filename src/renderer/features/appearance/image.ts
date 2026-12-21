import type { ImageEffect } from "./store";

type Background = { source: Blob; rendered: Blob; effect: ImageEffect };

// IndexedDB lives under Hanoki's Electron userData directory. Replace both blobs atomically.
export function background(record?: Background | null) {
  return new Promise<Background | undefined>((resolve, reject) => {
    const open = indexedDB.open("hanoki-canvas", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("images");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("images", record === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("images");
      const read = record === undefined ? store.get("canvas") : undefined;
      if (record === null) store.delete("canvas");
      else if (record) store.put(record, "canvas");
      tx.oncomplete = () => resolve(read?.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export async function makeBackground(file: File | undefined, effect: ImageEffect) {
  const source = file ?? (await background())?.source;
  if (!source) throw new Error("Missing image");
  const worker = new Worker(new URL("./image.worker.ts", import.meta.url), { type: "module" });
  try {
    return await new Promise<Background>((resolve, reject) => {
      worker.onmessage = ({ data }) => (data ? resolve(data) : reject(new Error("Invalid image")));
      worker.onerror = reject;
      worker.postMessage({ source, effect });
    });
  } finally {
    worker.terminate();
  }
}
