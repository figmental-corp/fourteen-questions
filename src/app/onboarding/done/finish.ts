import { PHONE_NOT_VERIFIED_MESSAGE } from "~/lib/onboarding";
import type { ActionResult } from "~/server/actions/action";
import { failureMessage, NETWORK_MESSAGE } from "../_lib/messages";
import { tokenSaysOnboarded } from "./token";

export const NOT_READY_MESSAGE =
  "You're all set up, but we couldn't open your deck yet. Please try again.";

/**
 * Finishes onboarding and gets a session token that says so. Returns where to
 * go next, or a message to show. Safe to run again after any failure.
 */
export async function finishAndRefresh({
  getToken,
  completeOnboarding,
}: {
  getToken: (options?: { skipCache?: boolean }) => Promise<string | null>;
  completeOnboarding: (
    input: Record<string, never>,
  ) => Promise<ActionResult<unknown>>;
}): Promise<{ goTo: "/deck" | "/onboarding" } | { error: string }> {
  try {
    // On a second try the session may have caught up by itself. From then on
    // src/proxy.ts sends every /onboarding request, including the action
    // below, to /deck, so the action must be skipped.
    if (tokenSaysOnboarded(await getToken())) return { goTo: "/deck" };

    const result = await completeOnboarding({});
    if (!result.ok) {
      const stepMissing =
        result.error === "forbidden" ||
        (result.error === "conflict" &&
          result.message !== PHONE_NOT_VERIFIED_MESSAGE);
      // /onboarding lets the server pick the page.
      return stepMissing
        ? { goTo: "/onboarding" }
        : { error: failureMessage(result, "form") };
    }

    // The proxy reads metadata.onboarded from the session token, and the one
    // we hold was made before it was set. skipCache makes Clerk issue a new
    // one. Chosen over session.touch() and reload() because it returns that
    // token, so we can check it before leaving the page.
    return tokenSaysOnboarded(await getToken({ skipCache: true }))
      ? { goTo: "/deck" }
      : { error: NOT_READY_MESSAGE };
  } catch {
    return { error: NETWORK_MESSAGE };
  }
}
