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

const WORDS = {
  pass: { open: "Pass", ask: "Pass on this one?", yes: "Yes, pass" },
  end: { open: "End this quest", ask: "End this quest?", yes: "Yes, end it" },
  remove: {
    open: "Remove this connection",
    ask: "Remove this connection?",
    yes: "Yes, remove it",
  },
};

/** The ways out. The other person only ever learns that the quest ended. */
export function Leave({
  userId,
  questId,
  leave,
}: {
  userId: string;
  questId: string;
  /** What leaving is called here. Null leaves only Report. */
  leave: keyof typeof WORDS | null;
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
  if (asking === "end" && leave) {
    return (
      <div>
        <p className="font-medium">{WORDS[leave].ask}</p>
        <p className={`mt-1 text-sm ${mutedClass}`}>
          The whole conversation disappears for both of you, and you won&apos;t
          be matched again. They&apos;ll see only that it ended. This can&apos;t
          be undone.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            className={secondaryButtonClass}
            onClick={end}
          >
            {pending ? "Ending…" : WORDS[leave].yes}
          </button>
          <button
            type="button"
            disabled={pending}
            className={linkClass}
            onClick={() => setAsking(null)}
          >
            Cancel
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
      {leave && (
        <button
          type="button"
          className={linkClass}
          onClick={() => setAsking("end")}
        >
          {WORDS[leave].open}
        </button>
      )}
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
