import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import sharp from "sharp";
import { ActionFailure } from "~/server/actions/action";
import type { Db } from "~/server/db";
import { profiles } from "~/server/db/schema";
import { errorName } from "~/server/error-name";
import type { PhotoStore } from "~/server/photo-store";
import { recordProfileStepIfCompleted } from "./onboarding";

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
 * How sharp describes a file it can't read: its own checks ("Input buffer has
 * corrupt header", "Input image exceeds pixel limit") or a decoder's complaint.
 * sharp has no error codes. A timeout or broken install matches none of these.
 */
const BAD_FILE =
  /^(Input (buffer|image) |(VipsJpeg|vipspng|webp|heif|source):)/;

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
  } catch (e) {
    const expected =
      e instanceof ActionFailure ||
      (e instanceof Error && BAD_FILE.test(e.message));
    if (!expected) console.error(`Photo decode failed (${errorName(e)})`);
    throw unreadable();
  }
}

/** Only an active account past the age and location steps may have a photo. */
const mayHavePhoto = (userId: string) =>
  and(
    eq(profiles.userId, userId),
    eq(profiles.status, "active"),
    isNotNull(profiles.birthDate),
    isNotNull(profiles.zip),
  );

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
  // Checked again in swapKey, since the account can change during the upload.
  const [allowed] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(mayHavePhoto(userId));
  if (!allowed) throw new ActionFailure("conflict");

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
 * Point the profile at the new file and return the old key. The row is
 * locked, so with two uploads at once the second sees and removes the first's file.
 */
async function swapKey(
  db: Db,
  userId: string,
  key: string,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select({
        key: profiles.photoBlobKey,
        firstName: profiles.firstName,
        city: profiles.city,
      })
      .from(profiles)
      .where(mayHavePhoto(userId))
      .for("update");
    if (!before) throw new ActionFailure("conflict");
    await tx
      .update(profiles)
      .set({ photoBlobKey: key })
      .where(mayHavePhoto(userId));
    await recordProfileStepIfCompleted(
      tx,
      userId,
      { ...before, photoBlobKey: before.key },
      { ...before, photoBlobKey: key },
    );
    return before.key;
  });
}

/**
 * Delete a file nothing points at. A failure must not change the outcome for
 * the person, and isn't retried here: a daily sweep (M2.7) will delete files
 * no profile points at.
 */
async function discard(store: PhotoStore, key: string): Promise<void> {
  try {
    await store.delete(key);
  } catch (e) {
    logStorageFailure("delete", e);
  }
}

/** Only the error's class: storage messages can contain the key or a URL. */
function logStorageFailure(operation: "upload" | "delete", e: unknown) {
  console.error(`Photo ${operation} failed (${errorName(e)})`);
}
