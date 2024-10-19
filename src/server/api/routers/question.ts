import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { z } from "zod";

const mockQuestions = [
  { id: 1, question: "What's your idea of a perfect day?" },
  {
    id: 2,
    question: "If you could learn any skill instantly, what would it be?",
  },
  { id: 3, question: "What's the most interesting place you've ever visited?" },
  { id: 4, question: "What's your favorite book and why?" },
  {
    id: 5,
    question:
      "If you could have dinner with anyone, dead or alive, who would it be?",
  },
  { id: 6, question: "What's your favorite hobby?" },
  { id: 7, question: "What's the best piece of advice you've ever received?" },
  { id: 8, question: "What's your favorite movie and why?" },
  {
    id: 9,
    question: "If you could travel anywhere in the world, where would you go?",
  },
  { id: 10, question: "What's your favorite childhood memory?" },
  { id: 11, question: "What's your dream job?" },
  { id: 12, question: "What's your favorite way to relax?" },
  { id: 13, question: "What's the most challenging thing you've ever done?" },
  { id: 14, question: "What's your favorite food?" },
  { id: 15, question: "What's your biggest goal in life?" },
];

export const questionRouter = createTRPCRouter({
  discoverQuestions: publicProcedure.query(() => {
    // For now, just return 10 random questions from the mock data
    const shuffledQuestions = mockQuestions.sort(() => 0.5 - Math.random());
    return shuffledQuestions.slice(0, 10);
  }),
});
