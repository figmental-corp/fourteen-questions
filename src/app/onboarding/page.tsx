import { redirect } from "next/navigation";
import { db } from "~/server/db";
import { getProgress } from "~/server/services/onboarding";
import { requireViewer } from "./_lib/guard";
import { CLOSED_PATH, pathFor } from "./_lib/steps";

export default async function OnboardingPage() {
  const viewer = await requireViewer();
  if (viewer.status !== "active") redirect(CLOSED_PATH);
  const { step, question } = await getProgress(db(), viewer);
  redirect(pathFor(step, question));
}
