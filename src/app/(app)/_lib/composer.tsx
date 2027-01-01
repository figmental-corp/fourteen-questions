"use client";

import { type ReactNode, useId, useRef, useState } from "react";
import {
  errorClass,
  failureMessage,
  inputClass,
  mutedClass,
  NETWORK_MESSAGE,
  primaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { useDraft } from "~/app/onboarding/_lib/use-draft";
import {
  cleanMessage,
  MESSAGE_MAX,
  messageLength,
  messageProblem,
} from "~/lib/message-rules";
import type { ActionResult } from "~/server/actions/action";

const EMPTY = { text: "", libraryId: null };
/** The counter stays out of the way until it matters. */
const SHOW_COUNTER_FROM = MESSAGE_MAX - 200;

/**
 * A box for an answer or a reply. What's typed is kept on this device until it
 * is sent, so nothing is lost by leaving or by a failed send.
 * Render with key={slot}, so text never carries over to another box.
 */
export function Composer({
  userId,
  slot,
  label,
  sendLabel,
  send,
  onSent,
  children,
}: {
  userId: string;
  /** Names the draft, for example "card:2027-01-01.1". */
  slot: string;
  label: string;
  sendLabel: string;
  send: (body: string) => Promise<ActionResult<unknown>>;
  /** Called with the action's data. Must be quick; the box stays locked meanwhile. */
  onSent?: (data: unknown) => void;
  /** More buttons, next to Send. */
  children?: ReactNode;
}) {
  const fieldId = useId();
  const errorId = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const { draft, ready, update, clearStored } = useDraft({
    userId,
    slot,
    saved: EMPTY,
    fieldId,
    fieldRef,
    clean: cleanMessage,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const length = messageLength(draft.text);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending || !ready) return;
    const problem = messageProblem(draft.text);
    if (problem) {
      setError(problem);
      fieldRef.current?.focus();
      return;
    }
    setError(null);
    setPending(true);
    try {
      const result = await send(draft.text);
      if (result.ok) {
        clearStored();
        update(EMPTY);
        onSent?.(result.data);
      } else {
        setError(
          result.error === "not_found"
            ? "This isn't available any more."
            : result.error === "conflict" && result.message === "conflict"
              ? "Something changed since you opened this page. Reload it to see the latest."
              : failureMessage(result, "body"),
        );
      }
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  const boxClass = `${inputClass} col-start-1 row-start-1 min-h-24 max-h-[60vh] py-3 leading-relaxed`;
  return (
    <form method="post" onSubmit={submit} noValidate>
      <label htmlFor={fieldId} className="font-medium">
        {label}
      </label>
      {/* The hidden copy sets the height, so the box grows with its text. */}
      <div className="mt-2 grid">
        <div
          aria-hidden="true"
          className={`${boxClass} invisible overflow-hidden whitespace-pre-wrap wrap-anywhere`}
        >
          {`${draft.text} `}
        </div>
        {/* No name attribute: the text must never be able to reach a URL. */}
        <textarea
          id={fieldId}
          ref={fieldRef}
          autoComplete="off"
          value={draft.text}
          readOnly={pending}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            update({ text: e.target.value, libraryId: null });
            setError(null);
          }}
          className={`${boxClass} resize-none wrap-anywhere`}
        />
      </div>
      {length >= SHOW_COUNTER_FROM && (
        <p
          className={`mt-1 text-right text-sm tabular-nums ${length > MESSAGE_MAX ? errorClass : mutedClass}`}
        >
          {length}/{MESSAGE_MAX}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className={`mt-1 ${errorClass}`}>
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending || !ready}
          className={primaryButtonClass}
        >
          {pending ? "Sending…" : sendLabel}
        </button>
        {children}
      </div>
    </form>
  );
}
