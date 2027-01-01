import Link from "next/link";
import { secondaryButtonClass } from "~/app/onboarding/_lib/messages";
import { db } from "~/server/db";
import { myQuestions } from "~/server/services/review";
import { requireMember } from "../_member";

export default async function DeckPage() {
  const viewer = await requireMember();
  const mine = await myQuestions(db(), viewer.userId);
  const toFix = mine.filter((q) => q.reason).length;

  // M2.5 builds the real deck.
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4 text-center">
      <h1 className="text-2xl font-bold">Your deck</h1>
      <p className="mt-2 text-black/60 dark:text-white/60">
        You&apos;re all set. We&apos;re still building your deck, so check back
        soon.
      </p>
      {toFix > 0 && (
        <p className="mt-6 font-medium">
          {toFix === 1
            ? "One of your questions needs a change."
            : `${toFix} of your questions need a change.`}
        </p>
      )}
      <Link href="/questions" className={`${secondaryButtonClass} mt-4`}>
        {toFix > 0 ? "See what to change" : "My questions"}
      </Link>
    </main>
  );
}
