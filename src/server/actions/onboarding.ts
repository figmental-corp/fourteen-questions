"use server";

import { z } from "zod";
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
    text: z
      .string()
      .max(2000, "That's far too long for a question. Try trimming it."),
    libraryId: z.string().max(64).nullish(),
  }),
  ({ viewer, input }) => saveQuestion(db(), viewer.userId, input),
  { allowNotOnboarded: true },
);
