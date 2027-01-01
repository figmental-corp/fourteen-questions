"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { profileSchema } from "~/lib/profile";
import { RAW_TEXT_MAX, RAW_TEXT_MESSAGE } from "~/lib/question-rules";
import { onboardingClerk } from "~/server/clerk-onboarding";
import { db } from "~/server/db";
import { photoStore } from "~/server/photo-store";
import { finishOnboarding } from "~/server/services/finish-onboarding";
import {
  saveBirthDate,
  saveProfile,
  saveZip,
  zipSchema,
} from "~/server/services/onboarding";
import { MAX_PHOTO_BYTES, savePhoto } from "~/server/services/photos";
import { saveQuestion } from "~/server/services/questions";
import { action } from "./action";

/** Returns "ineligible" for under 18: a normal outcome, not an error. */
export const submitBirthDate = action(
  z.object({ birthDate: z.string() }),
  ({ viewer, input }) => saveBirthDate(db(), viewer.userId, input.birthDate),
  { allowNotOnboarded: true },
);

export const submitZip = action(
  z.object({ zip: zipSchema }),
  ({ viewer, input }) => saveZip(db(), viewer.userId, input.zip),
  { allowNotOnboarded: true },
);

export const submitQuestion = action(
  z.object({
    position: z.number().int(),
    text: z.string().max(RAW_TEXT_MAX, RAW_TEXT_MESSAGE),
    libraryId: z.string().max(64).nullish(),
  }),
  async ({ viewer, input }) => {
    await saveQuestion(db(), viewer.userId, input);
    // Drops pages kept for the browser's Back button, which would otherwise
    // reopen with the text from before this save.
    refresh();
  },
  { allowNotOnboarded: true },
);

/** The file's declared name and type are ignored; only its bytes count. */
export const submitPhoto = action(
  z.object({
    photo: z
      .file("Choose a photo.")
      .min(1, "That file is empty. Choose a photo.")
      .max(MAX_PHOTO_BYTES, "That photo is too big. Choose one under 4 MB."),
  }),
  async ({ viewer, input }) => {
    const bytes = new Uint8Array(await input.photo.arrayBuffer());
    await savePhoto(db(), photoStore(), viewer.userId, bytes);
  },
  { allowNotOnboarded: true },
);

/** Text fields only; the photo has its own action, and either can come first. */
export const submitProfile = action(
  profileSchema,
  ({ viewer, input }) => saveProfile(db(), viewer.userId, input),
  { allowNotOnboarded: true },
);

/**
 * Re-checks every step and the phone, then sets onboarded in the database and
 * in Clerk. A "conflict" with no custom message means a step is incomplete
 * (send the person to /onboarding); one with a message is the phone problem.
 * The browser must refresh its Clerk session before opening /deck.
 */
export const completeOnboarding = action(
  z.object({}),
  ({ viewer }) => finishOnboarding(db(), onboardingClerk, viewer),
  { allowNotOnboarded: true },
);
