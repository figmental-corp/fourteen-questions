"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { submitZip } from "~/server/actions/onboarding";
import {
  errorClass,
  failureMessage,
  inputClass,
  NETWORK_MESSAGE,
  primaryButtonClass,
  secondaryButtonClass,
} from "../_lib/messages";

export function ZipForm({ initialZip }: { initialZip: string }) {
  const router = useRouter();
  const inputId = useId();
  const helpId = useId();
  const errorId = useId();
  const [zip, setZip] = useState(initialZip);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const result = await submitZip({ zip });
      if (result.ok) {
        // Stay disabled while the next page loads.
        router.push("/onboarding");
        return;
      }
      if (result.error === "conflict" || result.error === "forbidden") {
        router.push("/onboarding");
        return;
      }
      setError(failureMessage(result, "zip"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  return (
    <form method="post" onSubmit={save} noValidate className="mt-4">
      <label htmlFor={inputId} className="block text-sm font-medium">
        Zip code
      </label>
      {/* No name attribute: the value must never be able to reach a URL. */}
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        autoComplete="postal-code"
        required
        value={zip}
        onChange={(e) => setZip(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${helpId} ${errorId}` : helpId}
        className={`${inputClass} mt-1`}
      />
      <p id={helpId} className="mt-2 text-sm text-black/60 dark:text-white/60">
        We never show your zip to anyone. We use it to suggest places to meet
        when you and a match live close enough.
      </p>
      {error && (
        <p id={errorId} role="alert" className={`mt-2 ${errorClass}`}>
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="submit" className={primaryButtonClass} disabled={pending}>
          Continue
        </button>
        <Link href="/onboarding/age" className={secondaryButtonClass}>
          Back
        </Link>
      </div>
    </form>
  );
}
