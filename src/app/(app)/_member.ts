import "server-only";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getViewer, type Viewer } from "~/server/auth";
import { db } from "~/server/db";
import { profiles } from "~/server/db/schema";

/**
 * The signed-in member. proxy.ts has already sent people who haven't finished
 * onboarding away, so anyone else here has a closed account. They go to the
 * home page: /onboarding would send them straight back.
 */
export async function requireMember(): Promise<Viewer> {
  const viewer = await getViewer();
  if (viewer?.status !== "active" || !viewer.onboardedAt) redirect("/");
  await touch(viewer);
  return viewer;
}

const HOUR_MS = 60 * 60 * 1000;

/** Notes that someone was here, at most hourly. Decks leave out people who've gone. */
async function touch(viewer: Viewer): Promise<void> {
  const last = viewer.lastActiveAt?.getTime() ?? 0;
  if (Date.now() - last < HOUR_MS) return;
  await db()
    .update(profiles)
    .set({ lastActiveAt: sql`now()` })
    .where(eq(profiles.userId, viewer.userId));
}
