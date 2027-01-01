"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ageOn, isPlausibleBirthDate, todayPacific } from "~/lib/age";
import { submitBirthDate } from "~/server/actions/onboarding";
import {
  errorClass,
  failureMessage,
  inputClass,
  NETWORK_MESSAGE,
  primaryButtonClass,
  secondaryButtonClass,
} from "../_lib/messages";

export function AgeForm({ confirmed }: { confirmed: boolean }) {
  const router = useRouter();
  const inputId = useId();
  const errorId = useId();
  const questionRef = useRef<HTMLHeadingElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const refocusDate = useRef(false);
  const [birthDate, setBirthDate] = useState("");
  const [age, setAge] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (age !== null) questionRef.current?.focus();
    if (age === null && refocusDate.current) {
      refocusDate.current = false;
      dateRef.current?.focus();
    }
  }, [age]);

  if (confirmed) {
    return (
      <div className="mt-4">
        <p>You&apos;ve confirmed you&apos;re 18 or older.</p>
        <Link
          href="/onboarding/location"
          className={`${primaryButtonClass} mt-6`}
        >
          Continue
        </Link>
      </div>
    );
  }

  function check(e: React.FormEvent) {
    e.preventDefault();
    const today = todayPacific();
    if (!isPlausibleBirthDate(birthDate, today)) {
      setError("Enter a valid birth date.");
      return;
    }
    setError(null);
    setAge(ageOn(birthDate, today));
  }

  async function save() {
    setPending(true);
    setError(null);
    try {
      const result = await submitBirthDate({ birthDate });
      if (result.ok) {
        // Stay disabled while the next page loads.
        router.push(
          result.data === "ineligible"
            ? "/onboarding/closed"
            : "/onboarding/location",
        );
        return;
      }
      if (result.error === "conflict" || result.error === "forbidden") {
        // Already confirmed elsewhere, or the account closed: let the server pick the page.
        router.push("/onboarding");
        return;
      }
      refocusDate.current = true;
      setAge(null);
      setError(failureMessage(result, "birthDate"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  if (age !== null) {
    return (
      <div className="mt-4">
        <h2
          ref={questionRef}
          tabIndex={-1}
          className="text-xl font-semibold outline-none"
        >
          You&apos;re {age}, is that right?
        </h2>
        {error && (
          <p id={errorId} role="alert" className={`mt-3 ${errorClass}`}>
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            className={primaryButtonClass}
            disabled={pending}
            aria-describedby={error ? errorId : undefined}
            onClick={save}
          >
            Yes, that&apos;s right
          </button>
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={pending}
            onClick={() => {
              refocusDate.current = true;
              setAge(null);
              setError(null);
            }}
          >
            Change it
          </button>
        </div>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={check} noValidate className="mt-4">
      <label htmlFor={inputId} className="block text-sm font-medium">
        Date of birth
      </label>
      {/* No name attribute: the value must never be able to reach a URL. */}
      <input
        id={inputId}
        ref={dateRef}
        type="date"
        required
        autoComplete="bday"
        value={birthDate}
        onChange={(e) => setBirthDate(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`${inputClass} mt-1`}
      />
      {error && (
        <p id={errorId} role="alert" className={`mt-2 ${errorClass}`}>
          {error}
        </p>
      )}
      <button type="submit" className={`${primaryButtonClass} mt-6`}>
        Continue
      </button>
    </form>
  );
}
