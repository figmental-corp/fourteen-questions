import { handleSchedule } from "@vercel/schedules";
import { db } from "~/server/db";
import { photoStore } from "~/server/photo-store";
import { cleanUpPhotos } from "~/server/services/photo-cleanup";

/** Run daily by Vercel's scheduler (vercel.json). Safe to run twice. */
export const POST = handleSchedule(async () => {
  const result = await cleanUpPhotos(db(), photoStore());
  // Counts only: never log a key or a user id.
  console.log("Photo clean-up", result);
  // Failures are retried tomorrow; throwing marks this run as failed.
  if (result.failed > 0) {
    throw new Error(`Photo clean-up left ${result.failed} unfinished`);
  }
});
