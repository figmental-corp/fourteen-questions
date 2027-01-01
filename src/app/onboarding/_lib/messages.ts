import type { ActionResult } from "~/server/actions/action";

export const NETWORK_MESSAGE =
  "Something went wrong. Check your connection and try again.";

/** A person-facing message for a failed action result. */
export function failureMessage(
  result: Extract<ActionResult<unknown>, { ok: false }>,
  field: string,
): string {
  const fieldError = result.fieldErrors?.[field]?.[0];
  if (fieldError) return fieldError;
  if (result.message && result.error === "invalid_input") return result.message;
  switch (result.error) {
    case "unauthenticated":
      return "Your session ended. Please sign in again.";
    case "rate_limited":
      return "Too many tries. Wait a moment and try again.";
    default:
      // A failure with no words of its own carries its code as the message.
      if (result.message && result.message !== result.error) {
        return result.message;
      }
      return result.error === "not_found"
        ? "This isn't available any more."
        : result.error === "conflict"
          ? "Something changed since you opened this page. Reload it to see the latest."
          : "That didn't work. Please try again.";
  }
}

export const mutedClass = "text-black/60 dark:text-white/60";
export const errorClass = "text-sm text-red-600 dark:text-red-400";
export const inputClass =
  "min-h-11 w-full rounded-lg border border-black/20 bg-transparent px-3 text-base dark:border-white/20";
export const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-foreground px-6 font-medium text-background disabled:opacity-50";
export const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-black/20 px-6 font-medium disabled:opacity-50 dark:border-white/20";
