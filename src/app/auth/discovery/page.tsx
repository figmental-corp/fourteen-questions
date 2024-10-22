"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Bookmark, Send, Loader2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useToast } from "~/hooks/use-toast";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { createEnumFromFormSchema } from "~/lib/createEnumFromFormSchema";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "~/trpc/react";
import {
  MIN_ANSWER_CHARACTERS,
  MAX_ANSWER_CHARACTERS,
} from "~/server/api/routers/quest";

const formSchema = z.object({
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
});

type formSchemaType = z.infer<typeof formSchema>;

const formInputNames = createEnumFromFormSchema<typeof formSchema.shape>(
  formSchema.shape,
);

export default function DiscoveryPage() {
  const [exitAnimation, setExitAnimation] = useState<"left" | "right" | null>(
    null,
  );
  const form = useForm<formSchemaType>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      [formInputNames.answer]: "",
      [formInputNames.questionId]: "",
    },
    mode: "onBlur",
  });
  const { toast } = useToast();

  const { data, refetch, isLoading, isError, isRefetching } =
    api.question.getRandomQuestion.useQuery();

  const addQuestionMutation = api.quest.createQuest.useMutation({
    onSuccess: async () => {
      toast({
        title: "Quest created!",
        description: "Your response has been submitted successfully",
      });
      await handleNextQuestion();
    },
    onError: (error) => {
      console.error("Failed to validate response:", error);
      toast({
        title: "Error",
        description:
          "There was an error sending your response. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleNextQuestion = useCallback(async () => {
    await refetch();
    form.clearErrors();
    form.reset();
  }, [refetch, form]);

  const handleSwipe = useCallback(
    async (direction: "left" | "right") => {
      if (direction === "left") {
        toast({
          title: "Question hidden",
          description: "You wont see that question again",
        });
      } else {
        toast({
          title: "Question saved!",
          description: "You can answer that one later",
        });
      }
      await handleNextQuestion();
    },
    [toast, handleNextQuestion],
  );

  const handleSubmitResponse = async (data: formSchemaType) => {
    addQuestionMutation.mutate(data);
  };

  const exitAnimationStyle = (exitAnimation: "left" | "right" | null) => {
    if (exitAnimation === "left") {
      return { opacity: 0, x: -100 };
    } else if (exitAnimation === "right") {
      return { opacity: 0, x: 100 };
    }
    return { opacity: 0, y: -50 };
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-foreground md:p-8">
      <div aria-live="polite" className="sr-only">
        {isLoading
          ? "Loading..."
          : isError
            ? "Error loading question"
            : `Current question: ${data?.question}`}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={data?.id}
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={exitAnimationStyle(exitAnimation)}
          transition={{ duration: 0.3 }}
          className="w-full max-w-2xl"
        >
          {isLoading ? (
            <div className="flex items-center justify-center">
              <Loader2 className="h-24 w-24 animate-spin" />
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmitResponse)}>
                <div className="relative">
                  <FormField
                    key={formInputNames.answer}
                    control={form.control}
                    name={formInputNames.answer}
                    render={({ field }) => (
                      <FormItem>
                        <input
                          type="hidden"
                          name="questionId"
                          value={data?.id}
                        />
                        <FormLabel className="text-lg">
                          <div className="pb-8">{data?.question}</div>
                        </FormLabel>

                        <div className="text-right text-sm text-muted-foreground">
                          {form.watch()[formInputNames.answer].length}/
                          {MAX_ANSWER_CHARACTERS}
                        </div>

                        <FormControl>
                          <Textarea
                            minLength={MIN_ANSWER_CHARACTERS}
                            maxLength={MAX_ANSWER_CHARACTERS}
                            placeholder="Type your response here..."
                            {...field}
                            onBlur={async () => {
                              field.onBlur();
                              await form.trigger(formInputNames.answer);
                            }}
                            className="mb-1"
                            rows={10}
                          />
                        </FormControl>
                        <div className="h-5">
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Button
                    variant="ghost"
                    onFocus={() => setExitAnimation("left")}
                    onClick={() => handleSwipe("left")}
                    className="flex-1 px-4 py-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                    disabled={isRefetching}
                  >
                    <X className="mr-2 h-4 w-4" />
                    Hide
                  </Button>
                  <Button
                    variant="ghost"
                    onFocus={() => setExitAnimation("right")}
                    onClick={() => handleSwipe("right")}
                    className="flex-1 px-4 py-2"
                    disabled={isRefetching}
                  >
                    <Bookmark className="mr-2 h-4 w-4" />
                    Save
                  </Button>
                  <Button
                    variant="ghost"
                    type="submit"
                    disabled={
                      form.watch()[formInputNames.answer].length <
                      MIN_ANSWER_CHARACTERS
                    }
                    className="flex-1 px-4 py-2 text-green-600 hover:bg-green-50 hover:text-green-700"
                  >
                    <Send className="mr-2 h-4 w-4" />
                    Send
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
