import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));
// onboarding.ts pulls in action.ts, which imports getViewer, the env and the real database.
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const { profiles, questions, zcta } = await import("~/server/db/schema");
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

  it("resolves for an unknown id", async () => {
    await expect(eraseAccount(t.db, "clerk_nobody")).resolves.toBeUndefined();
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
});
