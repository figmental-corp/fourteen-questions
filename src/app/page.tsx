import { Show, SignUpButton } from "@clerk/nextjs";
import Link from "next/link";

// Copy ported from the 2024 landing page ("Ask & Answer → Gradual Reveal → Connect"),
// updated for the 2026 decisions (all 7 questions up front, platonic-first, meetups).
const steps = [
  {
    title: "Ask & Answer",
    body: "Write the 7 questions you'd ask to really get to know someone. Answer the first question of people who are looking for the same thing, and they'll answer yours.",
  },
  {
    title: "Gradual Reveal",
    body: "Trade all fourteen questions, one at a time, with room to talk in between. No photos, no names, no swiping until you've both answered all 14.",
  },
  {
    title: "Connect",
    body: "Then you each choose, privately: penpals, activity partners or friends. If you match, you see each other's profile, and when you live close enough we suggest a place to meet.",
  },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center px-4">
      <section className="w-full max-w-3xl py-16 text-center md:py-24">
        <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
          Get to know someone before you know who they are.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-black/60 dark:text-white/60">
          Fourteen Questions is a slow, question-led way to make a new friend.
          It starts with curiosity, not pictures and profiles.
        </p>
        <div className="mt-8">
          <Show when="signed-out">
            <SignUpButton>
              <button
                type="button"
                className="rounded-full bg-foreground px-6 py-3 font-medium text-background"
              >
                Get started
              </button>
            </SignUpButton>
          </Show>
          <Show when="signed-in">
            <Link
              href="/deck"
              className="rounded-full bg-foreground px-6 py-3 font-medium text-background"
            >
              Go to your deck
            </Link>
          </Show>
        </div>
      </section>
      <section className="grid w-full max-w-5xl gap-8 pb-24 md:grid-cols-3">
        {steps.map((step, i) => (
          <div key={step.title} className="text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-foreground text-xl font-bold text-background">
              {i + 1}
            </div>
            <h2 className="mb-2 text-xl font-bold">{step.title}</h2>
            <p className="text-sm text-black/60 dark:text-white/60">
              {step.body}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
