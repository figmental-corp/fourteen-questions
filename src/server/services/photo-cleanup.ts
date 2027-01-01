import "server-only";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import type { Db } from "~/server/db";
import { profiles } from "~/server/db/schema";
import { errorName } from "~/server/error-name";
import type { PhotoStore } from "~/server/photo-store";
import { eraseAccount } from "./account";

/**
 * A new file has no profile pointing at it until its upload finishes, so only
 * files older than this count as unused. Keys are never reused, so an old file
 * that nothing points at can't become needed later.
 */
const MIN_AGE_MS = 24 * 60 * 60 * 1000;

/** More unused files than this, and most of the store, means something is wrong. */
const ALWAYS_ALLOWED = 20;

export type PhotoCleanup = {
  /** Deleted accounts whose photo is now gone too. */
  accountsFinished: number;
  /** Files no profile pointed at, now deleted. */
  filesDeleted: number;
  /** Things that didn't work and will be tried again next run. */
  failed: number;
};

/**
 * Finish what a storage failure interrupted (D-41): deleted accounts that still
 * have a photo, then files left behind when a photo was replaced.
 */
export async function cleanUpPhotos(
  db: Db,
  store: PhotoStore,
  now = new Date(),
): Promise<PhotoCleanup> {
  const result = { accountsFinished: 0, filesDeleted: 0, failed: 0 };
  const attempt = async (job: () => Promise<void>): Promise<boolean> => {
    try {
      await job();
      return true;
    } catch (e) {
      // Only the error's class: the message can contain the key.
      console.error(`Photo clean-up step failed (${errorName(e)})`);
      result.failed++;
      return false;
    }
  };

  const unfinished = await db
    .select({ clerkUserId: profiles.clerkUserId })
    .from(profiles)
    .where(
      and(eq(profiles.status, "deleted"), isNotNull(profiles.photoBlobKey)),
    );
  for (const { clerkUserId } of unfinished) {
    if (await attempt(() => eraseAccount(db, clerkUserId, store))) {
      result.accountsFinished++;
    }
  }

  const { unused, total } = await findUnused(db, store, now);
  if (unused.length > ALWAYS_ALLOWED && unused.length > total / 2) {
    // An empty or wrong database would make every photo look unused.
    throw new Error(
      `Photo clean-up stopped: ${unused.length} of ${total} files look unused`,
    );
  }
  for (const key of unused) {
    if (await attempt(() => store.delete(key))) result.filesDeleted++;
  }
  return result;
}

async function findUnused(
  db: Db,
  store: PhotoStore,
  now: Date,
): Promise<{ unused: string[]; total: number }> {
  const unused: string[] = [];
  let total = 0;
  let cursor: string | undefined;
  do {
    const page = await store.list(cursor);
    total += page.files.length;
    const old = page.files
      .filter((f) => now.getTime() - f.uploadedAt.getTime() > MIN_AGE_MS)
      .map((f) => f.key);
    if (old.length > 0) {
      // Any status counts: a deleted account's photo is eraseAccount's to delete.
      const rows = await db
        .select({ key: profiles.photoBlobKey })
        .from(profiles)
        .where(inArray(profiles.photoBlobKey, old));
      const used = new Set(rows.map((r) => r.key));
      unused.push(...old.filter((key) => !used.has(key)));
    }
    cursor = page.cursor;
  } while (cursor);
  return { unused, total };
}
