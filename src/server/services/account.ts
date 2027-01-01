import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Db } from "~/server/db";
import { profiles, questions } from "~/server/db/schema";

/**
 * Clear a deleted person's private details. Safe to repeat: the first
 * `deletedAt` is kept. Unknown Clerk ids are ignored.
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
    const [erased] = await tx
      .update(profiles)
      .set({
        status: "deleted",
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
      })
      .where(eq(profiles.clerkUserId, clerkUserId))
      .returning({ userId: profiles.userId });
    if (!erased) return;
    await tx.delete(questions).where(eq(questions.userId, erased.userId));
  });
}
