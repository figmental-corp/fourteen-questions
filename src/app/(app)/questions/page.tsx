import type { Metadata } from "next";
import Link from "next/link";
import { errorClass, mutedClass } from "~/app/onboarding/_lib/messages";
import { REVIEW_REASONS } from "~/lib/review";
import { db } from "~/server/db";
import { myQuestions } from "~/server/services/review";
import { requireMember } from "../_member";

export const metadata: Metadata = {
  title: "My questions · Fourteen Questions",
};

export default async function MyQuestionsPage() {
  const viewer = await requireMember();
  const mine = await myQuestions(db(), viewer.userId);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">My questions</h1>
      <p className={`mt-2 ${mutedClass}`}>
        Change these whenever you like. New wording is for new people. Anyone
        you&apos;ve already been shown, or started talking to, gets the
        questions you had then.
      </p>
      <ol className="mt-6 divide-y divide-black/10 border-y border-black/10 dark:divide-white/10 dark:border-white/10">
        {mine.map(({ position, text, reason }) => (
          <li key={position} className="flex items-start gap-4 py-4">
            <div className="min-w-0 flex-1">
              <p className={`text-sm ${mutedClass}`}>Question {position}</p>
              <p className="mt-1 wrap-anywhere">{text}</p>
              {reason && (
                <p className={`mt-1 ${errorClass}`}>
                  Needs a change. {REVIEW_REASONS[reason]}
                </p>
              )}
            </div>
            <Link
              href={`/questions/${position}`}
              aria-label={`Edit question ${position}`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center font-medium underline underline-offset-4"
            >
              Edit
            </Link>
          </li>
        ))}
      </ol>
      <Link
        href="/deck"
        className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Back to your deck
      </Link>
    </main>
  );
}
