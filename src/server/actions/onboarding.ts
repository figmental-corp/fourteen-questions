"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { RAW_TEXT_MAX, RAW_TEXT_MESSAGE } from "~/lib/question-rules";
import { db } from "~/server/db";
import {
  saveBirthDate,
  saveZip,
  zipSchema,
} from "~/server/services/onboarding";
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
