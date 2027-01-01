import { clerkClient } from "@clerk/nextjs/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "~/server/db";
import { profiles } from "~/server/db/schema";
import { ensureProfile } from "~/server/services/onboarding";

/**
 * Clerk → app user sync. Idempotent: Clerk (Svix) retries deliveries.
 * - user.created: create the profile row, then stamp our internal userId into Clerk publicMetadata.
 * - user.deleted: soft-delete. Open quests are ended by the account-deletion job (M2.7).
 */
export async function POST(req: NextRequest) {
  let evt: Awaited<ReturnType<typeof verifyWebhook>>;
  try {
    evt = await verifyWebhook(req);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (evt.type === "user.created") {
    const clerkUserId = evt.data.id;
    const row = await ensureProfile(db(), clerkUserId);
    const clerk = await clerkClient();
    // Leave `onboarded` unset (treated as false): a redelivered event must not
    // reset someone who has already finished onboarding.
    await clerk.users.updateUserMetadata(clerkUserId, {
      publicMetadata: { userId: row.userId },
    });
  }

  if (evt.type === "user.deleted" && evt.data.id) {
    await db()
      .update(profiles)
      .set({ status: "deleted", deletedAt: new Date() })
      .where(eq(profiles.clerkUserId, evt.data.id));
  }

  return new Response("ok");
}
