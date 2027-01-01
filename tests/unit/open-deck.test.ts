import { describe, expect, it, vi } from "vitest";
import { NETWORK_MESSAGE } from "~/app/onboarding/_lib/messages";
import {
  finishAndRefresh,
  NOT_READY_MESSAGE,
} from "~/app/onboarding/done/finish";
import { PHONE_NOT_VERIFIED_MESSAGE } from "~/lib/onboarding";
import type { ActionResult } from "~/server/actions/action";

const token = (onboarded: boolean) =>
  `h.${Buffer.from(JSON.stringify({ metadata: { onboarded } })).toString("base64url")}.s`;
const OK: ActionResult<void> = { ok: true, data: undefined };

function setup({
  before = token(false),
  after = token(true),
  result = OK,
}: {
  before?: string | null;
  after?: string | null;
  result?: ActionResult<void>;
} = {}) {
  return {
    getToken: vi.fn(async (options?: { skipCache?: boolean }) =>
      options?.skipCache ? after : before,
    ),
    completeOnboarding: vi.fn(async () => result),
  };
}

describe("finishAndRefresh", () => {
  it("finishes, asks Clerk for a new token, then opens the deck", async () => {
    const deps = setup();
    expect(await finishAndRefresh(deps)).toEqual({ goTo: "/deck" });
    expect(deps.completeOnboarding).toHaveBeenCalledTimes(1);
    expect(deps.getToken).toHaveBeenLastCalledWith({ skipCache: true });
  });

  it("skips the action when the token already says onboarded", async () => {
    const deps = setup({ before: token(true) });
    expect(await finishAndRefresh(deps)).toEqual({ goTo: "/deck" });
    expect(deps.completeOnboarding).not.toHaveBeenCalled();
  });

  it.each([
    "conflict",
    "forbidden",
  ] as const)("sends a bare %s to /onboarding", async (error) => {
    const deps = setup({ result: { ok: false, error, message: error } });
    expect(await finishAndRefresh(deps)).toEqual({ goTo: "/onboarding" });
    expect(deps.getToken).toHaveBeenCalledTimes(1);
  });

  it("shows the phone message", async () => {
    const message = PHONE_NOT_VERIFIED_MESSAGE;
    const deps = setup({ result: { ok: false, error: "conflict", message } });
    expect(await finishAndRefresh(deps)).toEqual({ error: message });
  });

  it("shows the server's message when Clerk is unavailable", async () => {
    const deps = setup({
      result: { ok: false, error: "unavailable", message: "Try later." },
    });
    expect(await finishAndRefresh(deps)).toEqual({ error: "Try later." });
  });

  it.each([
    token(false),
    null,
  ])("stays put when the new token lacks the claim", async (after) => {
    expect(await finishAndRefresh(setup({ after }))).toEqual({
      error: NOT_READY_MESSAGE,
    });
  });

  it("gives a message when anything throws", async () => {
    const offline = async () => {
      throw new Error("offline");
    };
    const failures = [
      { ...setup(), getToken: offline },
      { ...setup(), completeOnboarding: offline },
      {
        ...setup(),
        getToken: async (options?: { skipCache?: boolean }) =>
          options?.skipCache ? offline() : token(false),
      },
    ];
    for (const deps of failures) {
      expect(await finishAndRefresh(deps)).toEqual({ error: NETWORK_MESSAGE });
    }
  });
});
