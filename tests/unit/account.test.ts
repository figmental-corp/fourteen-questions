import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));
// onboarding.ts pulls in action.ts, which imports getViewer, the env and the real database.
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const {
  deckCards,
  discoveryPool,
  domainEvents,
  profiles,
  questQuestionSets,
  questions,
  quests,
  viewerMarks,
  zcta,
} = await import("~/server/db/schema");
const { eraseAccount } = await import("~/server/services/account");
const { ensureProfile } = await import("~/server/services/onboarding");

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

let n = 0;
/** A fully filled-in profile with two current questions. */
async function seed() {
  const clerkUserId = `clerk_${++n}_${Math.random()}`;
  const { userId } = await ensureProfile(t.db, clerkUserId);
  await t.db
    .update(profiles)
    .set({
      birthDate: "1990-05-05",
      zip: "11216",
      lat: 40.67,
      lng: -73.95,
      firstName: "Sam",
      city: "Brooklyn",
      bio: "Hello there",
      pronouns: "they/them",
      contactMethods: [{ kind: "email", value: "sam@example.com" }],
      interests: ["chess", "hiking"],
      photoBlobKey: "photos/sam.jpg",
    })
    .where(eq(profiles.userId, userId));
  await t.db.insert(questions).values([
    { userId, position: 1, text: "What is your favorite place?" },
    { userId, position: 2, text: "What scares you?" },
  ]);
  return { clerkUserId, userId };
}
const profileOf = async (userId: string) => {
  const [row] = await t.db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  if (!row) throw new Error("profile not found");
  return row;
};
const questionsOf = (userId: string) =>
  t.db.select().from(questions).where(eq(questions.userId, userId));

describe("eraseAccount", () => {
  it("clears private details and deletes questions", async () => {
    const { clerkUserId, userId } = await seed();
    await eraseAccount(t.db, clerkUserId);
    const p = await profileOf(userId);
    expect(p.status).toBe("deleted");
    expect(p.deletedAt).toBeInstanceOf(Date);
    expect(p.birthDate).toBeNull();
    expect(p.zip).toBeNull();
    expect(p.lat).toBeNull();
    expect(p.lng).toBeNull();
    expect(p.firstName).toBeNull();
    expect(p.city).toBeNull();
    expect(p.bio).toBeNull();
    expect(p.pronouns).toBeNull();
    expect(p.contactMethods).toEqual([]);
    expect(p.interests).toEqual([]);
    expect(await questionsOf(userId)).toHaveLength(0);
  });

  it("keeps the first deletedAt when repeated", async () => {
    const { clerkUserId, userId } = await seed();
    await eraseAccount(t.db, clerkUserId);
    const first = (await profileOf(userId)).deletedAt;
    await new Promise((r) => setTimeout(r, 20));
    await eraseAccount(t.db, clerkUserId);
    expect((await profileOf(userId)).deletedAt).toEqual(first);
  });

  it("leaves other people's data alone", async () => {
    const a = await seed();
    const b = await seed();
    await eraseAccount(t.db, a.clerkUserId);
    const p = await profileOf(b.userId);
    expect(p.status).toBe("active");
    expect(p.deletedAt).toBeNull();
    expect(p.birthDate).toBe("1990-05-05");
    expect(p.zip).toBe("11216");
    expect(p.firstName).toBe("Sam");
    expect(p.interests).toEqual(["chess", "hiking"]);
    expect(await questionsOf(b.userId)).toHaveLength(2);
  });

  it("erases someone whose questions other tables point at", async () => {
    const a = await seed();
    const b = await seed();
    const [qa] = await questionsOf(a.userId);
    if (!qa) throw new Error("no question");
    await t.db
      .insert(discoveryPool)
      .values({ authorId: a.userId, q1Id: qa.id, lat: 40.67, lng: -73.95 });
    await t.db.insert(deckCards).values({
      viewerId: b.userId,
      authorId: a.userId,
      questionId: qa.id,
      deckDate: "2027-01-01",
      position: 1,
    });
    await t.db.insert(viewerMarks).values({
      viewerId: b.userId,
      authorId: a.userId,
      kind: "save",
      questionId: qa.id,
    });
    const [lo, hi] = [a.userId, b.userId].sort() as [string, string];
    const [quest] = await t.db
      .insert(quests)
      .values({
        hostId: a.userId,
        guestId: b.userId,
        userLo: lo,
        userHi: hi,
        hostAlias: "A",
        guestAlias: "B",
      })
      .returning();
    if (!quest) throw new Error("no quest");
    await t.db.insert(questQuestionSets).values({
      questId: quest.id,
      userId: a.userId,
      position: 1,
      text: qa.text,
      sourceQuestionId: qa.id,
    });

    await eraseAccount(t.db, a.clerkUserId);

    expect(await questionsOf(a.userId)).toHaveLength(0);
    expect(
      await t.db
        .select()
        .from(discoveryPool)
        .where(eq(discoveryPool.authorId, a.userId)),
    ).toHaveLength(0);
    expect(
      await t.db
        .select()
        .from(deckCards)
        .where(inArray(deckCards.authorId, [a.userId])),
    ).toHaveLength(0);
    expect(
      await t.db
        .select()
        .from(viewerMarks)
        .where(inArray(viewerMarks.authorId, [a.userId])),
    ).toHaveLength(0);
    const [set] = await t.db
      .select()
      .from(questQuestionSets)
      .where(eq(questQuestionSets.questId, quest.id));
    expect(set?.sourceQuestionId).toBeNull();
    expect(set?.text).toBe(qa.text);
    expect((await profileOf(a.userId)).status).toBe("deleted");
  });

  it("stays deleted when user.created arrives after user.deleted", async () => {
    const clerkUserId = `clerk_late_${Math.random()}`;
    await eraseAccount(t.db, clerkUserId);
    const v = await ensureProfile(t.db, clerkUserId);
    expect(v.status).toBe("deleted");
    expect(v.deletedAt).toBeInstanceOf(Date);
    const events = await t.db
      .select()
      .from(domainEvents)
      .where(eq(domainEvents.userId, v.userId));
    expect(events.filter((e) => e.name === "signup_completed")).toHaveLength(0);
  });

  it("keeps one tombstone when an unknown id is erased twice", async () => {
    const clerkUserId = `clerk_twice_${Math.random()}`;
    await eraseAccount(t.db, clerkUserId);
    const [first] = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.clerkUserId, clerkUserId));
    await new Promise((r) => setTimeout(r, 20));
    await eraseAccount(t.db, clerkUserId);
    const rows = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.clerkUserId, clerkUserId));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe("deleted");
    expect(rows[0]?.deletedAt).toEqual(first?.deletedAt);
  });
});
