"use client";

import { useEffect } from "react";
import { submitRead } from "~/server/actions/quests";

/**
 * Notes that what is on screen was seen: one question's messages up to `upTo`,
 * or without it, every answer as far as `ordinal`.
 */
export function MarkRead({
  questId,
  ordinal,
  upTo,
}: {
  questId: string;
  ordinal: number;
  upTo?: string;
}) {
  useEffect(() => {
    // If this fails they only stay marked as new.
    submitRead({ questId, ordinal, upTo }).catch(() => {});
  }, [questId, ordinal, upTo]);
  return null;
}
