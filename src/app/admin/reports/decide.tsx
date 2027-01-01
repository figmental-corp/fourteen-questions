"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  errorClass,
  failureMessage,
  NETWORK_MESSAGE,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { submitReportDecision } from "~/server/actions/review";

export function Decide({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "dismiss" | "suspend") {
    setPending(true);
    setError(null);
    try {
      const result = await submitReportDecision({ reportId, decision });
      // "conflict" means someone else already decided.
      if (result.ok || result.error === "conflict") router.refresh();
      else setError(failureMessage(result, "decision"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  return (
    <div className="mt-4">
      {confirming && (
        <p className="mb-2">
          They&apos;ll lose access and their quests will end.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          className={secondaryButtonClass}
          onClick={() =>
            confirming ? setConfirming(false) : decide("dismiss")
          }
        >
          {confirming ? "Cancel" : "No action needed"}
        </button>
        <button
          type="button"
          disabled={pending}
          className={secondaryButtonClass}
          onClick={() => (confirming ? decide("suspend") : setConfirming(true))}
        >
          {confirming ? "Yes, suspend" : "Suspend them"}
        </button>
      </div>
      {error && (
        <p role="alert" className={`mt-2 ${errorClass}`}>
          {error}
        </p>
      )}
    </div>
  );
}
