import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { ActionFailure } from "~/server/actions/action";
import type { Db } from "~/server/db";
import { profiles } from "~/server/db/schema";
import type { PhotoStore } from "~/server/photo-store";

export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
const MAX_SIDE = 1200;
const DECODE_SECONDS = 10;

/** What sharp finds in the bytes. It reports AVIF and HEIC as "heif". */
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "heif", "avif"]);

const unreadable = () =>
  new ActionFailure(
    "invalid_input",
    "We couldn't read that photo. Try a JPEG, PNG or WebP.",
  );

/**
 * Re-encode an upload as an upright sRGB JPEG. sharp writes no metadata unless
 * asked, so location and camera details in the original are gone.
 */
export async function preparePhoto(input: Uint8Array): Promise<Buffer> {
  if (input.byteLength === 0 || input.byteLength > MAX_PHOTO_BYTES) {
    throw unreadable();
  }
  try {
    const image = sharp(input, {
      limitInputPixels: MAX_PIXELS,
      // Phones often write JPEGs with harmless warnings; real errors still fail.
      failOn: "error",
    });
    const { format } = await image.metadata();
    if (!ALLOWED_FORMATS.has(format)) throw unreadable();
    return await image
      .autoOrient()
      .resize({
        width: MAX_SIDE,
        height: MAX_SIDE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .flatten({ background: "white" })
      .toColourspace("srgb")
      .jpeg({ quality: 82 })
      .timeout({ seconds: DECODE_SECONDS })
      .toBuffer();
  } catch {
    throw unreadable();
  }
}

/**
 * Save or replace someone's photo. The file is uploaded first, so a profile
 * never points at a file that isn't there; if the profile can't take it (for
 * example the account was deleted meanwhile), the new file is deleted again.
 */
export async function savePhoto(
  db: Db,
  store: PhotoStore,
  userId: string,
  input: Uint8Array,
): Promise<void> {
  const jpeg = await preparePhoto(input);
  const key = `photos/${randomUUID()}.jpg`;

  try {
    await store.put(key, jpeg);
  } catch (e) {
    logStorageFailure("upload", e);
    // A failed or timed-out upload may still have arrived.
    await discard(store, key);
    throw new ActionFailure(
      "unavailable",
      "Photo uploads aren't available right now. Please try again later.",
    );
  }

  let previous: string | null;
  try {
    previous = await swapKey(db, userId, key);
  } catch (e) {
    await discard(store, key);
    throw e;
  }
  if (previous) await discard(store, previous);
}

/**
 * Point an active profile at the new file and return the old key. The row is
 * locked, so with two uploads at once the second sees and removes the first's file.
 */
async function swapKey(
  db: Db,
  userId: string,
  key: string,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const isActive = and(
      eq(profiles.userId, userId),
      eq(profiles.status, "active"),
    );
    const [before] = await tx
      .select({ key: profiles.photoBlobKey })
      .from(profiles)
      .where(isActive)
      .for("update");
    if (!before) throw new ActionFailure("conflict");
    await tx.update(profiles).set({ photoBlobKey: key }).where(isActive);
    return before.key;
  });
}

/** Delete a file nothing points at. A failure must not change the outcome for the person. */
async function discard(store: PhotoStore, key: string): Promise<void> {
  try {
    await store.delete(key);
  } catch (e) {
    logStorageFailure("delete", e);
  }
}

/** Only the error's class: storage messages can contain the key or a URL. */
function logStorageFailure(operation: "upload" | "delete", e: unknown) {
  const name = e instanceof Error ? e.constructor.name : typeof e;
  console.error(`Photo ${operation} failed (${name})`);
}
