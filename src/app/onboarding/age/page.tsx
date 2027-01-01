import { requireStep } from "../_lib/guard";
import { AgeForm } from "./age-form";

export const metadata = { title: "Your age · Fourteen Questions" };

export default async function AgePage() {
  const viewer = await requireStep("age");
  // Only whether a birth date is saved goes to the browser, never the date.
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center p-4">
      <p className="text-sm text-black/60 dark:text-white/60">Setup</p>
      <h1 className="mt-1 text-2xl font-bold">How old are you?</h1>
      <AgeForm confirmed={viewer.birthDate !== null} />
    </main>
  );
}
