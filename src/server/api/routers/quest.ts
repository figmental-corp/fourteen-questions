import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { formSchema } from "~/references/answer";
import { mockQuests } from "~/references/quest";

export const questRouter = createTRPCRouter({
  createQuest: publicProcedure
    .input(formSchema)
    .mutation(async ({ ctx: _ctx, input: _input }) => {
      // TODO: Implement quest creation and add to database
      return { success: true };
    }),
  getQuestsByUserId: publicProcedure.query(async ({ ctx: _ctx }) => {
    // TODO: Implement quest retrieval by user ID

    // Introduce a delay of 1 second (1000 milliseconds) for testing purposes
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return mockQuests;
  }),
});
