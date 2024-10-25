export type MessageType = "inbound" | "outbound" | "new";

export interface Message {
  id: number;
  content: string;
  type: MessageType;
  timestamp: string;
}

export const mockMessages: Message[] = [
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
