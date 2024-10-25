"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { Send, ChevronRight, Home, ChevronDown } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { ScrollArea } from "~/components/ui/scroll-area";
import Link from "next/link";
import type { Ion, IonType } from "~/references/ions";

interface Message {
  id: number;
  content: string;
  type: IonType;
  timestamp: string;
}

const mockMessages: Message[] = [
  {
    id: 1,
    content: "Hi there! I love reading science fiction novels. What about you?",
    type: "inbound",
    timestamp: "10:00 AM 2023-06-10",
  },
  {
    id: 2,
    content:
      "That's great! I'm more into fantasy myself. What's your favorite sci-fi book?",
    type: "outbound",
    timestamp: "10:05 AM 2023-06-10",
  },
  {
    id: 3,
    content:
      "I'd have to say 'Dune' by Frank Herbert. The world-building is incredible!",
    type: "inbound",
    timestamp: "10:10 AM 2023-06-10",
  },
  {
    id: 4,
    content: "Oh, I've heard great things about Dune! I should give it a try.",
    type: "outbound",
    timestamp: "10:15 AM 2023-06-10",
  },
  {
    id: 5,
    content: "You definitely should! What's your favorite fantasy book?",
    type: "new",
    timestamp: "10:20 AM 2023-06-10",
  },
  {
    id: 6,
    content:
      "I love 'The Name of the Wind' by Patrick Rothfuss. The magic system is fascinating!",
    type: "new",
    timestamp: "10:25 AM 2023-06-10",
  },
];

interface IonWithMessages extends Ion {
  messages: Message[];
}

const mockIonWithMessages: IonWithMessages = {
  id: 1,
  question: "What's your favorite book and why?",
  unreadCount: 0,
  type: "inbound",
  messages: mockMessages,
};

export default function IonPage() {
  const [messages, setMessages] = useState<Message[]>(mockMessages);
  const [newMessage, setNewMessage] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = () => {
    if (newMessage.trim()) {
      const newMsg: Message = {
        id: messages.length + 1,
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
      setMessages([...messages, newMsg]);
      setNewMessage("");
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
            <span className="font-medium">{mockIonWithMessages.question}</span>
            <br />
          </div>
        </nav>
      </div>
      <ScrollArea className="flex-grow p-4" ref={scrollAreaRef}>
        {mockIonWithMessages.messages.map((message, index) => (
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
            {index === messages.findIndex((msg) => msg.type === "new") - 1 && (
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
