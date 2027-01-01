import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import type { Db } from "~/server/db";
import {
  deckCards,
  discoveryPool,
  profiles,
  questions,
  questQuestionSets,
  viewerMarks,
} from "~/server/db/schema";

/**
 * Clear a deleted person's private details. Safe to repeat: the first
 * `deletedAt` is kept. An unknown Clerk id gets a deleted placeholder row.
 *
 * Every value written is a constant (null, [], "deleted"), and questions are
 * deleted by the internal user id, so no birth date, zip, coordinates, name or
 * question text is ever a bound parameter that a query error could log.
 *
 * `photoBlobKey` is left alone on purpose: part 3 deletes the file from blob
 * storage and then clears the key.
 */
export async function eraseAccount(db: Db, clerkUserId: string): Promise<void> {
  await db.transaction(async (tx) => {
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
      .returning({ userId: profiles.userId });
    if (!erased) return;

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
  });
}
