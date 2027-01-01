import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { mutedClass } from "~/app/onboarding/_lib/messages";
import { db } from "~/server/db";
import { canReply, getMessages, getQuest } from "~/server/services/quests";
import { AutoRefresh } from "../../../_lib/auto-refresh";
import { requireMember } from "../../../_member";
import { AnswerBox } from "../answer-box";
import { Ended } from "../ended";
import { MarkRead } from "./mark-read";

export const metadata: Metadata = { title: "Question · Fourteen Questions" };

export default async function IonPage({
  params,
}: PageProps<"/quests/[questId]/[ordinal]">) {
  const viewer = await requireMember();
  const { questId, ordinal } = await params;
  const quest = await getQuest(db(), viewer.userId, questId);
  if (!quest) return <Ended userId={viewer.userId} questId={questId} />;
  const ion = quest.ions.find((i) => String(i.ordinal) === ordinal);
  if (!ion || ion.answer === null) notFound();
  const said = await getMessages(db(), viewer.userId, quest.id, ion.ordinal);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <AutoRefresh />
      {ion.unread > 0 && (
        <MarkRead
          key={said.at(-1)?.id}
          questId={quest.id}
          ordinal={ion.ordinal}
          upTo={said.at(-1)?.id}
        />
      )}
      <Link
        href={`/quests/${quest.id}`}
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to {quest.alias}
      </Link>
      <p className={`mt-2 text-sm ${mutedClass}`}>
        {ion.askedByMe ? "You asked" : `${quest.alias} asked`} · Question{" "}
        {ion.ordinal}
      </p>
      <h1 className="mt-1 text-2xl font-bold wrap-anywhere">{ion.question}</h1>

      <ol className="mt-6 space-y-3">
        {said.map((message) => (
          <li
            key={message.id}
            className={`max-w-[85%] rounded-2xl px-4 py-3 ${
              message.mine
                ? "ml-auto bg-foreground text-background"
                : "bg-black/5 dark:bg-white/10"
            }`}
          >
            <span className="sr-only">
              {message.mine ? "You: " : `${quest.alias}: `}
            </span>
            <span className="whitespace-pre-wrap wrap-anywhere">
              {message.body}
            </span>
          </li>
        ))}
      </ol>

      {quest.myMove && (
        <p className="mt-6 rounded-xl bg-black/5 px-4 py-3 dark:bg-white/10">
          Question {quest.myMove} is waiting whenever you&apos;re ready.{" "}
          <Link
            href={`/quests/${quest.id}`}
            className="font-medium underline underline-offset-4"
          >
            Answer it
          </Link>
        </p>
      )}
      {canReply(quest) && (
        <div className="mt-6">
          <AnswerBox
            userId={viewer.userId}
            questId={quest.id}
            ordinal={ion.ordinal}
            kind="reply"
          />
        </div>
      )}
    </main>
  );
}
