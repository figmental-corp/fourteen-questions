import Link from "next/link";
import { requireStep } from "../_lib/guard";
import { DeckButton } from "./deck-button";

export const metadata = { title: "You're ready · Fourteen Questions" };

const linkClass =
  "inline-flex min-h-11 items-center font-medium underline underline-offset-4";

export default async function DonePage() {
  await requireStep("done");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center p-4">
      <h1 className="text-2xl font-bold">You&apos;re ready</h1>
      <p className="mt-2 text-black/60 dark:text-white/60">
        Thank you for putting this much care in. Your questions are saved, and
        your profile stays private.
      </p>
      <div className="mt-6">
        <DeckButton />
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 text-sm">
        <Link
          href="/onboarding/questions/1"
          prefetch={false}
          className={linkClass}
        >
          Review the questions
        </Link>
        <Link href="/onboarding/profile" prefetch={false} className={linkClass}>
          Review your profile
        </Link>
      </div>
    </main>
  );
}
