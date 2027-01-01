import type { Metadata } from "next";
import Link from "next/link";
import { mutedClass, primaryButtonClass } from "~/app/onboarding/_lib/messages";
import { ION_COUNT } from "~/lib/quest";
import { db } from "~/server/db";
import { canReply, getQuest, type QuestView } from "~/server/services/quests";
import { AutoRefresh } from "../../_lib/auto-refresh";
import { requireMember } from "../../_member";
import { MarkRead } from "./[ordinal]/mark-read";
import { AnswerBox } from "./answer-box";
import { Choose } from "./choose";
import { Ended } from "./ended";
import { Leave } from "./leave";

export const metadata: Metadata = { title: "Quest · Fourteen Questions" };

export default async function QuestPage({
  params,
}: PageProps<"/quests/[questId]">) {
  const viewer = await requireMember();
  const { questId } = await params;
  const quest = await getQuest(db(), viewer.userId, questId);
  if (!quest) return <Ended userId={viewer.userId} questId={questId} />;
  const waiting = quest.ions.find(
    (ion) => ion.ordinal === quest.answered + 1 && ion.answer === null,
  );
  const answered = quest.ions.filter((ion) => ion.answer !== null).reverse();

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <AutoRefresh />
      <MarkRead
        key={quest.answered}
        questId={quest.id}
        ordinal={quest.answered}
      />
      <h1 className="text-2xl font-bold">{quest.alias}</h1>
      <p aria-live="polite" className={`mt-1 ${mutedClass}`}>
        {quest.answered} of {ION_COUNT} answered
      </p>
      <div
        aria-hidden="true"
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15"
      >
        <div
          className="h-full rounded-full bg-foreground"
          style={{ width: `${(quest.answered / ION_COUNT) * 100}%` }}
        />
      </div>

      {/* Always here, so screen readers hear the result when it arrives. */}
      <p aria-live="polite" className="sr-only">
        {STATUS[quest.stage]}
      </p>
      {quest.stage !== "open" && (
        <section className="mt-6 rounded-2xl border-2 border-foreground p-5">
          <h2 className="text-xl font-bold">
            {quest.stage === "matched"
              ? "You both said yes."
              : "Fourteen questions. Done."}
          </h2>
          <Outcome quest={quest} />
        </section>
      )}
      {waiting && quest.myMove && (
        <section className="mt-6 rounded-2xl border-2 border-foreground p-5">
          <p className={`text-sm ${mutedClass}`}>
            {quest.alias} asks · Question {waiting.ordinal}
          </p>
          <h2 className="mt-1 mb-4 text-xl font-bold wrap-anywhere">
            {waiting.question}
          </h2>
          <AnswerBox
            userId={viewer.userId}
            questId={quest.id}
            ordinal={waiting.ordinal}
            kind="answer"
          />
          {waiting.ordinal < ION_COUNT && (
            <p className={`mt-3 text-sm ${mutedClass}`}>
              Your next question goes to them with your answer.
            </p>
          )}
        </section>
      )}
      {waiting && !quest.myMove && (
        <section className="mt-6 rounded-2xl border border-dashed border-black/20 p-5 dark:border-white/20">
          <p className={`text-sm ${mutedClass}`}>
            You asked · Question {waiting.ordinal}
          </p>
          <h2 className="mt-1 font-medium wrap-anywhere">{waiting.question}</h2>
          <p className={`mt-2 ${mutedClass}`}>
            It&apos;s their move. There&apos;s no rush on either side.
          </p>
        </section>
      )}

      {answered.length > 0 && (
        <ol className="mt-8 space-y-4">
          {answered.map((ion) => (
            <AnsweredIon key={ion.ordinal} quest={quest} ion={ion} />
          ))}
        </ol>
      )}
      <div className="mt-10 border-t border-black/10 pt-4 dark:border-white/10">
        <Leave
          userId={viewer.userId}
          questId={quest.id}
          leave={
            quest.stage === "matched"
              ? "remove"
              : quest.canPass
                ? "pass"
                : "end"
          }
        />
      </div>
    </main>
  );
}

const STATUS: Record<QuestView["stage"], string> = {
  open: "",
  choose: "All fourteen questions are answered. Time to choose.",
  chosen: "Your answer is sealed.",
  matched: "You both said yes.",
  closed: "No shared connection this time.",
};

function Outcome({ quest }: { quest: QuestView }) {
  switch (quest.stage) {
    case "choose":
      return <Choose questId={quest.id} alias={quest.alias} />;
    case "chosen":
      return (
        <p className={`mt-2 ${mutedClass}`}>
          Your answer is sealed. When {quest.alias} has chosen too, you&apos;ll
          both see the result here. Until then, you can keep talking in any
          question below.
        </p>
      );
    case "matched":
      return (
        <>
          <p className={`mt-2 ${mutedClass}`}>
            Time to meet the person behind the answers.
          </p>
          <Link
            href={`/connections/${quest.connectionId}`}
            className={`${primaryButtonClass} mt-4`}
          >
            Meet {quest.alias}
          </Link>
        </>
      );
    case "closed":
      return (
        <p className={`mt-2 ${mutedClass}`}>
          No shared connection this time. Thank you for fourteen great
          questions. You can read this until 30 days after you finished.
        </p>
      );
    default:
      return null;
  }
}

function AnsweredIon({
  quest,
  ion,
}: {
  quest: QuestView;
  ion: QuestView["ions"][number];
}) {
  return (
    <li className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
      <p className={`text-sm ${mutedClass}`}>
        {ion.askedByMe ? "You asked" : `${quest.alias} asked`} · Question{" "}
        {ion.ordinal}
      </p>
      <h2 className="mt-1 font-medium wrap-anywhere">{ion.question}</h2>
      <p className={`mt-3 text-sm ${mutedClass}`}>
        {ion.askedByMe ? `${quest.alias} answered` : "You answered"}
      </p>
      <p className="line-clamp-6 whitespace-pre-wrap wrap-anywhere">
        {ion.answer}
      </p>
      <Link
        href={`/quests/${quest.id}/${ion.ordinal}`}
        aria-label={`Open question ${ion.ordinal}`}
        className="mt-2 inline-flex min-h-11 items-center font-medium underline underline-offset-4"
      >
        {ion.replies === 0
          ? canReply(quest)
            ? "Reply"
            : "Open"
          : `${ion.replies} ${ion.replies === 1 ? "reply" : "replies"}`}
        {ion.unread > 0 && ` · ${ion.unread} new`}
      </Link>
    </li>
  );
}
