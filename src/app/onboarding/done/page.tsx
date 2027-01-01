import Link from "next/link";
import { requireStep } from "../_lib/guard";
import { secondaryButtonClass } from "../_lib/messages";

export const metadata = { title: "Fourteen Questions" };

export default async function DonePage() {
  await requireStep("done");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center p-4">
      <h1 className="text-2xl font-bold">That&apos;s saved</h1>
      <p className="mt-2 text-black/60 dark:text-white/60">
        Your seven questions are saved. Next is your private profile. We&apos;re
        still building that part, so check back soon.
      </p>
      <div className="mt-6">
        <Link
          href="/onboarding/questions/1"
          prefetch={false}
          className={secondaryButtonClass}
        >
          Review the questions
        </Link>
      </div>
    </main>
  );
}
