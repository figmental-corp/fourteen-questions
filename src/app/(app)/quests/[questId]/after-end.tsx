"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { forgetDrafts } from "~/app/onboarding/_lib/use-draft";
import { submitQuestReport } from "~/server/actions/quests";
import { ReportForm } from "../../_lib/report-form";

/** Drops unsent text, and still offers a report: ending must not prevent one. */
export function AfterEnd({
  userId,
  questId,
  canReport,
}: {
  userId: string;
  questId: string;
  canReport: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  useEffect(() => forgetDrafts(userId, questId), [userId, questId]);

  if (!canReport) return null;
  return asking ? (
    <div className="mt-8 w-full">
      <ReportForm
        explanation="This sends us a copy of the conversation to look at. They won't be told you reported them."
        send={(report) => submitQuestReport({ questId, ...report })}
        onSent={() => router.replace("/quests")}
        onCancel={() => setAsking(false)}
      />
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setAsking(true)}
      className="mt-6 min-h-11 min-w-11 font-medium underline underline-offset-4"
    >
      Report something that was said
    </button>
  );
}
