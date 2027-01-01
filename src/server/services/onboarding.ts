import "server-only";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { ageOn, isPlausibleBirthDate, MIN_AGE, todayPacific } from "~/lib/age";
import { ActionFailure } from "~/server/actions/action";
import type { Viewer } from "~/server/auth";
import type { Db } from "~/server/db";
import { profiles, zcta } from "~/server/db/schema";
import { recordEvent } from "./analytics";

export type OnboardingStep = "age" | "location" | "done";

/** A five-digit zip, optionally with a +4 suffix, normalized to five digits. */
export const zipSchema = z
  .string()
  .trim()
  .regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit zip code.")
  .transform((zip) => zip.slice(0, 5));

export function nextStep(p: Pick<Viewer, "birthDate" | "zip">): OnboardingStep {
  if (!p.birthDate) return "age";
  if (!p.zip) return "location";
  return "done";
}

/** Insert the profile row, or return the existing one. Records signup_completed only on insert. */
export async function ensureProfile(
  db: Db,
  clerkUserId: string,
): Promise<Viewer> {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(profiles)
      .values({ clerkUserId })
      .onConflictDoNothing({ target: profiles.clerkUserId })
      .returning();
    if (created) {
      await recordEvent(tx, {
        name: "signup_completed",
        userId: created.userId,
      });
      return created;
    }
    const [existing] = await tx
      .select()
      .from(profiles)
      .where(eq(profiles.clerkUserId, clerkUserId))
      .limit(1);
    if (!existing) throw new Error("Profile missing after insert conflict");
    return existing;
  });
}

/**
 * Store the birth date of an adult, or mark a minor ineligible without storing the date.
 * One conditional UPDATE decides the winner, so simultaneous attempts can't both succeed.
 */
export async function saveBirthDate(
  db: Db,
  userId: string,
  birthDate: string,
  now: Date = new Date(),
): Promise<"eligible" | "ineligible"> {
  const today = todayPacific(now);
  if (!isPlausibleBirthDate(birthDate, today)) {
    throw new ActionFailure("invalid_input", "Enter a valid birth date.");
  }
  const eligible = ageOn(birthDate, today) >= MIN_AGE;

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(profiles)
      .set(eligible ? { birthDate } : { status: "ineligible" })
      .where(
        and(
          eq(profiles.userId, userId),
          eq(profiles.status, "active"),
          isNull(profiles.birthDate),
        ),
      )
      .returning({ userId: profiles.userId });
    if (!updated) throw new ActionFailure("conflict");

    await recordEvent(
      tx,
      eligible
        ? {
            name: "onboarding_step_completed",
            userId,
            props: { step: "age" },
          }
        : { name: "onboarding_ineligible", userId },
    );
    return eligible ? "eligible" : "ineligible";
  });
}

/** Save the zip and copy its coordinates from zcta. Requires a saved birth date. */
export async function saveZip(
  db: Db,
  userId: string,
  zip: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [place] = await tx
      .select({ zip: zcta.zip, lat: zcta.lat, lng: zcta.lng })
      .from(zcta)
      .where(eq(zcta.zip, zip))
      .limit(1);
    if (!place) {
      throw new ActionFailure(
        "invalid_input",
        "We don't recognize that zip. Try the one where you live, or a neighbor's.",
      );
    }

    const [updated] = await tx
      .update(profiles)
      .set({ zip: place.zip, lat: place.lat, lng: place.lng })
      .where(
        and(
          eq(profiles.userId, userId),
          eq(profiles.status, "active"),
          isNotNull(profiles.birthDate),
        ),
      )
      .returning({ userId: profiles.userId });
    if (!updated) throw new ActionFailure("conflict");

    await recordEvent(tx, {
      name: "onboarding_step_completed",
      userId,
      props: { step: "location" },
    });
  });
}
