import "server-only";
import { and, between, eq, isNull } from "drizzle-orm";
import { QUESTION_COUNT } from "~/lib/question-rules";
import { ActionFailure } from "~/server/actions/action";
import type { Viewer } from "~/server/auth";
import type { Db } from "~/server/db";
import { profiles, questions } from "~/server/db/schema";
import { errorName } from "~/server/error-name";
import { recordEvent } from "./analytics";
import { nextStep } from "./onboarding";

/** The two things finishing needs from Clerk. The real one is in ~/server/clerk-onboarding. */
export type OnboardingClerk = {
  hasVerifiedPhone(clerkUserId: string): Promise<boolean>;
  markOnboarded(clerkUserId: string): Promise<void>;
};

export const PHONE_NOT_VERIFIED_MESSAGE =
  "Verify your phone number in your account settings, then try again.";
export const CLERK_UNAVAILABLE_MESSAGE =
  "We couldn't finish setting up just now. Please try again.";

/** Log only the error class: Clerk's messages can hold phone numbers or emails. */
async function viaClerk<T>(what: string, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (e) {
    console.error(`Clerk ${what} failed (${errorName(e)})`);
    throw new ActionFailure("unavailable", CLERK_UNAVAILABLE_MESSAGE);
  }
}

/**
 * Finish onboarding: re-check every step and the phone, set onboardedAt and
 * phoneVerifiedAt once, then set `onboarded` in Clerk. Safe to call again if
 * Clerk failed: the timestamps and the event are written only the first time.
 *
 * Failures are ActionFailures:
 * - "conflict" WITHOUT a custom message (the message is just "conflict"): a step
 *   is incomplete. The screen should send the person to /onboarding, which picks
 *   the page.
 * - "conflict" WITH PHONE_NOT_VERIFIED_MESSAGE: show that message.
 * - "unavailable": Clerk failed; show the message and let them retry.
 * - "forbidden": the account isn't active.
 */
export async function finishOnboarding(
  db: Db,
  clerk: OnboardingClerk,
  viewer: Pick<Viewer, "userId" | "clerkUserId">,
): Promise<void> {
  const [current] = await db
    .select({ status: profiles.status, onboardedAt: profiles.onboardedAt })
    .from(profiles)
    .where(eq(profiles.userId, viewer.userId));
  if (!current || current.status !== "active") {
    throw new ActionFailure("forbidden");
  }

  // Retry after Clerk failed: everything is already stored.
  if (current.onboardedAt) {
    await viaClerk("markOnboarded", () =>
      clerk.markOnboarded(viewer.clerkUserId),
    );
    return;
  }

  // Outside any transaction: a slow network call must not hold the row lock.
  const verified = await viaClerk("hasVerifiedPhone", () =>
    clerk.hasVerifiedPhone(viewer.clerkUserId),
  );
  if (!verified) {
    throw new ActionFailure("conflict", PHONE_NOT_VERIFIED_MESSAGE);
  }

  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(profiles)
      .where(eq(profiles.userId, viewer.userId))
      .for("update");
    if (!row || row.status !== "active") throw new ActionFailure("forbidden");
    if (row.onboardedAt) return; // finished by a simultaneous request

    const positions = (
      await tx
        .select({ position: questions.position })
        .from(questions)
        .where(
          and(
            eq(questions.userId, viewer.userId),
            eq(questions.isCurrent, true),
            between(questions.position, 1, QUESTION_COUNT),
          ),
        )
    ).map((q) => q.position);
    if (nextStep(row, positions) !== "done")
      throw new ActionFailure("conflict");

    const now = new Date();
    const [updated] = await tx
      .update(profiles)
      .set({ onboardedAt: now, phoneVerifiedAt: row.phoneVerifiedAt ?? now })
      .where(
        and(eq(profiles.userId, viewer.userId), isNull(profiles.onboardedAt)),
      )
      .returning({ userId: profiles.userId });
    if (updated) {
      await recordEvent(tx, {
        name: "onboarding_completed",
        userId: viewer.userId,
        props: {},
      });
    }
  });

  await viaClerk("markOnboarded", () =>
    clerk.markOnboarded(viewer.clerkUserId),
  );
}
