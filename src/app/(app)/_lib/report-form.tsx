"use client";

import { useId, useState } from "react";
import {
  errorClass,
  failureMessage,
  inputClass,
  mutedClass,
  NETWORK_MESSAGE,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import {
  REPORT_DETAILS_MAX,
  REPORT_REASON_KEYS,
  REPORT_REASONS,
  type ReportReason,
} from "~/lib/quest";
import type { ActionResult } from "~/server/actions/action";

/** Picks a reason, optionally adds detail, and sends. */
export function ReportForm({
  explanation,
  send,
  onSent,
  onCancel,
}: {
  explanation: string;
  send: (report: {
    reason: ReportReason;
    details?: string;
  }) => Promise<ActionResult<unknown>>;
  onSent?: () => void;
  onCancel: () => void;
}) {
  const detailsId = useId();
  const groupId = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!reason) {
      setError("Choose what's wrong.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      const result = await send({ reason, details });
      if (result.ok) onSent?.();
      else setError(failureMessage(result, "details"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  return (
    <form
      method="post"
      onSubmit={submit}
      noValidate
      data-hold-refresh
      className="text-left"
    >
      <fieldset>
        <legend className="font-medium">What&apos;s wrong?</legend>
        <p className={`mt-1 text-sm ${mutedClass}`}>{explanation}</p>
        <div className="mt-2">
          {REPORT_REASON_KEYS.map((key) => (
            <label key={key} className="flex min-h-11 items-center gap-3">
              <input
                type="radio"
                name={groupId}
                value={key}
                checked={reason === key}
                onChange={() => {
                  setReason(key);
                  setError(null);
                }}
                className="size-5"
              />
              {REPORT_REASONS[key]}
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor={detailsId} className="mt-2 block font-medium">
        Anything else?{" "}
        <span className={`font-normal ${mutedClass}`}>Optional</span>
      </label>
      <textarea
        id={detailsId}
        autoComplete="off"
        maxLength={REPORT_DETAILS_MAX}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        className={`${inputClass} mt-1 min-h-20 py-2`}
      />
      {error && (
        <p role="alert" className={`mt-1 ${errorClass}`}>
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className={secondaryButtonClass}
        >
          {pending ? "Sending…" : "Send report"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onCancel}
          className="min-h-11 min-w-11 font-medium underline underline-offset-4"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
