import { handleSchedule } from "@vercel/schedules";
import { db } from "~/server/db";
import { purgeQuests } from "~/server/services/quests";

/** Run daily by Vercel's scheduler (vercel.json). Safe to run twice. */
export const POST = handleSchedule(async () => {
  console.log("Quests purged", await purgeQuests(db()));
});
