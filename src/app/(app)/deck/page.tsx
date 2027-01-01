export default function DeckPage() {
  // M2.5 builds the real deck. Reaching this page means auth + onboarding gate work.
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4 text-center">
      <h1 className="text-2xl font-bold">Your deck</h1>
      <p className="mt-2 text-black/60 dark:text-white/60">
        You&apos;re all set. We&apos;re still building your deck, so check back
        soon.
      </p>
    </main>
  );
}
