import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import {
  mutedClass,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { describeTypes } from "~/lib/reveal";
import { db } from "~/server/db";
import { getConnection } from "~/server/services/reveal";
import { AutoRefresh } from "../../_lib/auto-refresh";
import { PhotoReveal } from "../../_lib/photo-reveal";
import { requireMember } from "../../_member";
import { Leave } from "../../quests/[questId]/leave";
import { ContactForm } from "./contact-form";

// No name here: titles end up in browser history.
export const metadata: Metadata = { title: "Connection · Fourteen Questions" };

export default async function ConnectionPage({
  params,
}: PageProps<"/connections/[connectionId]">) {
  const viewer = await requireMember();
  const id = z.uuid().safeParse((await params).connectionId);
  const connection = id.success
    ? await getConnection(db(), viewer.userId, id.data)
    : null;
  // The same words for one that ended and one that was never theirs.
  if (!connection) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center p-4 text-center">
        <h1 className="text-2xl font-bold">This connection has ended</h1>
        <p className={`mt-2 max-w-sm ${mutedClass}`}>
          If something was wrong, you can still report it from your quests.
        </p>
        <Link href="/quests" className={`${secondaryButtonClass} mt-4`}>
          Go to your quests
        </Link>
      </main>
    );
  }
  const { person } = connection;
  const facts = [person.age, person.pronouns, person.city].filter(Boolean);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <AutoRefresh />
      <p className={mutedClass}>
        You both chose: {describeTypes(connection.types)}
      </p>
      <h1 className="mt-1 text-3xl font-bold wrap-anywhere">
        {person.firstName}
      </h1>
      <p className="mt-1 wrap-anywhere">{facts.join(" · ")}</p>
      {person.hasPhoto && (
        <div className="mt-4">
          <PhotoReveal
            src={`/connections/${connection.id}/photo`}
            alt={person.firstName}
          />
        </div>
      )}
      {person.bio && (
        <p className="mt-4 whitespace-pre-wrap wrap-anywhere">{person.bio}</p>
      )}
      {person.interests.length > 0 && (
        <p className="mt-4">
          <span className={mutedClass}>Into: </span>
          {person.interests.join(", ")}
        </p>
      )}
      <p className={`mt-4 text-sm ${mutedClass}`}>
        People enter their own age and photo. We don&apos;t check them.
      </p>

      <section className="mt-8 rounded-2xl border border-black/10 p-5 dark:border-white/10">
        <h2 className="text-xl font-bold">Keep in touch</h2>
        <p className={`mt-1 ${mutedClass}`}>
          From here you talk wherever suits you both.
        </p>
        <h3 className="mt-4 font-medium">How to reach {person.firstName}</h3>
        <p aria-live="polite" className="whitespace-pre-wrap wrap-anywhere">
          {connection.theirContact ?? (
            <span className={mutedClass}>
              They haven&apos;t shared this yet.
            </span>
          )}
        </p>
        <ContactForm
          connectionId={connection.id}
          firstName={person.firstName}
          saved={connection.myContact}
        />
      </section>

      <section className="mt-6 rounded-2xl bg-black/5 p-5 dark:bg-white/10">
        <h2 className="font-semibold">If you meet</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Meet somewhere public, and get there on your own.</li>
          <li>Tell a friend where you&apos;ll be.</li>
          <li>Never send money to someone you haven&apos;t met.</li>
          <li>If something feels wrong, leave, and report it below.</li>
        </ul>
      </section>

      <Link
        href={`/quests/${connection.questId}`}
        className="mt-6 inline-flex min-h-11 items-center font-medium underline underline-offset-4"
      >
        Read your fourteen questions again
      </Link>
      <div className="mt-4 border-t border-black/10 pt-4 dark:border-white/10">
        <Leave
          userId={viewer.userId}
          questId={connection.questId}
          leave="remove"
        />
      </div>
    </main>
  );
}
