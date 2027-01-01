"use client";

import { useEffect } from "react";
import { submitRead } from "~/server/actions/quests";

/** Notes that the messages on screen were seen. Render with a key that changes with them. */
export function MarkRead({
  questId,
  ordinal,
}: {
  questId: string;
  ordinal: number;
}) {
  useEffect(() => {
    // If this fails they only stay marked as new.
    submitRead({ questId, ordinal }).catch(() => {});
  }, [questId, ordinal]);
  return null;
}
