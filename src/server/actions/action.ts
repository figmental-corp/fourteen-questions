import "server-only";
import type { z } from "zod";
import { getViewer, type Viewer } from "~/server/auth";

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: ActionError;
      message?: string;
      fieldErrors?: Record<string, string[]>;
    };

export type ActionError =
  | "unauthenticated"
  | "forbidden"
  | "invalid_input"
  | "rate_limited"
  | "conflict"
  | "not_found";

export class ActionFailure extends Error {
  constructor(
    readonly error: ActionError,
    message?: string,
  ) {
    super(message ?? error);
  }
}

type Options = {
  /** Allow users who haven't finished onboarding (only the onboarding actions). */
  allowNotOnboarded?: boolean;
};

/**
 * Every Server Action is a public POST endpoint. Wrap each one with this:
 * authenticate → load viewer → status check → validate input → run handler.
 * Handlers throw ActionFailure for expected errors; anything else is a bug and rethrows.
 * Authorization on specific rows (e.g. "is the viewer in this quest?") stays in the service.
 */
export function action<S extends z.ZodType, T>(
  schema: S,
  handler: (ctx: { viewer: Viewer; input: z.output<S> }) => Promise<T>,
  options: Options = {},
) {
  return async (raw: z.input<S>): Promise<ActionResult<T>> => {
    const viewer = await getViewer();
    if (!viewer) return { ok: false, error: "unauthenticated" };
    if (viewer.status !== "active") return { ok: false, error: "forbidden" };
    if (!options.allowNotOnboarded && !viewer.onboardedAt) {
      return {
        ok: false,
        error: "forbidden",
        message: "Finish onboarding first.",
      };
    }

    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_";
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      return { ok: false, error: "invalid_input", fieldErrors };
    }

    try {
      return { ok: true, data: await handler({ viewer, input: parsed.data }) };
    } catch (e) {
      if (e instanceof ActionFailure)
        return { ok: false, error: e.error, message: e.message };
      throw e;
    }
  };
}
