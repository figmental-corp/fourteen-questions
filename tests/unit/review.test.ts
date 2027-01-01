import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));
const auth = vi.fn();
const getViewer = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({ auth }));
vi.mock("~/server/auth", () => ({ getViewer }));
const t = await createTestDb();
vi.mock("~/server/db", () => ({ db: () => t.db }));

const { domainEvents, moderationChecks, profiles, questionLibrary, questions } =
  await import("~/server/db/schema");
const { myQuestions, reviewQuestion, reviewQueue } = await import(
  "~/server/services/review"
);
const { saveQuestion } = await import("~/server/services/questions");
const { submitReview } = await import("~/server/actions/review");
const { isAdmin } = await import("~/server/admin");

afterAll(() => t.close());

const SECRET = "What is the strangest thing in your fridge?";
type Status = "pending" | "approved" | "needs_edit";

async function person(opts: { onboarded?: boolean; suspended?: boolean } = {}) {
  await t.query(
    "insert into zcta (zip, lat, lng) values ('11216', 40.6, -73.9) on conflict do nothing",
  );
  const [row] = await t.db
    .insert(profiles)
    .values({
      clerkUserId: `c_${Math.random()}`,
      zip: "11216",
      status: opts.suspended ? "suspended" : "active",
      onboardedAt: opts.onboarded === false ? null : new Date(),
    })
    .returning();
  if (!row) throw new Error("no profile");
  return row;
}
async function question(
  userId: string,
  position = 1,
  modStatus: Status = "pending",
  text = SECRET,
) {
  const [row] = await t.db
    .insert(questions)
    .values({ userId, position, text, modStatus })
    .returning();
  if (!row) throw new Error("no question");
  return row;
}
const statusOf = async (id: string) =>
  (await t.db.select().from(questions).where(eq(questions.id, id)))[0]
    ?.modStatus;

beforeEach(async () => {
  await t.db.delete(moderationChecks);
  await t.db.delete(domainEvents);
  await t.db.delete(questions);
  await t.db.delete(profiles);
  auth.mockReset();
  getViewer.mockReset();
});

describe("reviewQueue", () => {
  it("lists only waiting, current questions from active members, oldest first", async () => {
    const a = await person();
    const first = await question(a.userId, 1);
    const second = await question(a.userId, 2);
    await question(a.userId, 3, "approved");
    await question(a.userId, 4, "needs_edit");
    const old = await question(a.userId, 5);
    await t.db
      .update(questions)
      .set({ isCurrent: false })
      .where(eq(questions.id, old.id));
    await question((await person({ onboarded: false })).userId);
    await question((await person({ suspended: true })).userId);

    const queue = await reviewQueue(t.db);
    expect(queue.items.map((q) => q.id)).toEqual([first.id, second.id]);
    expect(queue.total).toBe(2);
    // Nothing that says who wrote it.
    expect(Object.keys(queue.items[0] ?? {}).sort()).toEqual([
      "id",
      "position",
      "text",
    ]);
  });

  it("shows 20 at a time and counts them all", async () => {
    for (let i = 0; i < 3; i++) {
      const { userId } = await person();
      for (let p = 1; p <= 7; p++) await question(userId, p);
    }
    const queue = await reviewQueue(t.db);
    expect(queue.items).toHaveLength(20);
    expect(queue.total).toBe(21);
  });
});

describe("reviewQuestion", () => {
  it("approves once, and leaves no question text in the records", async () => {
    const author = await person();
    const admin = await person();
    const q = await question(author.userId);
    await reviewQuestion(t.db, admin.userId, q.id, { decision: "approve" });
    expect(await statusOf(q.id)).toBe("approved");
    await expect(
      reviewQuestion(t.db, admin.userId, q.id, { decision: "approve" }),
    ).rejects.toMatchObject({ error: "conflict" });

    const checks = await t.db.select().from(moderationChecks);
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatchObject({
      subjectId: q.id,
      authorId: author.userId,
      layer: "human",
      decision: "allow",
    });
    const events = await t.db.select().from(domainEvents);
    expect(events).toHaveLength(1);
    expect(events[0]?.userId).toBe(admin.userId);
    expect(JSON.stringify([checks, events])).not.toContain("fridge");
  });

  it("won't decide on text that was replaced meanwhile", async () => {
    const author = await person();
    const q = await question(author.userId);
    await saveQuestion(t.db, author.userId, {
      position: 1,
      text: "What is the best smell in the world?",
    });
    await expect(
      reviewQuestion(t.db, author.userId, q.id, { decision: "approve" }),
    ).rejects.toMatchObject({ error: "conflict" });
    expect(await t.db.select().from(moderationChecks)).toHaveLength(0);
  });

  it("tells the author why, uses the latest reason, and can be undone", async () => {
    const { userId } = await person();
    const q = await question(userId, 2);
    const ask = (reason: "unkind" | "unclear") =>
      reviewQuestion(t.db, userId, q.id, { decision: "needs_edit", reason });
    await ask("unkind");
    expect(await myQuestions(t.db, userId)).toEqual([
      { position: 2, text: SECRET, reason: "unkind" },
    ]);
    await reviewQuestion(t.db, userId, q.id, { decision: "undo" });
    expect(await statusOf(q.id)).toBe("pending");
    expect((await myQuestions(t.db, userId))[0]?.reason).toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    await ask("unclear");
    expect((await myQuestions(t.db, userId))[0]?.reason).toBe("unclear");
  });
});

describe("saving a question", () => {
  const latest = async (userId: string) =>
    (
      await t.db
        .select()
        .from(questions)
        .where(and(eq(questions.userId, userId), eq(questions.isCurrent, true)))
    )[0];

  it("sends an edit back for review and records it as an edit", async () => {
    const { userId } = await person();
    await question(userId, 1, "needs_edit");
    await saveQuestion(t.db, userId, {
      position: 1,
      text: "What is the best smell in the world?",
    });
    expect((await latest(userId))?.modStatus).toBe("pending");
    expect((await myQuestions(t.db, userId))[0]?.reason).toBeNull();
    const events = await t.db.select().from(domainEvents);
    expect(events.map((e) => e.name)).toEqual(["question_edited"]);
  });

  it("approves library wording, but not an edited version of it", async () => {
    const [idea] = await t.db
      .insert(questionLibrary)
      .values({
        text: "What made you smile today?",
        category: "playful",
        depth: 1,
      })
      .returning();
    const { userId } = await person();
    const save = (text: string) =>
      saveQuestion(t.db, userId, { position: 1, text, libraryId: idea?.id });
    await save("What made you smile today?");
    expect((await latest(userId))?.modStatus).toBe("approved");
    await save("What made you smile today, you fool?");
    expect((await latest(userId))?.modStatus).toBe("pending");
  });
});

describe("submitReview", () => {
  const as = (viewer: unknown, role?: unknown, isAuthenticated = true) => {
    getViewer.mockResolvedValue(viewer);
    auth.mockResolvedValue({
      isAuthenticated,
      sessionClaims: { metadata: { role } },
    });
  };

  it.each([
    ["a member", undefined],
    ["another role", "editor"],
    ["a truthy non-string", true],
  ])("refuses %s", async (_name, role) => {
    const me = await person();
    const q = await question(me.userId);
    as(me, role);
    expect(
      await submitReview({
        questionId: q.id,
        review: { decision: "approve" },
      }),
    ).toMatchObject({ ok: false, error: "forbidden" });
    expect(await statusOf(q.id)).toBe("pending");
  });

  it("lets an admin who isn't a member decide", async () => {
    const q = await question((await person()).userId);
    as(await person({ onboarded: false }), "admin");
    expect(
      await submitReview({
        questionId: q.id,
        review: { decision: "approve" },
      }),
    ).toMatchObject({ ok: true });
    expect(await statusOf(q.id)).toBe("approved");
  });

  it("refuses a suspended admin and an unknown reason", async () => {
    const q = await question((await person()).userId);
    as(await person({ suspended: true }), "admin");
    expect(
      await submitReview({ questionId: q.id, review: { decision: "approve" } }),
    ).toMatchObject({ error: "forbidden" });
    as(await person(), "admin");
    expect(
      await submitReview({
        questionId: q.id,
        // @ts-expect-error not one of the reasons
        review: { decision: "needs_edit", reason: "toString" },
      }),
    ).toMatchObject({ error: "invalid_input" });
    expect(await statusOf(q.id)).toBe("pending");
  });

  it("isAdmin, which guards the page, needs the role and an active account", async () => {
    as({ status: "active", onboardedAt: null }, "admin");
    expect(await isAdmin()).toBe(true);
    for (const status of ["suspended", "banned", "deleted", "ineligible"]) {
      as({ status }, "admin");
      expect(await isAdmin(), status).toBe(false);
    }
    as(null, "admin");
    expect(await isAdmin()).toBe(false);
    as({ status: "active" }, "admin", false);
    expect(await isAdmin()).toBe(false);
    as({ status: "active" });
    expect(await isAdmin()).toBe(false);
  });
});
