import type { Metadata } from "next";
import Link from "next/link";
import { mutedClass } from "~/app/onboarding/_lib/messages";
import { describeTypes } from "~/lib/reveal";
import { db } from "~/server/db";
import { listConnections } from "~/server/services/reveal";
import { requireMember } from "../_member";

export const metadata: Metadata = {
  title: "Your connections · Fourteen Questions",
};

export default async function ConnectionsPage() {
  const viewer = await requireMember();
  const people = await listConnections(db(), viewer.userId);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">Your connections</h1>
      {people.length === 0 && (
        <p className={`mt-4 ${mutedClass}`}>
          When you finish fourteen questions with someone and you both choose to
          keep in touch, you&apos;ll find them here.
        </p>
      )}
      <ul className="mt-6 space-y-2">
        {people.map((person) => (
          <li key={person.id}>
            <Link
              href={`/connections/${person.id}`}
              className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 rounded-xl border border-black/10 px-4 py-3 hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
            >
              <span className="font-medium wrap-anywhere">
                {person.firstName}
              </span>
              <span className={`text-sm ${mutedClass}`}>
                {describeTypes(person.types)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
