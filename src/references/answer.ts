import { z } from "zod";

export const MIN_ANSWER_CHARACTERS = 50;
export const MAX_ANSWER_CHARACTERS = 500;

export const answerSchema = z
  .string()
  .min(
    MIN_ANSWER_CHARACTERS,
    `Do your best to really connect. Answers must be at least ${MIN_ANSWER_CHARACTERS} characters`,
  )
  .max(
    MAX_ANSWER_CHARACTERS,
    `Answers must be less than ${MAX_ANSWER_CHARACTERS} characters`,
  );

export const formSchema = z.object({
  questionId: z.string(),
  answer: answerSchema,
});

export type formSchemaType = z.infer<typeof formSchema>;

export type answerSchemaType = z.infer<typeof answerSchema>;
