import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { z } from "zod";

export const MIN_ANSWER_CHARACTERS = 50;
export const MAX_ANSWER_CHARACTERS = 500;

export const questRouter = createTRPCRouter({
  createQuest: publicProcedure
    .input(
      z.object({
        questionId: z.string(),
        answer: z
          .string()
          .min(
            MIN_ANSWER_CHARACTERS,
            `Do your best to really connect. Answers must be at least ${MIN_ANSWER_CHARACTERS} characters`,
          )
          .max(
            MAX_ANSWER_CHARACTERS,
            `Answers must be less than ${MAX_ANSWER_CHARACTERS} characters`,
          ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // TODO: Implement quest creation and add to database
      return { success: true };
    }),
});
