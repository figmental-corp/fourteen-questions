import Link from "next/link";
import { secondaryButtonClass } from "~/app/onboarding/_lib/messages";
import { db } from "~/server/db";
import { canReportEnded } from "~/server/services/quests";
import { AfterEnd } from "./after-end";

/** For a quest that has ended, and equally one that never was or isn't theirs. */
export async function Ended({
  userId,
  questId,
}: {
  userId: string;
  questId: string;
}) {
  const canReport = await canReportEnded(db(), userId, questId);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center p-4 text-center">
      <h1 className="text-2xl font-bold">This quest has ended</h1>
      <Link href="/quests" className={`${secondaryButtonClass} mt-4`}>
        Back to your quests
      </Link>
      <AfterEnd userId={userId} questId={questId} canReport={canReport} />
    </main>
  );
}
