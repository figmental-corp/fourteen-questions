"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  errorClass,
  failureMessage,
  mutedClass,
  NETWORK_MESSAGE,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";
import { forgetDrafts } from "~/app/onboarding/_lib/use-draft";
import { submitEnd, submitQuestReport } from "~/server/actions/quests";
import { ReportForm } from "../../_lib/report-form";

const linkClass =
  "min-h-11 min-w-11 font-medium underline underline-offset-4 disabled:opacity-50";

/** The ways out. The other person only ever learns that the quest ended. */
export function Leave({
  userId,
  questId,
  canPass,
}: {
  userId: string;
  questId: string;
  canPass: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState<"end" | "report" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = () => {
    forgetDrafts(userId, questId);
    router.replace("/quests");
  };

  async function end() {
    setPending(true);
    setError(null);
    try {
      const result = await submitEnd({ questId });
      // "not_found" means it had already ended.
      if (result.ok || result.error === "not_found") {
        done();
        return;
      }
      setError(failureMessage(result, "questId"));
    } catch {
      setError(NETWORK_MESSAGE);
    }
    setPending(false);
  }

  if (asking === "report") {
    return (
      <ReportForm
        explanation="This ends the quest and sends us a copy to look at. You'll never be matched again, and they won't be told you reported them."
        send={(report) => submitQuestReport({ questId, ...report })}
        onSent={done}
        onCancel={() => setAsking(null)}
      />
    );
  }
  if (asking === "end") {
    return (
      <div>
        <p className="font-medium">
          {canPass ? "Pass on this one?" : "End this quest?"}
        </p>
        <p className={`mt-1 text-sm ${mutedClass}`}>
          It disappears for both of you, and you won&apos;t be matched again.
          They&apos;ll see only that it ended. This can&apos;t be undone.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            className={secondaryButtonClass}
            onClick={end}
          >
            {pending ? "Ending…" : canPass ? "Yes, pass" : "Yes, end it"}
          </button>
          <button
            type="button"
            disabled={pending}
            className={linkClass}
            onClick={() => setAsking(null)}
          >
            Keep talking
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
  return (
    <div className="flex gap-6">
      <button
        type="button"
        className={linkClass}
        onClick={() => setAsking("end")}
      >
        {canPass ? "Pass" : "End this quest"}
      </button>
      <button
        type="button"
        className={linkClass}
        onClick={() => setAsking("report")}
      >
        Report
      </button>
    </div>
  );
}
