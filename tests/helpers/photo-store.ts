import type { PhotoStore } from "~/server/photo-store";

/** In-memory PhotoStore. Set a `fail` flag to make that operation throw. */
export function memoryPhotoStore() {
  const files = new Map<string, Buffer>();
  /** Upload times for list(); anything not set here was uploaded just now. */
  const uploadedAt = new Map<string, Date>();
  const fail = { put: false, get: false, delete: false, list: false };
  const store: PhotoStore = {
    async put(key, jpeg) {
      if (fail.put) throw new Error(`put failed for ${key}`);
      files.set(key, jpeg);
    },
    async get(key) {
      if (fail.get) throw new Error(`get failed for ${key}`);
      const file = files.get(key);
      return file ? new Blob([new Uint8Array(file)]).stream() : null;
    },
    async delete(key) {
      if (fail.delete) throw new Error(`delete failed for ${key}`);
      files.delete(key);
    },
    // Two per page, so callers have to follow the cursor.
    async list(cursor) {
      if (fail.list) throw new Error("list failed");
      const start = Number(cursor ?? 0);
      const keys = [...files.keys()];
      return {
        files: keys.slice(start, start + 2).map((key) => ({
          key,
          uploadedAt: uploadedAt.get(key) ?? new Date(),
        })),
        cursor: start + 2 < keys.length ? String(start + 2) : undefined,
      };
    },
  };
  return { ...store, files, uploadedAt, fail };
}

/** For tests where storage must not be used at all. */
export const untouchablePhotoStore: PhotoStore = {
  put: () => Promise.reject(new Error("storage was touched")),
  get: () => Promise.reject(new Error("storage was touched")),
  delete: () => Promise.reject(new Error("storage was touched")),
  list: () => Promise.reject(new Error("storage was touched")),
};
