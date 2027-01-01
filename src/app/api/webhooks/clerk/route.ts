import { clerkClient } from "@clerk/nextjs/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import { db } from "~/server/db";
import { photoStore } from "~/server/photo-store";
import { eraseAccount } from "~/server/services/account";
import { ensureProfile } from "~/server/services/onboarding";

/**
 * Clerk → app user sync. Idempotent: Clerk (Svix) retries deliveries.
 * - user.created: create the profile row, then stamp our internal userId into Clerk publicMetadata.
 * - user.deleted: mark deleted, clear private details and delete the photo. If the photo can't be deleted this fails, so Clerk retries. Open quests are ended by the account-deletion job (M2.7).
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
    // Deleted before this event arrived (or a retry after deletion): leave it.
    if (row.status === "deleted") return new Response("ok");
    const clerk = await clerkClient();
    // Leave `onboarded` unset (treated as false): a redelivered event must not
    // reset someone who has already finished onboarding.
    await clerk.users.updateUserMetadata(clerkUserId, {
      publicMetadata: { userId: row.userId },
    });
  }

  if (evt.type === "user.deleted" && evt.data.id) {
    await eraseAccount(db(), evt.data.id, photoStore());
  }

  return new Response("ok");
}
