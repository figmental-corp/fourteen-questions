import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../helpers/db";
import { memoryPhotoStore } from "../helpers/photo-store";

vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const { domainEvents, profiles, zcta } = await import("~/server/db/schema");
const { ensureProfile, saveBirthDate, saveZip } = await import(
  "~/server/services/onboarding"
);
const { finishOnboarding } = await import(
  "~/server/services/finish-onboarding"
);
const { eraseAccount } = await import("~/server/services/account");
const { saveQuestion } = await import("~/server/services/questions");

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  t = await createTestDb();
  await t.db.insert(zcta).values({
    zip: "11216",
    lat: 40.67,
    lng: -73.95,
    city: "Brooklyn",
    state: "NY",
  });
});
afterAll(() => t.close());

const PHONE_MESSAGE =
  "Verify your phone number in your account settings, then try again.";

const fakeClerk = (
  over: Partial<{
    hasVerifiedPhone: () => Promise<boolean>;
    markOnboarded: () => Promise<void>;
  }> = {},
) => ({
  hasVerifiedPhone: vi.fn(over.hasVerifiedPhone ?? (async () => true)),
  markOnboarded: vi.fn(over.markOnboarded ?? (async () => {})),
});

let n = 0;
const QUESTIONS = [
  "What did you love doing as a kid?",
  "What is a small thing that made today better?",
  "Which place feels most like home to you?",
  "How do you like to spend a rainy afternoon?",
  "What skill would you learn if time were free?",
  "Who taught you something you still use?",
  "What would you cook for a friend who is sad?",
];

/** A person who has done every step; `skip` leaves one out. */
async function newUser(skip?: "age" | "zip" | "question" | "profile") {
  const u = await ensureProfile(t.db, `clerk_${++n}_${Math.random()}`);
  if (skip !== "age") await saveBirthDate(t.db, u.userId, "1990-01-01");
  if (skip !== "age" && skip !== "zip") await saveZip(t.db, u.userId, "11216");
  if (skip !== "age" && skip !== "zip") {
    const count = skip === "question" ? 6 : 7;
    for (let i = 1; i <= count; i++) {
      await saveQuestion(t.db, u.userId, {
        position: i,
        text: QUESTIONS[i - 1] ?? "",
      });
    }
  }
  if (skip !== "profile") {
    await t.db
      .update(profiles)
      .set({ firstName: "Sam", city: "Brooklyn", photoBlobKey: "photos/a.jpg" })
      .where(eq(profiles.userId, u.userId));
  }
  return u;
}
const profileOf = async (userId: string) => {
  const [row] = await t.db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  if (!row) throw new Error("profile not found");
  return row;
};
const completedEvents = async (userId: string) =>
  (
    await t.db
      .select()
      .from(domainEvents)
      .where(eq(domainEvents.userId, userId))
  ).filter((e) => e.name === "onboarding_completed");

describe("finishOnboarding", () => {
  it("sets both timestamps, records one event and marks Clerk", async () => {
    const u = await newUser();
    const clerk = fakeClerk();
    await finishOnboarding(t.db, clerk, u);
    const row = await profileOf(u.userId);
    expect(row.onboardedAt).toBeInstanceOf(Date);
    expect(row.phoneVerifiedAt).toBeInstanceOf(Date);
    expect(await completedEvents(u.userId)).toHaveLength(1);
    expect(clerk.markOnboarded).toHaveBeenCalledWith(u.clerkUserId);
    expect(clerk.hasVerifiedPhone).toHaveBeenCalledWith(u.clerkUserId);
  });

  it.each([
    "age",
    "zip",
    "question",
    "profile",
  ] as const)("refuses with no message when the %s step is incomplete", async (skip) => {
    const u = await newUser(skip);
    const clerk = fakeClerk();
    const err = await finishOnboarding(t.db, clerk, u).catch((e) => e);
    expect(err).toMatchObject({ error: "conflict", message: "conflict" });
    const row = await profileOf(u.userId);
    expect(row.onboardedAt).toBeNull();
    expect(row.phoneVerifiedAt).toBeNull();
    expect(clerk.markOnboarded).not.toHaveBeenCalled();
    expect(await completedEvents(u.userId)).toHaveLength(0);
  });

  it("refuses with the phone message when Clerk has no verified phone", async () => {
    const u = await newUser();
    const clerk = fakeClerk({ hasVerifiedPhone: async () => false });
    await expect(finishOnboarding(t.db, clerk, u)).rejects.toMatchObject({
      error: "conflict",
      message: PHONE_MESSAGE,
    });
    expect((await profileOf(u.userId)).onboardedAt).toBeNull();
    expect(clerk.markOnboarded).not.toHaveBeenCalled();
  });

  it("can be retried after markOnboarded fails, without a second event", async () => {
    const u = await newUser();
    const failing = fakeClerk({
      markOnboarded: async () => {
        throw new Error("clerk down for +15551234567");
      },
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(finishOnboarding(t.db, failing, u)).rejects.toMatchObject({
      error: "unavailable",
      message: "We couldn't finish setting up just now. Please try again.",
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("5551234567");
    log.mockRestore();
    const first = (await profileOf(u.userId)).onboardedAt;
    expect(first).toBeInstanceOf(Date);

    const clerk = fakeClerk({ hasVerifiedPhone: async () => false });
    await finishOnboarding(t.db, clerk, u);
    expect(clerk.markOnboarded).toHaveBeenCalledTimes(1);
    // A retry skips the phone check: it was already verified and stored.
    expect(clerk.hasVerifiedPhone).not.toHaveBeenCalled();
    expect((await profileOf(u.userId)).onboardedAt).toEqual(first);
    expect(await completedEvents(u.userId)).toHaveLength(1);
  });

  it("lets a double press succeed twice with one event", async () => {
    const u = await newUser();
    // Neither goes on until both have passed the first check.
    const both = Promise.withResolvers<void>();
    let waiting = 0;
    const clerk = fakeClerk({
      hasVerifiedPhone: async () => {
        if (++waiting === 2) both.resolve();
        await both.promise;
        return true;
      },
    });
    await Promise.all([
      finishOnboarding(t.db, clerk, u),
      finishOnboarding(t.db, clerk, u),
    ]);
    expect(clerk.markOnboarded).toHaveBeenCalledTimes(2);
    expect((await profileOf(u.userId)).onboardedAt).toBeInstanceOf(Date);
    expect(await completedEvents(u.userId)).toHaveLength(1);
  });

  it("refuses when the account is erased during the phone check", async () => {
    const u = await newUser();
    const clerk = fakeClerk({
      hasVerifiedPhone: async () => {
        await eraseAccount(t.db, u.clerkUserId, memoryPhotoStore());
        return true;
      },
    });
    await expect(finishOnboarding(t.db, clerk, u)).rejects.toMatchObject({
      error: "forbidden",
    });
    expect(await profileOf(u.userId)).toMatchObject({
      status: "deleted",
      onboardedAt: null,
      phoneVerifiedAt: null,
      firstName: null,
    });
    expect(clerk.markOnboarded).not.toHaveBeenCalled();
    expect(await completedEvents(u.userId)).toHaveLength(0);
  });

  it("reports unavailable when the phone check fails", async () => {
    const u = await newUser();
    const clerk = fakeClerk({
      hasVerifiedPhone: async () => {
        throw new Error("boom");
      },
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(finishOnboarding(t.db, clerk, u)).rejects.toMatchObject({
      error: "unavailable",
    });
    log.mockRestore();
    expect((await profileOf(u.userId)).onboardedAt).toBeNull();
  });

  it.each([
    "ineligible",
    "deleted",
    "suspended",
  ] as const)("refuses a %s account", async (status) => {
    const u = await newUser();
    await t.db
      .update(profiles)
      .set({ status })
      .where(eq(profiles.userId, u.userId));
    const clerk = fakeClerk();
    await expect(finishOnboarding(t.db, clerk, u)).rejects.toMatchObject({
      error: "forbidden",
    });
    expect(clerk.markOnboarded).not.toHaveBeenCalled();
    expect((await profileOf(u.userId)).onboardedAt).toBeNull();
  });
});
