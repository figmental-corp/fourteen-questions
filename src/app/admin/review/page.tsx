import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { mutedClass } from "~/app/onboarding/_lib/messages";
import { isAdmin } from "~/server/admin";
import { db } from "~/server/db";
import { reviewQueue } from "~/server/services/review";
import { NextBatch } from "./next-batch";
import { ReviewCard } from "./review-card";

export const metadata: Metadata = { title: "Review · Fourteen Questions" };

export default async function ReviewPage() {
  // "Not found" rather than "not allowed", so the page isn't advertised.
  if (!(await isAdmin())) notFound();
  const { items, total } = await reviewQueue(db());

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">Questions to review</h1>
      <p className={`mt-2 ${mutedClass}`}>
        {total === 0
          ? "Nothing to review right now."
          : `${total} waiting, oldest first. Nobody else sees a question until it's approved.`}
      </p>
      <ul className="mt-6 space-y-4">
        {items.map((item) => (
          <ReviewCard key={item.id} {...item} />
        ))}
      </ul>
      <NextBatch label={total === 0 ? "Check again" : "Load more"} />
    </main>
  );
}
