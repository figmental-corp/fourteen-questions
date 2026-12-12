import "server-only";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "~/server/db";
import { profiles } from "~/server/db/schema";

export type Viewer = typeof profiles.$inferSelect;

/**
 * Data Access Layer entry point: the ONLY way server code learns who is calling.
 * Returns null when signed out or when the profile row doesn't exist yet
 * (the Clerk webhook hasn't landed).
 */
export async function getViewer(): Promise<Viewer | null> {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) return null;
  const [viewer] = await db()
    .select()
    .from(profiles)
    .where(eq(profiles.clerkUserId, clerkUserId))
    .limit(1);
  return viewer ?? null;
}
