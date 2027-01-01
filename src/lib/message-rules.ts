// Rules for answers and replies. Pure: shared by the browser and the server.
import { cleanMultiline, profileTextLength } from "./profile";
import { contentReason } from "./question-rules";

export const MESSAGE_MAX = 2000;
/** Longest raw text accepted, before cleaning, so huge pastes cost nothing. */
export const MESSAGE_RAW_MAX = 8000;

/** The text as it will be saved. */
export const cleanMessage = cleanMultiline;

/** Length of the text as it will be saved, counted the way Postgres does. */
export const messageLength = (text: string) =>
  profileTextLength(cleanMessage(text));

const AFTER_THE_REVEAL =
  "You can swap those after fourteen questions, if you both choose to.";

/** Why this can't be sent, in words for its author, or null. */
export function messageProblem(text: string): string | null {
  if (text.length > MESSAGE_RAW_MAX) return tooLong;
  const length = messageLength(text);
  if (length === 0) return "Write something first.";
  if (length > MESSAGE_MAX) return tooLong;
  // Cleaning can join up what was split by a hidden character, so check both.
  switch (contentReason(text) ?? contentReason(cleanMessage(text))) {
    case "link":
      return "Links can't be sent here. Describe it in your own words instead.";
    case "contact":
      return `Messages can't include emails, phone numbers or social handles. ${AFTER_THE_REVEAL}`;
    case "asks_identity":
      return `Messages can't ask for details that identify someone. ${AFTER_THE_REVEAL}`;
    default:
      return null;
  }
}

const tooLong = `Keep it to ${MESSAGE_MAX} characters.`;
