import { requireStep } from "../_lib/guard";

export const metadata = { title: "Fourteen Questions" };

export default async function DonePage() {
  await requireStep("done");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center p-4">
      <h1 className="text-2xl font-bold">That&apos;s saved</h1>
      <p className="mt-2 text-black/60 dark:text-white/60">
        That&apos;s everything for now. Next you&apos;ll write your seven
        questions. We&apos;re still building that part, so check back soon.
      </p>
    </main>
  );
}
