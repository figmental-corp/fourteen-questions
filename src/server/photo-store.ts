import "server-only";
import { BlobNotFoundError, del, get, put } from "@vercel/blob";

/** Where photo files live. Keys are private: never log them or put them in errors. */
export interface PhotoStore {
  put(key: string, jpeg: Buffer): Promise<void>;
  /** Null when there is no such file. */
  get(key: string): Promise<ReadableStream | null>;
  /** Deleting a missing file succeeds. */
  delete(key: string): Promise<void>;
}

/** The Blob SDK otherwise retries an outage for many minutes. */
const limit = () => AbortSignal.timeout(20_000);

/**
 * Private Vercel Blob. Credentials are looked up by the SDK on each call, so
 * creating this is safe without a Blob store; only using it fails.
 */
export function photoStore(): PhotoStore {
  return {
    async put(key, jpeg) {
      await put(key, jpeg, {
        access: "private",
        contentType: "image/jpeg",
        addRandomSuffix: false,
        abortSignal: limit(),
      });
    },
    async get(key) {
      const found = await get(key, {
        access: "private",
        // A deleted photo must not be served from the CDN's copy.
        useCache: false,
        abortSignal: limit(),
      });
      if (!found?.stream) return null;
      // Read it all now (it's a small JPEG): the time limit also covers the
      // body, and would otherwise cut off someone on a slow connection.
      return (await new Response(found.stream).blob()).stream();
    },
    async delete(key) {
      try {
        await del(key, { abortSignal: limit() });
      } catch (e) {
        if (!(e instanceof BlobNotFoundError)) throw e;
      }
    },
  };
}
