"use client";

import { useState } from "react";
import {
  errorClass,
  failureMessage,
  mutedClass,
  NETWORK_MESSAGE,
  primaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import {
  CONNECTION_TYPE_KEYS,
  CONNECTION_TYPES,
  type ConnectionType,
} from "~/lib/reveal";
import { submitChoices } from "~/server/actions/reveal";

/** The private choice after fourteen questions. */
export function Choose({ questId, alias }: { questId: string; alias: string }) {
  const [choices, setChoices] = useState<ConnectionType[]>([]);
  const [none, setNone] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (choices.length === 0 && !none) {
      setError("Choose at least one, or None.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await submitChoices({ questId, choices });
      if (!result.ok) setError(failureMessage(result, "choices"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  const row = "flex min-h-14 items-center gap-4 py-2";
  return (
    <form method="post" onSubmit={submit} noValidate className="mt-4">
      <fieldset disabled={pending}>
        <legend className="font-medium">
          How would you like to keep in touch with {alias}?
        </legend>
        <p className={`mt-1 text-sm ${mutedClass}`}>
          Choose as many as you like. You&apos;ll each only learn what you{" "}
          <strong>both</strong> chose. If you share one, you&apos;ll see each
          other&apos;s first name, age, town, photo and profile. You may live
          far apart.
        </p>
        <div className="mt-2">
          {CONNECTION_TYPE_KEYS.map((type) => (
            <label key={type} className={row}>
              <input
                type="checkbox"
                checked={choices.includes(type)}
                onChange={(e) => {
                  setChoices(
                    e.target.checked
                      ? [...choices, type]
                      : choices.filter((c) => c !== type),
                  );
                  setNone(false);
                  setError(null);
                }}
                className="size-5 shrink-0"
              />
              <span>
                {CONNECTION_TYPES[type].label}
                <span className={`block text-sm ${mutedClass}`}>
                  {CONNECTION_TYPES[type].about}
                </span>
              </span>
            </label>
          ))}
          <label className={row}>
            <input
              type="checkbox"
              checked={none}
              onChange={(e) => {
                setNone(e.target.checked);
                if (e.target.checked) setChoices([]);
                setError(null);
              }}
              className="size-5 shrink-0"
            />
            <span>
              None
              <span className={`block text-sm ${mutedClass}`}>
                This was lovely as it was.
              </span>
            </span>
          </label>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className={`mt-1 ${errorClass}`}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`${primaryButtonClass} mt-3`}
      >
        {pending ? "Sealing…" : "Seal my answer"}
      </button>
      <p className={`mt-2 text-sm ${mutedClass}`}>
        Once sealed, it can&apos;t be changed.
      </p>
    </form>
  );
}
