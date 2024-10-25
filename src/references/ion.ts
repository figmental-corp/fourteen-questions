import { type Message, mockMessages } from "./message";

export type IonType = "new" | "outbound" | "inbound";

export interface Ion {
  id: number;
  question: string;
  unreadCount: number;
  type: IonType;
}

export const mockIons: Record<string, Ion[]> = {
  1: [
    {
      id: 1,
      question: "What's your favorite book and why?",
      unreadCount: 2,
      type: "outbound",
    },
    {
      id: 2,
      question:
        "If you could have dinner with any historical figure, who would it be?",
      unreadCount: 1,
      type: "inbound",
    },
    {
      id: 3,
      question: "What's your dream vacation destination?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 4,
      question: "What's a skill you've always wanted to learn?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 5,
      question: "What's your favorite childhood memory?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 6,
      question:
        "If you could instantly become an expert in one subject, what would it be?",
      unreadCount: 0,
      type: "new",
    },
    // Add more answered questions to reach a total of 14
  ],
  2: [
    {
      id: 1,
      question:
        "If you could travel anywhere in the world, where would you go?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 2,
      question: "What's your favorite cuisine and why?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 3,
      question: "What's the most adventurous thing you've ever done?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 4,
      question:
        "If you could learn any language instantly, which would you choose?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 5,
      question: "What's your favorite way to spend a weekend?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 6,
      question:
        "If you could live in any era of history, which would you choose?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 7,
      question: "What's your favorite form of art and why?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 8,
      question: "If you could have any animal as a pet, what would you choose?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 9,
      question: "What's your favorite season and why?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 10,
      question:
        "If you could master any musical instrument, which would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 11,
      question: "What's your favorite book genre?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 12,
      question:
        "If you could have dinner with any fictional character, who would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 13,
      question: "What's your favorite outdoor activity?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 14,
      question:
        "If you could change one thing about yourself, what would it be?",
      unreadCount: 0,
      type: "new",
    },
  ],
  3: [
    {
      id: 1,
      question: "What's the most important quality you look for in a friend?",
      unreadCount: 1,
      type: "outbound",
    },
    {
      id: 2,
      question: "What's your favorite way to relax after a long day?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 3,
      question: "If you could have any superpower, what would it be and why?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 4,
      question: "What's your favorite childhood book?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 5,
      question: "If you could meet any celebrity, who would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 6,
      question: "What's your favorite movie of all time?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 7,
      question:
        "If you could only eat one food for the rest of your life, what would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 8,
      question: "What's your dream job?",
      unreadCount: 0,
      type: "outbound",
    },
    // Add more answered questions to reach a total of 14
  ],
  4: [
    {
      id: 1,
      question: "What's your biggest goal for the next five years?",
      unreadCount: 3,
      type: "outbound",
    },
    {
      id: 2,
      question:
        "What's the most valuable lesson you've learned in life so far?",
      unreadCount: 2,
      type: "inbound",
    },
    {
      id: 3,
      question: "If you could solve one world problem, what would it be?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 4,
      question: "What's your favorite quote and why does it resonate with you?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 5,
      question: "If you could start any business, what would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 6,
      question: "What's the most challenging thing you've ever accomplished?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 7,
      question:
        "If you could give advice to your younger self, what would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 8,
      question: "What's your definition of success?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 9,
      question: "If you could master any skill instantly, what would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 10,
      question: "What's the most important lesson you've learned from failure?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 11,
      question:
        "If you could change one decision in your past, what would it be?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 12,
      question: "What's your biggest fear and how do you cope with it?",
      unreadCount: 0,
      type: "inbound",
    },
    // Add more answered questions to reach a total of 14
  ],
  5: [
    {
      id: 1,
      question: "What's the most interesting thing you've learned recently?",
      unreadCount: 1,
      type: "outbound",
    },
    {
      id: 2,
      question:
        "If you could be an expert in one academic field, what would it be?",
      unreadCount: 1,
      type: "inbound",
    },
    {
      id: 3,
      question:
        "What's the most fascinating scientific discovery in your opinion?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 4,
      question:
        "If you could witness any historical event, which would you choose?",
      unreadCount: 0,
      type: "inbound",
    },
    {
      id: 5,
      question: "What's a book that changed your perspective on something?",
      unreadCount: 0,
      type: "outbound",
    },
    {
      id: 6,
      question: "If you could invent something, what would it be?",
      unreadCount: 0,
      type: "new",
    },
    // Add more answered questions to reach a total of 14
  ],
};

export interface IonWithMessages extends Ion {
  messages: Message[];
}

export const mockIonWithMessages: IonWithMessages = {
  id: 1,
  question: "What's your favorite book and why?",
  unreadCount: 0,
  type: "inbound",
  messages: mockMessages,
};
