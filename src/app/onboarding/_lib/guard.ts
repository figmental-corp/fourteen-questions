import "server-only";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getViewer, type Viewer } from "~/server/auth";
import { db } from "~/server/db";
import {
  ensureProfile,
  type OnboardingStep,
} from "~/server/services/onboarding";
import { currentQuestions } from "~/server/services/questions";
import { redirectFor } from "./steps";

/** The signed-in person's profile, created here if the Clerk webhook hasn't arrived. */
export async function requireViewer(): Promise<Viewer> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return (await getViewer()) ?? (await ensureProfile(db(), userId));
}

/**
 * Call at the top of every onboarding step page. Not in a layout: layouts
 * don't re-run on client navigation between steps.
 */
export async function requireStep(
  step: OnboardingStep,
  position?: number,
): Promise<Viewer> {
  const viewer = await requireViewer();
  const positions = (await currentQuestions(db(), viewer.userId)).map(
    (q) => q.position,
  );
  const to = redirectFor(viewer, step, positions, position);
  if (to) redirect(to);
  return viewer;
}
