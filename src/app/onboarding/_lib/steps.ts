import type { Viewer } from "~/server/auth";
import { nextStep, type OnboardingStep } from "~/server/services/onboarding";

export const STEP_PATH: Record<OnboardingStep, string> = {
  age: "/onboarding/age",
  location: "/onboarding/location",
  done: "/onboarding/done",
};
export const CLOSED_PATH = "/onboarding/closed";

const ORDER: OnboardingStep[] = ["age", "location", "done"];

/**
 * Where to send someone who opened `requested`, or null to let them stay.
 * Inactive accounts go to the closed page; going back to completed steps is
 * fine, but jumping past the first incomplete step is not.
 */
export function redirectFor(
  p: Pick<Viewer, "status" | "birthDate" | "zip">,
  requested: OnboardingStep,
): string | null {
  if (p.status !== "active") return CLOSED_PATH;
  const first = nextStep(p);
  return ORDER.indexOf(requested) > ORDER.indexOf(first)
    ? STEP_PATH[first]
    : null;
}
