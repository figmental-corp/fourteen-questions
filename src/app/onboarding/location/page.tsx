import { requireStep } from "../_lib/guard";
import { ZipForm } from "./zip-form";

export const metadata = { title: "Your zip · Fourteen Questions" };

export default async function LocationPage() {
  const viewer = await requireStep("location");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center p-4">
      <p className="text-sm text-black/60 dark:text-white/60">Setup</p>
      <h1 className="mt-1 text-2xl font-bold">Where do you live?</h1>
      <ZipForm initialZip={viewer.zip ?? ""} />
    </main>
  );
}
