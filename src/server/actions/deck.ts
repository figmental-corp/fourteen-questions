"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { REPORT_DETAILS_MAX, REPORT_REASON_KEYS } from "~/lib/quest";
import { db } from "~/server/db";
import { hideCard, skipCard } from "~/server/services/deck";
import { startQuest } from "~/server/services/quests";
import { reportCard } from "~/server/services/reports";
import { action } from "./action";

const card = z.string().max(40);

/** Returns the new quest's id. The caller opens it. */
export const submitCardAnswer = action(
  z.object({ card, body: z.string() }),
  ({ viewer, input }) => startQuest(db(), viewer.userId, input),
);

export const submitSkip = action(
  z.object({ card }),
  async ({ viewer, input }) => {
    await skipCard(db(), viewer.userId, input.card);
    refresh();
  },
);

export const submitHide = action(
  z.object({ card }),
  async ({ viewer, input }) => {
    await hideCard(db(), viewer.userId, input.card);
    refresh();
  },
);

export const submitCardReport = action(
  z.object({
    card,
    reason: z.enum(REPORT_REASON_KEYS),
    details: z.string().max(REPORT_DETAILS_MAX).optional(),
  }),
  async ({ viewer, input }) => {
    await reportCard(db(), viewer.userId, input.card, input);
    refresh();
  },
);
