"use client";

import { useState } from "react";
import {
  errorClass,
  failureMessage,
  mutedClass,
  NETWORK_MESSAGE,
  primaryButtonClass,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { REASON_KEYS, REVIEW_REASONS, type ReviewReason } from "~/lib/review";
import { submitReview } from "~/server/actions/review";

type Review = Parameters<typeof submitReview>[0]["review"];

/** One question. After a decision the card stays, so a slip can be undone. */
export function ReviewCard({
  id,
  position,
  text,
}: {
  id: string;
  position: number;
  text: string;
}) {
  const [decided, setDecided] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(review: Review, outcome: string | null) {
    setPending(true);
    setError(null);
    try {
      const result = await submitReview({ questionId: id, review });
      if (result.ok) {
        setDecided(outcome);
        setChoosing(false);
      } else {
        setError(
          result.error === "conflict"
            ? "This question changed since you opened the page. Load more to see the latest."
            : failureMessage(result, "review"),
        );
      }
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  const askForChange = (reason: ReviewReason) =>
    send({ decision: "needs_edit", reason }, "Sent back for a change.");

  return (
    <li className="rounded-xl border border-black/10 p-4 dark:border-white/10">
      <p className={`text-sm ${mutedClass}`}>
        {position === 1
          ? "Question 1, the one everyone sees"
          : `Question ${position}`}
      </p>
      <p className="mt-1 text-lg wrap-anywhere">{text}</p>

      {decided ? (
        <div className="mt-3 flex items-center gap-3">
          <p>{decided}</p>
          <button
            type="button"
            disabled={pending}
            className="min-h-11 min-w-11 font-medium underline underline-offset-4 disabled:opacity-50"
            onClick={() => send({ decision: "undo" }, null)}
          >
            Undo
          </button>
        </div>
      ) : choosing ? (
        <fieldset className="mt-3">
          <legend className="font-medium">What should they fix?</legend>
          <div className="mt-2 flex flex-col items-start gap-2">
            {REASON_KEYS.map((reason) => (
              <button
                key={reason}
                type="button"
                disabled={pending}
                className="min-h-11 w-full rounded-lg border border-black/20 px-4 py-2 text-left disabled:opacity-50 dark:border-white/20"
                onClick={() => askForChange(reason)}
              >
                {REVIEW_REASONS[reason]}
              </button>
            ))}
            <button
              type="button"
              disabled={pending}
              className="min-h-11 min-w-11 font-medium underline underline-offset-4"
              onClick={() => setChoosing(false)}
            >
              Cancel
            </button>
          </div>
        </fieldset>
      ) : (
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            className={primaryButtonClass}
            onClick={() => send({ decision: "approve" }, "Marked as fine.")}
          >
            Looks fine
          </button>
          <button
            type="button"
            disabled={pending}
            className={secondaryButtonClass}
            onClick={() => setChoosing(true)}
          >
            Ask for a change
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={`mt-2 ${errorClass}`}>
          {error}
        </p>
      )}
    </li>
  );
}
