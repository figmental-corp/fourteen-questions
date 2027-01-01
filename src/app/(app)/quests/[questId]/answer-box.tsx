"use client";

import { submitAnswer, submitReply } from "~/server/actions/quests";
import { Composer } from "../../_lib/composer";

/** Answers the question, or adds a reply to one already answered. */
export function AnswerBox({
  userId,
  questId,
  ordinal,
  kind,
}: {
  userId: string;
  questId: string;
  ordinal: number;
  kind: "answer" | "reply";
}) {
  const isAnswer = kind === "answer";
  const send = isAnswer ? submitAnswer : submitReply;
  return (
    <Composer
      key={`${kind}:${ordinal}`}
      userId={userId}
      slot={`${kind}:${questId}:${ordinal}`}
      label={isAnswer ? "Your answer" : "Add a reply"}
      sendLabel={isAnswer ? "Send answer" : "Send reply"}
      send={(body) => send({ questId, ordinal, body })}
    />
  );
}
