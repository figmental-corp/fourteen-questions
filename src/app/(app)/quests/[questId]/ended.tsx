import Link from "next/link";
import { secondaryButtonClass } from "~/app/onboarding/_lib/messages";

/** For a quest that has ended, and equally one that never was or isn't theirs. */
export function Ended() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4 text-center">
      <h1 className="text-2xl font-bold">This quest has ended</h1>
      <Link href="/quests" className={`${secondaryButtonClass} mt-4`}>
        Back to your quests
      </Link>
    </main>
  );
}
