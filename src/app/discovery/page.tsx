"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Bookmark, Send } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Textarea } from "~/components/ui/textarea";

const mockQuestions = [
  { id: 1, question: "What's your idea of a perfect day?" },
  {
    id: 2,
    question: "If you could learn any skill instantly, what would it be?",
  },
  { id: 3, question: "What's the most interesting place you've ever visited?" },
];

export default function DiscoveryPage() {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [response, setResponse] = useState("");
  const [exitAnimation, setExitAnimation] = useState<"left" | "right" | null>(
    null,
  );
  const [isAnimating, setIsAnimating] = useState(false);

  const currentQuestion = mockQuestions[currentQuestionIndex];
  const maxCharacters = 500;

  const handleNextQuestion = () => {
    setCurrentQuestionIndex(
      (prevIndex) => (prevIndex + 1) % mockQuestions.length,
    );
    setResponse("");
  };

  const handleSwipe = (direction: "left" | "right") => {
    if (isAnimating) return;
    setIsAnimating(true);
    setExitAnimation(direction);
  };

  useEffect(() => {
    if (exitAnimation) {
      const timer = setTimeout(() => {
        if (exitAnimation === "left") {
          // Dismiss question
          handleNextQuestion();
        } else {
          // Save question for later
          console.log("Question saved for later:", currentQuestion);
          handleNextQuestion();
        }
        setExitAnimation(null);
        setIsAnimating(false);
      }, 300); // Match this with the duration of the exit animation
      return () => clearTimeout(timer);
    }
  }, [exitAnimation, currentQuestion]);

  const handleSubmitResponse = () => {
    if (response.trim()) {
      console.log("Submitted response:", response);
      // Here you would typically send the response to your API
      handleNextQuestion();
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-foreground md:p-8">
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
          <Card className="w-full">
            <CardContent className="p-6">
              <h2 className="mb-4 text-xl font-semibold">
                {currentQuestion?.question}
              </h2>
              <div className="relative">
                <Textarea
                  placeholder="Type your response here..."
                  value={response}
                  onChange={(e) =>
                    setResponse(e.target.value.slice(0, maxCharacters))
                  }
                  className="mb-1"
                  rows={4}
                />
                <div className="text-right text-sm text-muted-foreground">
                  {response.length}/{maxCharacters}
                </div>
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
                  onClick={handleSubmitResponse}
                  disabled={!response.trim() || isAnimating}
                  className="flex-1 px-4 py-2 text-green-600 hover:bg-green-50 hover:text-green-700"
                >
                  <Send className="mr-2 h-4 w-4" />
                  Send
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
