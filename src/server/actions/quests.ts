"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ION_COUNT, REPORT_DETAILS_MAX, REPORT_REASON_KEYS } from "~/lib/quest";
import { db } from "~/server/db";
import {
  answerIon,
  endQuest,
  markRead,
  replyInIon,
} from "~/server/services/quests";
import { reportQuest } from "~/server/services/reports";
import { action } from "./action";

const ion = {
  questId: z.uuid(),
  ordinal: z.number().int().min(1).max(ION_COUNT),
};

export const submitAnswer = action(
  z.object({ ...ion, body: z.string() }),
  async ({ viewer, input }) => {
    await answerIon(db(), viewer.userId, input);
    refresh();
  },
);

export const submitReply = action(
  z.object({ ...ion, body: z.string() }),
  async ({ viewer, input }) => {
    await replyInIon(db(), viewer.userId, input);
    refresh();
  },
);

export const submitRead = action(
  z.object({ ...ion, upTo: z.uuid().optional() }),
  ({ viewer, input }) => markRead(db(), viewer.userId, input),
);

export const submitEnd = action(
  z.object({ questId: z.uuid() }),
  async ({ viewer, input }) => {
    await db().transaction((tx) =>
      endQuest(tx, viewer.userId, input.questId, "end_kindly"),
    );
  },
);

export const submitQuestReport = action(
  z.object({
    questId: z.uuid(),
    reason: z.enum(REPORT_REASON_KEYS),
    details: z.string().max(REPORT_DETAILS_MAX).optional(),
  }),
  async ({ viewer, input }) => {
    await reportQuest(db(), viewer.userId, input.questId, input);
  },
);
