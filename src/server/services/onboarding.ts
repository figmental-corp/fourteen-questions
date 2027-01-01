import "server-only";
import { and, between, count, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { ageOn, isPlausibleBirthDate, MIN_AGE, todayPacific } from "~/lib/age";
import { type ProfileInput, profileSchema } from "~/lib/profile";
import { QUESTION_COUNT } from "~/lib/question-rules";
import { ActionFailure } from "~/server/actions/action";
import type { Viewer } from "~/server/auth";
import type { Db, Tx } from "~/server/db";
import { profiles, questions, zcta } from "~/server/db/schema";
import { recordEvent } from "./analytics";
import { currentQuestions } from "./questions";

export type OnboardingStep =
  | "age"
  | "location"
  | "questions"
  | "profile"
  | "done";

/** The fields the profile step needs, which are also what decides it is complete. */
export type ProfileProgress = Pick<
  Viewer,
  "firstName" | "city" | "photoBlobKey"
>;

/** First name, town and photo are all present. Bio, pronouns and interests are optional. */
export const isProfileComplete = (p: ProfileProgress): boolean =>
  Boolean(p.firstName && p.city && p.photoBlobKey);

/**
 * Record the profile step once: when a save moves the profile from incomplete
 * to complete. Call inside the transaction that holds the profile row's lock,
 * with the state read under that lock and the state just written, so text
 * first or photo first both give one event and a later edit gives none.
 */
export async function recordProfileStepIfCompleted(
  tx: Tx,
  userId: string,
  before: ProfileProgress,
  after: ProfileProgress,
): Promise<void> {
  if (isProfileComplete(before) || !isProfileComplete(after)) return;
  await recordEvent(tx, {
    name: "onboarding_step_completed",
    userId,
    props: { step: "profile" },
  });
}

/** A five-digit zip, optionally with a +4 suffix, normalized to five digits. */
export const zipSchema = z
  .string()
  .trim()
  .regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit zip code.")
  .transform((zip) => zip.slice(0, 5));

/** The lowest position from 1 to 7 not in `positions`, or null when all seven are saved. */
export function firstMissingPosition(positions: number[]): number | null {
  for (let i = 1; i <= QUESTION_COUNT; i++) {
    if (!positions.includes(i)) return i;
  }
  return null;
}

/** Pure: the first incomplete step, given the saved data and the positions of current questions. */
export function nextStep(
  p: Pick<Viewer, "birthDate" | "zip"> & ProfileProgress,
  positions: number[],
): OnboardingStep {
  if (!p.birthDate) return "age";
  if (!p.zip) return "location";
  if (firstMissingPosition(positions) !== null) return "questions";
  if (!isProfileComplete(p)) return "profile";
  return "done";
}

/** The first incomplete step, and for "questions" the first missing position. */
export async function getProgress(
  db: Db,
  viewer: Pick<Viewer, "userId" | "birthDate" | "zip"> & ProfileProgress,
): Promise<{ step: OnboardingStep; question: number | null }> {
  const positions = (await currentQuestions(db, viewer.userId)).map(
    (q) => q.position,
  );
  const step = nextStep(viewer, positions);
  return {
    step,
    question: step === "questions" ? firstMissingPosition(positions) : null,
  };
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

/**
 * Save the text fields of the private profile. Needs an active account with all
 * seven questions saved. The photo is separate (savePhoto) and not required here.
 * Input is checked again whatever the browser did; errors never include what was typed.
 */
export async function saveProfile(
  db: Db,
  userId: string,
  input: ProfileInput,
): Promise<void> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    throw new ActionFailure(
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Check your profile and try again.",
    );
  }
  const values = parsed.data;

  await db.transaction(async (tx) => {
    const [before] = await tx
      .select({
        status: profiles.status,
        firstName: profiles.firstName,
        city: profiles.city,
        photoBlobKey: profiles.photoBlobKey,
      })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .for("update");
    if (!before || before.status !== "active")
      throw new ActionFailure("conflict");

    // One current row per position (partial unique index), so seven means all present.
    const [saved] = await tx
      .select({ n: count() })
      .from(questions)
      .where(
        and(
          eq(questions.userId, userId),
          eq(questions.isCurrent, true),
          between(questions.position, 1, QUESTION_COUNT),
        ),
      );
    if (saved?.n !== QUESTION_COUNT) throw new ActionFailure("conflict");

    await tx
      .update(profiles)
      .set({
        firstName: values.firstName,
        city: values.city,
        bio: values.bio,
        pronouns: values.pronouns,
        interests: values.interests,
      })
      .where(eq(profiles.userId, userId));

    await recordProfileStepIfCompleted(tx, userId, before, {
      ...before,
      firstName: values.firstName,
      city: values.city,
    });
  });
}
