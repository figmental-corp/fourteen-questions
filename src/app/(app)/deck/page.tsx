import type { Metadata } from "next";
import Link from "next/link";
import {
  mutedClass,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { MAX_OPEN_QUESTS } from "~/lib/quest";
import { db } from "~/server/db";
import { nextCard } from "~/server/services/deck";
import { isFull } from "~/server/services/quests";
import { myQuestions } from "~/server/services/review";
import { requireMember } from "../_member";
import { DeckCard } from "./deck-card";

export const metadata: Metadata = { title: "Your deck · Fourteen Questions" };

export default async function DeckPage() {
  const viewer = await requireMember();
  const mine = await myQuestions(db(), viewer.userId);
  const toFix = mine.filter((q) => q.reason).length;
  const full = await isFull(db(), viewer.userId);
  const card = toFix > 0 || full ? null : await nextCard(db(), viewer.userId);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">Your deck</h1>
      {/* Tells screen readers about the next card after a skip. */}
      <p aria-live="polite" className="sr-only">
        {card ? `Question: ${card.text}` : "No card to show."}
      </p>
      {toFix > 0 ? (
        <Notice
          text={`${toFix === 1 ? "One of your questions needs" : `${toFix} of your questions need`} a change before you can meet anyone new.`}
          href="/questions"
          link="See what to change"
        />
      ) : full ? (
        <Notice
          text={`You have ${MAX_OPEN_QUESTS} conversations open, which is the most at once. Finish or end one to meet someone new.`}
          href="/quests"
          link="Go to your quests"
        />
      ) : card ? (
        <DeckCard
          key={card.id}
          id={card.id}
          text={card.text}
          userId={viewer.userId}
        />
      ) : (
        <Notice
          text="That's everyone for today. New people and questions appear as they join, so check back tomorrow."
          href="/quests"
          link="Go to your quests"
        />
      )}
    </main>
  );
}

function Notice({
  text,
  href,
  link,
}: {
  text: string;
  href: "/questions" | "/quests";
  link: string;
}) {
  return (
    <div className="mt-6 text-center">
      <p className={mutedClass}>{text}</p>
      <Link href={href} className={`${secondaryButtonClass} mt-4`}>
        {link}
      </Link>
    </div>
  );
}
