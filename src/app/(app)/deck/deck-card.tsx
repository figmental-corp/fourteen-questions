"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  errorClass,
  failureMessage,
  mutedClass,
  NETWORK_MESSAGE,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { forgetDrafts } from "~/app/onboarding/_lib/use-draft";
import type { ActionResult } from "~/server/actions/action";
import {
  submitCardAnswer,
  submitCardReport,
  submitHide,
  submitSkip,
} from "~/server/actions/deck";
import { Composer } from "../_lib/composer";
import { ReportForm } from "../_lib/report-form";

const linkClass =
  "min-h-11 min-w-11 text-sm font-medium underline underline-offset-4 disabled:opacity-50";

/** Render with key={id}, so nothing carries over to the next card. */
export function DeckCard({
  id,
  text,
  userId,
}: {
  id: string;
  text: string;
  userId: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<"hide" | "report" | null>(null);

  async function run(act: () => Promise<ActionResult<unknown>>) {
    setPending(true);
    setError(null);
    try {
      const result = await act();
      // The card was already dealt with, perhaps in another tab.
      if (result.ok) forgetDrafts(userId, id);
      else if (result.error === "not_found") router.refresh();
      else setError(failureMessage(result, "card"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  return (
    <article className="mt-6 rounded-2xl border border-black/10 p-5 dark:border-white/10">
      <p className={`text-sm ${mutedClass}`}>Someone asks</p>
      <h2 className="mt-1 text-2xl font-bold wrap-anywhere">{text}</h2>
      <div className="mt-6">
        <Composer
          userId={userId}
          slot={`card:${id}`}
          label="Your answer"
          sendLabel="Send answer"
          send={(body) => submitCardAnswer({ card: id, body })}
          onSent={(data) =>
            router.push(`/quests/${(data as { questId: string }).questId}`)
          }
        >
          <button
            type="button"
            disabled={pending}
            className={secondaryButtonClass}
            onClick={() => run(() => submitSkip({ card: id }))}
          >
            Skip for now
          </button>
        </Composer>
        <p className={`mt-3 text-sm ${mutedClass}`}>
          Answering starts a conversation. They&apos;ll see your answer and your
          first question, but not who you are.
        </p>
      </div>
      <div className="mt-4 border-t border-black/10 pt-2 dark:border-white/10">
        {asking === "report" ? (
          <ReportForm
            explanation="We'll look at the question, and you won't be shown this person again. They won't be told."
            send={(report) => submitCardReport({ card: id, ...report })}
            onSent={() => forgetDrafts(userId, id)}
            onCancel={() => setAsking(null)}
          />
        ) : asking === "hide" ? (
          <div className="flex flex-wrap items-center gap-x-4">
            <p>Never show you two to each other?</p>
            <button
              type="button"
              disabled={pending}
              className={linkClass}
              onClick={() => run(() => submitHide({ card: id }))}
            >
              Yes, hide them
            </button>
            <button
              type="button"
              disabled={pending}
              className={linkClass}
              onClick={() => setAsking(null)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex gap-4">
            <button
              type="button"
              disabled={pending}
              className={linkClass}
              onClick={() => setAsking("hide")}
            >
              Hide this person
            </button>
            <button
              type="button"
              disabled={pending}
              className={linkClass}
              onClick={() => setAsking("report")}
            >
              Report
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className={errorClass}>
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
