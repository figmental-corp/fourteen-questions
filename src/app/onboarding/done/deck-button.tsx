"use client";

import { getToken } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { completeOnboarding } from "~/server/actions/onboarding";
import { errorClass, primaryButtonClass } from "../_lib/messages";
import { finishAndRefresh } from "./finish";

/**
 * Finishes onboarding, then opens the deck. Runs only when pressed, never by
 * itself, so a browser the deck turns away can't end up in a redirect loop.
 */
export function DeckButton() {
  const router = useRouter();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string } | null>(null);

  // The button was disabled while working, which loses keyboard focus.
  useEffect(() => {
    if (error) buttonRef.current?.focus();
  }, [error]);

  // Browsers can bring this page back from Back exactly as it was left, with
  // the button still disabled.
  useEffect(() => {
    const enable = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    window.addEventListener("pageshow", enable);
    return () => window.removeEventListener("pageshow", enable);
  }, []);

  async function openDeck() {
    setPending(true);
    setError(null);
    const next = await finishAndRefresh({ getToken, completeOnboarding });
    if ("error" in next) {
      setError({ message: next.error });
    } else if (next.goTo === "/deck") {
      // A full page load, so nothing from before the new token is reused.
      // The button stays disabled until the page goes away.
      window.location.assign(next.goTo);
      return;
    } else {
      router.push(next.goTo);
    }
    setPending(false);
  }

  return (
    <div>
      <button
        ref={buttonRef}
        type="button"
        className={primaryButtonClass}
        disabled={pending}
        onClick={openDeck}
      >
        {pending ? "Opening your deck…" : "Go to your deck"}
      </button>
      {error && (
        <p role="alert" className={`mt-3 ${errorClass}`}>
          {error.message}
        </p>
      )}
    </div>
  );
}
