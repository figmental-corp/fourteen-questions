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
import { cleanLine } from "~/lib/profile";
import { CONTACT_MAX } from "~/lib/reveal";
import { submitContact } from "~/server/actions/reveal";

/** What is typed stays put when the page refreshes around it. */
export function ContactForm({
  connectionId,
  firstName,
  saved,
}: {
  connectionId: string;
  firstName: string;
  saved: string | null;
}) {
  const fieldId = useId();
  const hintId = useId();
  const [text, setText] = useState(saved ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!saved && !text.trim()) {
      setError("Write how to reach you first.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await submitContact({ connectionId, contact: text });
      if (result.ok) setText(cleanLine(text));
      else setError(failureMessage(result, "contact"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="mt-5">
      <label htmlFor={fieldId} className="font-medium">
        How {firstName} can reach you
      </label>
      <p id={hintId} className={`text-sm ${mutedClass}`}>
        A phone number, email or username. Only {firstName} will see it.
      </p>
      {/* No name attribute: this must never be able to reach a URL. */}
      <input
        id={fieldId}
        type="text"
        autoComplete="off"
        maxLength={CONTACT_MAX}
        value={text}
        readOnly={pending}
        aria-describedby={hintId}
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
        className={`${inputClass} mt-2`}
      />
      {error && (
        <p role="alert" className={`mt-1 ${errorClass}`}>
          {error}
        </p>
      )}
      <div className="mt-3 flex items-center gap-4">
        <button
          type="submit"
          disabled={pending || text === (saved ?? "")}
          className={secondaryButtonClass}
        >
          {pending ? "Saving…" : saved ? "Save change" : "Share it"}
        </button>
        <output className={`text-sm ${mutedClass}`}>
          {saved && text === saved && !pending ? "Shared" : ""}
        </output>
      </div>
    </form>
  );
}
