import { inspect } from "node:util";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));
const getViewer = vi.fn();
vi.mock("~/server/auth", () => ({ getViewer }));
const { action, ActionFailure } = await import("~/server/actions/action");
const { profiles } = await import("~/server/db/schema");
const { ensureProfile } = await import("~/server/services/onboarding");
const { redirect } = await import("next/navigation");

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(() => t.close());

describe("action()", () => {
  it("does not leak private values from database failures", async () => {
    const viewer = await ensureProfile(t.db, "clerk_leak");
    getViewer.mockResolvedValue(viewer);
    const failing = action(
      z.object({}),
      async () => {
        // zip 11216 is not in the (empty) zcta table, so the foreign key fails.
        await t.db
          .update(profiles)
          .set({
            birthDate: "1990-05-05",
            zip: "11216",
            lat: 40.6712,
            lng: -73.9551,
          })
          .where(eq(profiles.userId, viewer.userId));
      },
      { allowNotOnboarded: true },
    );

    // Sanity: the raw driver error really does carry the values.
    const raw = await t.db
      .update(profiles)
      .set({ birthDate: "1990-05-05", zip: "11216" })
      .where(eq(profiles.userId, viewer.userId))
      .catch((e) => inspect(e, { depth: null }));
    expect(raw).toContain("1990-05-05");

    const err = await failing({}).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    const dump = `${inspect(err, { depth: null, showHidden: true })}${err.stack}${err.message}${JSON.stringify(err, Object.getOwnPropertyNames(err))}`;
    for (const secret of [
      "1990-05-05",
      "11216",
      "40.6712",
      "-73.9551",
      "params",
    ]) {
      expect(dump).not.toContain(secret);
    }
    expect(err.message).toContain("23503");
    expect(err.cause).toBeUndefined();
  });

  it("still returns ActionFailure as a normal result", async () => {
    getViewer.mockResolvedValue({ status: "active", onboardedAt: new Date() });
    const fn = action(z.object({}), async () => {
      throw new ActionFailure("conflict", "nope");
    });
    expect(await fn({})).toEqual({
      ok: false,
      error: "conflict",
      message: "nope",
    });
  });

  it("lets Next control-flow errors through untouched", async () => {
    getViewer.mockResolvedValue({ status: "active", onboardedAt: new Date() });
    const fn = action(z.object({}), async () => redirect("/elsewhere"));
    const err = await fn({}).catch((e) => e);
    expect(String(err.digest)).toContain("NEXT_REDIRECT");
  });
});
