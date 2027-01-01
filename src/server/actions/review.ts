"use server";

import { z } from "zod";
import { REASON_KEYS } from "~/lib/review";
import { isAdmin } from "~/server/admin";
import { db } from "~/server/db";
import { resolveReport } from "~/server/services/reports";
import { reviewQuestion } from "~/server/services/review";
import { ActionFailure, action } from "./action";

export const submitReview = action(
  z.object({
    questionId: z.uuid(),
    review: z.discriminatedUnion("decision", [
      z.object({ decision: z.literal("approve") }),
      z.object({
        decision: z.literal("needs_edit"),
        reason: z.enum(REASON_KEYS),
      }),
      z.object({ decision: z.literal("undo") }),
    ]),
  }),
  async ({ viewer, input }) => {
    if (!(await isAdmin())) throw new ActionFailure("forbidden");
    await reviewQuestion(db(), viewer.userId, input.questionId, input.review);
  },
  // A reviewer needn't be a member.
  { allowNotOnboarded: true },
);

export const submitReportDecision = action(
  z.object({
    reportId: z.uuid(),
    decision: z.enum(["dismiss", "suspend"]),
  }),
  async ({ viewer, input }) => {
    if (!(await isAdmin())) throw new ActionFailure("forbidden");
    await resolveReport(db(), viewer.userId, input.reportId, input.decision);
  },
  { allowNotOnboarded: true },
);
