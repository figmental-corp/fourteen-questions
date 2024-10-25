"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Send, ChevronRight, Home, ChevronDown } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { ScrollArea } from "~/components/ui/scroll-area";
import Link from "next/link";
import { api } from "~/trpc/react";

export default function IonPage() {
  const {
    data: ion,
    isLoading,
    refetch,
    isError,
  } = api.ion.getIonWithMessages.useQuery({
    id: 1,
  });
  const [newMessage, setNewMessage] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [ion]);

  const handleSendMessage = () => {
    if (newMessage.trim()) {
      const newMsg = {
        content: newMessage.trim(),
        type: "outbound",
        timestamp: new Date().toLocaleString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }),
      };
    }
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      <div className="bg-background pl-4 pt-4 text-foreground">
        <nav className="flex flex-wrap items-center text-sm">
          <Link
            href="/auth/quests"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <Home className="mr-2 inline-block h-4 w-4" />
            Quests
          </Link>
          <ChevronRight className="mx-2 h-4 w-4 text-muted-foreground" />
          <Link
            href="/auth/quests/1"
            className="text-muted-foreground transition-colors hover:text-foreground"
          >
            <Home className="mr-2 inline-block h-4 w-4" />
            Quest Ions
          </Link>
          <ChevronDown className="mx-2 h-4 w-4 text-muted-foreground" />
          <div className="">
            <span className="font-medium">{ion?.question}</span>
            <br />
          </div>
        </nav>
      </div>
      <ScrollArea className="flex-grow p-4" ref={scrollAreaRef}>
        {ion?.messages.map((message, index) => (
          <motion.div
            key={message.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`mb-4 ${
              message.type === "outbound" ? "text-right" : "text-left"
            }`}
          >
            <div
              className={`inline-block max-w-[80%] rounded-lg p-3 ${
                message.type === "outbound"
                  ? "bg-blue-100 text-blue-900"
                  : "bg-green-100 text-green-900"
              }`}
            >
              <p>{message.content}</p>
              <span className="text-xs opacity-70">
                Sent {message.timestamp}
              </span>
            </div>
            {index ===
              ion?.messages.findIndex((msg) => msg.type === "new") - 1 && (
              <div className="my-4 w-full text-center">
                <hr className="border-t border-blue-300" />
                <span className="relative -mt-3 inline-block bg-background px-4 text-xs font-medium text-blue-600">
                  Last read message
                </span>
              </div>
            )}
          </motion.div>
        ))}
      </ScrollArea>

      <div className="border-t bg-background p-4">
        <div className="flex items-center">
          <Textarea
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type your message..."
            className="mr-2 flex-grow"
            rows={1}
          />
          <Button
            onClick={handleSendMessage}
            size="icon"
            className="bg-green-500 text-white hover:bg-green-600"
          >
            <Send className="h-4 w-4" />
            <span className="sr-only">Send message</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
