import type { Metadata } from "next";
import Link from "next/link";
import {
  mutedClass,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { ION_COUNT } from "~/lib/quest";
import { db } from "~/server/db";
import { listQuests, type QuestSummary } from "~/server/services/quests";
import { AutoRefresh } from "../_lib/auto-refresh";
import { requireMember } from "../_member";

export const metadata: Metadata = { title: "Your quests · Fourteen Questions" };

const SECTIONS = [
  { key: "yours", title: "Your move" },
  { key: "choose", title: "Time to choose" },
  { key: "theirs", title: "Their move" },
  { key: "connected", title: "Connected" },
  { key: "closed", title: "Finished" },
] as const;

export default async function QuestsPage() {
  const viewer = await requireMember();
  const { quests, ended } = await listQuests(db(), viewer.userId);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <AutoRefresh />
      <h1 className="text-2xl font-bold">Your quests</h1>
      {quests.length === 0 && (
        <div className="mt-4">
          <p className={mutedClass}>
            A quest is a conversation through fourteen questions: seven of yours
            and seven of theirs. Answer a question in your deck to start one.
          </p>
          <Link href="/deck" className={`${secondaryButtonClass} mt-4`}>
            Go to your deck
          </Link>
        </div>
      )}
      {SECTIONS.map(({ key, title }) => {
        const inSection = quests.filter((q) => q.section === key);
        return inSection.length === 0 ? null : (
          <section key={key} className="mt-6">
            <h2 className="font-semibold">{title}</h2>
            <ul className="mt-2 space-y-2">
              {inSection.map((quest) => (
                <QuestRow key={quest.id} quest={quest} />
              ))}
            </ul>
          </section>
        );
      })}
      {ended.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold">Ended</h2>
          <ul className={`mt-2 space-y-1 ${mutedClass}`}>
            {ended.map(({ id, alias }) => (
              <li key={id}>
                Your quest with {alias} has ended. Thank you for sharing.{" "}
                <Link
                  href={`/quests/${id}`}
                  aria-label={`Report a problem with ${alias}`}
                  className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4"
                >
                  Report a problem
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function QuestRow({ quest }: { quest: QuestSummary }) {
  return (
    <li>
      <Link
        href={`/quests/${quest.id}`}
        className="flex min-h-14 items-center justify-between gap-4 rounded-xl border border-black/10 px-4 py-3 hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/10"
      >
        <span>
          <span className="font-medium">{quest.alias}</span>
          {quest.quiet && (
            <span className={`ml-2 text-sm ${mutedClass}`}>
              Quiet for a while
            </span>
          )}
        </span>
        <span className={`flex items-center gap-3 text-sm ${mutedClass}`}>
          {quest.unread > 0 && (
            <span className="rounded-full bg-foreground px-2 py-0.5 font-medium text-background">
              {quest.unread} new
            </span>
          )}
          <span>
            {quest.answered}
            <span aria-hidden="true">/</span>
            <span className="sr-only"> of </span>
            {ION_COUNT}
          </span>
        </span>
      </Link>
    </li>
  );
}
