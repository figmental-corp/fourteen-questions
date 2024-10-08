"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Bookmark, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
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

const MIN_CHARACTERS = 50;
const MAX_CHARACTERS = 500;
const TIMEOUT_LENGTH = 300;

const formSchema = z.object({
  answer: z
    .string()
    .min(
      MIN_CHARACTERS,
      `Do your best to really connect. Answers must be at least ${MIN_CHARACTERS} characters`,
    )
    .max(
      MAX_CHARACTERS,
      `Do your best to really connect. Answers must be less than ${MAX_CHARACTERS} characters`,
    ),
});

type formSchemaType = z.infer<typeof formSchema>;

const formInputNames = createEnumFromFormSchema<typeof formSchema.shape>(
  formSchema.shape,
);

const questions = [
  { id: 1, question: "What's your idea of a perfect day?" },
  {
    id: 2,
    question: "If you could learn any skill instantly, what would it be?",
  },
  { id: 3, question: "What's the most interesting place you've ever visited?" },
];

export default function DiscoveryPage() {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [exitAnimation, setExitAnimation] = useState<"left" | "right" | null>(
    null,
  );
  const [isAnimating, setIsAnimating] = useState(false);
  const form = useForm<formSchemaType>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      [formInputNames.answer]: "",
    },
    mode: "onBlur",
  });
  const { toast } = useToast();

  const currentQuestion = questions[currentQuestionIndex];

  const handleNextQuestion = useCallback(() => {
    form.reset();
    setCurrentQuestionIndex((prevIndex) => (prevIndex + 1) % questions.length);
  }, [form]);

  const handleSwipe = useCallback(
    (direction: "left" | "right") => {
      if (isAnimating) return;
      setIsAnimating(true);
      setExitAnimation(direction);
    },
    [isAnimating, setIsAnimating, setExitAnimation],
  );

  useEffect(() => {
    if (exitAnimation) {
      const timer = setTimeout(() => {
        if (exitAnimation === "left") {
          // Dismiss question
          toast({
            title: "Question hidden",
            description: "You wont see that question again",
          });
          handleNextQuestion();
        } else {
          // Save question for later
          toast({
            title: "Question saved!",
            description: "You can answer that one later",
          });
          console.log("Question saved for later:", currentQuestion);
          handleNextQuestion();
        }
        setExitAnimation(null);
        setIsAnimating(false);
      }, TIMEOUT_LENGTH); // Match this with the duration of the exit animation
      return () => clearTimeout(timer);
    }
  }, [exitAnimation, currentQuestion, handleNextQuestion, toast]);

  const handleSubmitResponse = (data: formSchemaType) => {
    try {
      console.log("Submitted response:", data.answer);
      // Here you would typically send the response to your API
      handleNextQuestion();
      toast({
        title: "Quest created!",
        description: "Your response has been submitted successfully",
      });
    } catch (error) {
      console.error("Failed to validate response:", error);
      toast({
        title: "Error",
        description:
          "There was an error sending your response. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-foreground md:p-8">
      <div aria-live="polite" className="sr-only">
        Current question: {currentQuestion?.question}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion?.id}
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={
            exitAnimation
              ? { opacity: 0, x: exitAnimation === "left" ? -100 : 100 }
              : { opacity: 0, y: -50 }
          }
          transition={{ duration: 0.3 }}
          className="w-full max-w-2xl"
        >
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmitResponse)}>
              <div className="relative">
                <FormField
                  key={formInputNames.answer}
                  control={form.control}
                  name={formInputNames.answer}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-lg">
                        <div className="pb-8">{currentQuestion?.question}</div>
                      </FormLabel>

                      <div className="text-right text-sm text-muted-foreground">
                        {form.watch()[formInputNames.answer].length}/
                        {MAX_CHARACTERS}
                      </div>

                      <FormControl>
                        <Textarea
                          minLength={MIN_CHARACTERS}
                          maxLength={MAX_CHARACTERS}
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
                  onClick={() => handleSwipe("left")}
                  className="flex-1 px-4 py-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                  disabled={isAnimating}
                >
                  <X className="mr-2 h-4 w-4" />
                  Hide
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => handleSwipe("right")}
                  className="flex-1 px-4 py-2"
                  disabled={isAnimating}
                >
                  <Bookmark className="mr-2 h-4 w-4" />
                  Save
                </Button>
                <Button
                  variant="ghost"
                  type="submit"
                  disabled={
                    form.watch()[formInputNames.answer].length <
                      MIN_CHARACTERS || isAnimating
                  }
                  className="flex-1 px-4 py-2 text-green-600 hover:bg-green-50 hover:text-green-700"
                >
                  <Send className="mr-2 h-4 w-4" />
                  Send
                </Button>
              </div>
            </form>
          </Form>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
