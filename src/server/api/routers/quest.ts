import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { formSchema } from "~/references/answer";
import type { Quest } from "~/references/quest";

const mockQuests = [
  {
    id: 1,
    firstQuestion: "What's your favorite book and why?",
    unreadCount: 3,
    customLabel: "",
    answeredQuestions: 5,
  },
  {
    id: 2,
    firstQuestion:
      "If you could travel anywhere in the world, where would you go?",
    unreadCount: 0,
    customLabel: "Travel dreams",
    answeredQuestions: 14,
  },
  {
    id: 3,
    firstQuestion:
      "What's the most important quality you look for in a friend?",
    unreadCount: 1,
    customLabel: "",
    answeredQuestions: 8,
  },
  {
    id: 4,
    firstQuestion: "What's your biggest goal for the next five years?",
    unreadCount: 5,
    customLabel: "Future plans",
    answeredQuestions: 12,
  },
  {
    id: 5,
    firstQuestion: "What's the most interesting thing you've learned recently?",
    unreadCount: 2,
    customLabel: "",
    answeredQuestions: 3,
  },
] as Quest[];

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
