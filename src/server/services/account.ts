import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "~/server/db";
import {
  connections,
  deckCards,
  discoveryPool,
  profiles,
  questions,
  questQuestionSets,
  viewerMarks,
} from "~/server/db/schema";
import { errorName } from "~/server/error-name";
import type { PhotoStore } from "~/server/photo-store";
import { endAllQuests } from "./quests";

/**
 * Clear a deleted person's private details. Safe to repeat: the first
 * `deletedAt` is kept. An unknown Clerk id gets a deleted placeholder row.
 *
 * Every value written in the transaction is a constant (null, [], "deleted"),
 * and questions are deleted by the internal user id, so no birth date, zip,
 * coordinates, name or question text is ever a bound parameter that a query
 * error could log.
 *
 * The photo file goes last, after everything else is committed. If that fails
 * this throws with the key kept, so the caller's retry finishes the job.
 * Storage isn't used at all when there is no photo.
 */
export async function eraseAccount(
  db: Db,
  clerkUserId: string,
  store: PhotoStore,
): Promise<void> {
  const erased = await db.transaction(async (tx) => {
    const wiped = {
      status: "deleted" as const,
      deletedAt: sql`coalesce(${profiles.deletedAt}, now())`,
      birthDate: null,
      zip: null,
      lat: null,
      lng: null,
      firstName: null,
      city: null,
      bio: null,
      pronouns: null,
      contactMethods: sql`'[]'::jsonb`,
      interests: sql`'{}'::text[]`,
    };
    // Clerk can deliver user.deleted before user.created. With no profile yet,
    // leave a tombstone so a later ensureProfile returns the deleted row.
    const [erased] = await tx
      .insert(profiles)
      .values({
        clerkUserId,
        status: "deleted",
        deletedAt: sql`now()`,
      })
      .onConflictDoUpdate({ target: profiles.clerkUserId, set: wiped })
      // Read by the statement that marks the profile deleted: an upload either
      // committed before it and shows up here, or finds the account inactive
      // and removes its own file.
      .returning({ userId: profiles.userId, photoKey: profiles.photoBlobKey });
    if (!erased) throw new Error("Profile missing after upsert");

    // The other people see that these ended. A sealed copy is kept for 90 days (D-27).
    await endAllQuests(tx, erased.userId, "account_deleted");

    await tx
      .update(connections)
      .set({ contactLo: null })
      .where(eq(connections.userLo, erased.userId));
    await tx
      .update(connections)
      .set({ contactHi: null })
      .where(eq(connections.userHi, erased.userId));

    const theirQuestions = tx
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.userId, erased.userId));

    // Rows that point at their questions must go first or the delete fails.
    await tx
      .delete(discoveryPool)
      .where(eq(discoveryPool.authorId, erased.userId));
    await tx
      .delete(deckCards)
      .where(inArray(deckCards.questionId, theirQuestions));
    await tx
      .delete(viewerMarks)
      .where(inArray(viewerMarks.questionId, theirQuestions));
    // The quest keeps its own copy of the question text (D-27); only the link goes.
    await tx
      .update(questQuestionSets)
      .set({ sourceQuestionId: null })
      .where(inArray(questQuestionSets.sourceQuestionId, theirQuestions));
    await tx.delete(questions).where(eq(questions.userId, erased.userId));
    return erased;
  });

  if (erased.photoKey) {
    await erasePhoto(db, store, erased.userId, erased.photoKey);
  }
}

async function erasePhoto(
  db: Db,
  store: PhotoStore,
  userId: string,
  key: string,
): Promise<void> {
  try {
    await store.delete(key);
    await db
      .update(profiles)
      .set({ photoBlobKey: null })
      .where(and(eq(profiles.userId, userId), eq(profiles.photoBlobKey, key)));
  } catch (e) {
    // Storage and query errors can contain the key, so keep only the class name.
    throw new Error(`Could not finish deleting the photo (${errorName(e)})`);
  }
}
