import type { Viewer } from "~/server/auth";
import {
  firstMissingPosition,
  nextStep,
  type OnboardingStep,
  type ProfileProgress,
} from "~/server/services/onboarding";

export const STEP_PATH: Record<Exclude<OnboardingStep, "questions">, string> & {
  questions: (position: number) => string;
} = {
  age: "/onboarding/age",
  location: "/onboarding/location",
  questions: (position) => `/onboarding/questions/${position}`,
  profile: "/onboarding/profile",
  done: "/onboarding/done",
};
export const CLOSED_PATH = "/onboarding/closed";

const ORDER: OnboardingStep[] = [
  "age",
  "location",
  "questions",
  "profile",
  "done",
];

/** Path for a step; "questions" needs the position (default: the first). */
export function pathFor(step: OnboardingStep, question?: number | null) {
  return step === "questions"
    ? STEP_PATH.questions(question ?? 1)
    : STEP_PATH[step];
}

/**
 * Where to send someone who opened `requested` (for "questions", question
 * `position`), or null to let them stay. Inactive accounts go to the closed
 * page; going back to completed steps and questions is fine, but jumping past
 * the first incomplete step or missing question is not.
 */
export function redirectFor(
  p: Pick<Viewer, "status" | "birthDate" | "zip"> & ProfileProgress,
  requested: OnboardingStep,
  positions: number[],
  position = 1,
): string | null {
  if (p.status !== "active") return CLOSED_PATH;
  const first = nextStep(p, positions);
  const missing = firstMissingPosition(positions);
  if (ORDER.indexOf(requested) > ORDER.indexOf(first)) {
    return pathFor(first, missing);
  }
  if (
    requested === "questions" &&
    first === "questions" &&
    missing !== null &&
    position > missing
  ) {
    return pathFor("questions", missing);
  }
  return null;
}
