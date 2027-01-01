"use client";

import { getToken } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PHONE_NOT_VERIFIED_MESSAGE } from "~/lib/onboarding";
import { completeOnboarding } from "~/server/actions/onboarding";
import {
  errorClass,
  failureMessage,
  NETWORK_MESSAGE,
  primaryButtonClass,
} from "../_lib/messages";
import { tokenSaysOnboarded } from "./token";

const NOT_READY_MESSAGE =
  "You're all set up, but we couldn't open your deck yet. Please try again.";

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

  function fail(message: string) {
    setError({ message });
    setPending(false);
  }

  async function openDeck() {
    setPending(true);
    setError(null);
    try {
      // On a second try the session may have caught up by itself. From then on
      // src/proxy.ts sends every /onboarding request, including the action
      // below, to /deck, so the action must be skipped.
      if (!tokenSaysOnboarded(await getToken())) {
        const result = await completeOnboarding({});
        if (!result.ok) {
          const stepMissing =
            result.error === "forbidden" ||
            (result.error === "conflict" &&
              result.message !== PHONE_NOT_VERIFIED_MESSAGE);
          if (stepMissing) {
            // Let the server pick the page.
            router.push("/onboarding");
            setPending(false);
          } else {
            fail(failureMessage(result, "form"));
          }
          return;
        }
        // The proxy reads metadata.onboarded from the session token, and the
        // one we hold was made before it was set. skipCache makes Clerk issue a
        // new one. Chosen over session.touch() and reload() because it returns
        // that token, so we can check it before leaving the page.
        if (!tokenSaysOnboarded(await getToken({ skipCache: true }))) {
          fail(NOT_READY_MESSAGE);
          return;
        }
      }
      // A full page load, so nothing from before the new token is reused.
      // The button stays disabled until the page goes away.
      window.location.assign("/deck");
    } catch {
      fail(NETWORK_MESSAGE);
    }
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
