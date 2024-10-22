import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { formSchema } from "~/references/answer";

export const questRouter = createTRPCRouter({
  createQuest: publicProcedure
    .input(formSchema)
    .mutation(async ({ ctx, input }) => {
      // TODO: Implement quest creation and add to database
      return { success: true };
    }),
});
