import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type ConnectionType, describeTypes } from "~/lib/reveal";
import { createTestDb } from "../helpers/db";
import { memoryPhotoStore } from "../helpers/photo-store";

vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const t = await createTestDb();
const s = await import("~/server/db/schema");
const q = await import("~/server/services/quests");
const rv = await import("~/server/services/reveal");
const r = await import("~/server/services/reports");
const deck = await import("~/server/services/deck");
const { eraseAccount } = await import("~/server/services/account");
afterAll(() => t.close());

let ana: string;
let ben: string;
let questId: string;

async function member(name: string) {
  const [row] = await t.db
    .insert(s.profiles)
    .values({
      clerkUserId: name,
      zip: "11216",
      onboardedAt: new Date(),
      birthDate: "1990-01-01",
      firstName: name,
      city: `${name}ville`,
      bio: `${name}'s bio`,
      photoBlobKey: `photos/${name}.jpg`,
    })
    .returning();
  if (!row) throw new Error("no profile");
  await t.db.insert(s.questions).values(
    [1, 2, 3, 4, 5, 6, 7].map((position) => ({
      userId: row.userId,
      position,
      text: `${name} asks number ${position}?`,
    })),
  );
  return row.userId;
}

beforeEach(async () => {
  await t.query("truncate profiles, domain_events, zcta cascade");
  await t.query("insert into zcta (zip, lat, lng) values ('11216', 40, -73)");
  ben = await member("Ben");
  ana = await member("Ana");
  const card = await deck.nextCard(t.db, ana);
  ({ questId } = await q.startQuest(t.db, ana, {
    card: card?.id ?? "",
    body: "Answer 1",
  }));
  for (let ordinal = 2; ordinal <= 14; ordinal++) {
    await q.answerIon(t.db, ordinal % 2 ? ana : ben, {
      questId,
      ordinal,
      body: `Answer ${ordinal}`,
    });
  }
});

const seal = (who: string, ...choices: ConnectionType[]) =>
  rv.sealChoices(t.db, who, { questId, choices });
const view = (who: string) => q.getQuest(t.db, who, questId);
const section = async (who: string) =>
  (await q.listQuests(t.db, who)).quests[0]?.section;
const end = (who: string) =>
  t.db.transaction((tx) => q.endQuest(tx, who, questId, "end_kindly"));
const connectionId = async () =>
  (await view(ana))?.connectionId ?? "00000000-0000-4000-8000-000000000000";
const choicesLeft = () => t.db.select().from(s.connectionChoices);
async function match() {
  await seal(ana, "platonic", "penpal");
  await seal(ben, "platonic");
  return connectionId();
}

describe("choosing", () => {
  it("only opens after fourteen answers", async () => {
    await t.db.update(s.quests).set({ state: "open" });
    await expect(seal(ana, "penpal")).rejects.toMatchObject({
      error: "conflict",
    });
  });

  it("never tells anyone that the other person has chosen", async () => {
    const before = [await view(ben), await q.listQuests(t.db, ben)];
    await seal(ana, "penpal");
    expect([await view(ben), await q.listQuests(t.db, ben)]).toEqual(before);
    expect((await view(ana))?.stage).toBe("chosen");
    expect([await section(ana), await section(ben)]).toEqual([
      "theirs",
      "choose",
    ]);
    expect(await rv.listConnections(t.db, ben)).toEqual([]);
  });

  it("keeps only what both chose, and deletes both answers", async () => {
    const id = await match();
    expect(await choicesLeft()).toEqual([]);
    for (const who of [ana, ben]) {
      expect(await view(who)).toMatchObject({
        stage: "matched",
        connectionId: id,
      });
      expect(await section(who)).toBe("connected");
      expect((await rv.getConnection(t.db, who, id))?.types).toEqual([
        "platonic",
      ]);
    }
    const events = JSON.stringify(await t.db.select().from(s.domainEvents));
    expect(events).not.toMatch(/penpal|platonic|activity/);
  });

  it("counts the first answer when it is sent twice", async () => {
    await seal(ana);
    await seal(ana, "penpal");
    await seal(ben, "penpal");
    expect((await view(ana))?.stage).toBe("closed");
  });

  it.each([
    ["different things", ["penpal"], ["platonic"]],
    ["nothing at all", [], []],
  ] as [
    string,
    ConnectionType[],
    ConnectionType[],
  ][])("closes kindly when they chose %s, readable for 30 days", async (_name, mine, theirs) => {
    await seal(ana, ...mine);
    await seal(ben, ...theirs);
    expect(await choicesLeft()).toEqual([]);
    for (const who of [ana, ben]) {
      expect(await view(who)).toMatchObject({
        stage: "closed",
        connectionId: null,
      });
      expect(await q.getMessages(t.db, who, questId, 3)).toHaveLength(1);
      expect(await q.canReportEnded(t.db, who, questId)).toBe(false);
    }
    await expect(
      q.replyInIon(t.db, ana, { questId, ordinal: 1, body: "Hi" }),
    ).rejects.toMatchObject({ error: "conflict" });
    await t.db
      .update(s.quests)
      .set({ removedFromViewAt: sql`now() - interval '1 minute'` });
    expect(await view(ana)).toBeNull();
    expect(await q.listQuests(t.db, ana)).toEqual({ quests: [], ended: [] });
  });

  it("is refused to anyone else, and forgotten if the quest ends first", async () => {
    const eve = await member("Eve");
    await expect(seal(eve, "penpal")).rejects.toMatchObject({
      error: "not_found",
    });
    await seal(ana, "penpal");
    await end(ben);
    expect(await choicesLeft()).toEqual([]);
    await expect(seal(ben, "penpal")).rejects.toMatchObject({
      error: "not_found",
    });
  });
});

describe("a connection", () => {
  it("shows each the other's profile, without the birth date, zip or any id", async () => {
    const id = await match();
    const seen = await rv.getConnection(t.db, ana, id);
    expect(seen?.person).toEqual({
      firstName: "Ben",
      age: expect.any(Number),
      city: "Benville",
      pronouns: null,
      bio: "Ben's bio",
      interests: [],
      hasPhoto: true,
    });
    expect(JSON.stringify(seen)).not.toMatch(
      new RegExp(`1990|11216|photos/|${ana}|${ben}`),
    );
    expect(await rv.connectionPhotoKey(t.db, ana, id)).toBe("photos/Ben.jpg");
    expect(await rv.connectionPhotoKey(t.db, ben, id)).toBe("photos/Ana.jpg");
  });

  it("is closed to everyone else", async () => {
    const id = await match();
    const eve = await member("Eve");
    expect(await rv.getConnection(t.db, eve, id)).toBeNull();
    expect(await rv.connectionPhotoKey(t.db, eve, id)).toBeNull();
    await expect(
      rv.saveContact(t.db, eve, { connectionId: id, contact: "x" }),
    ).rejects.toMatchObject({ error: "not_found" });
  });

  it("passes contact details to the other person only, and can take them back", async () => {
    const id = await match();
    const save = (who: string, contact: string) =>
      rv.saveContact(t.db, who, { connectionId: id, contact });
    await save(ana, "  ana@example.com ");
    await save(ben, "212 555 0142");
    expect(await rv.getConnection(t.db, ana, id)).toMatchObject({
      myContact: "ana@example.com",
      theirContact: "212 555 0142",
    });
    expect(await rv.getConnection(t.db, ben, id)).toMatchObject({
      myContact: "212 555 0142",
      theirContact: "ana@example.com",
    });
    await save(ana, " ");
    expect((await rv.getConnection(t.db, ben, id))?.theirContact).toBeNull();
    await expect(save(ana, "a".repeat(201))).rejects.toMatchObject({
      error: "invalid_input",
    });
    const events = JSON.stringify(await t.db.select().from(s.domainEvents));
    expect(events).not.toMatch(/example|0142/);
  });

  it.each([
    "removed",
    "reported",
    "deleted",
    "suspended",
  ])("closes for both at once when it is %s", async (how) => {
    const id = await match();
    await rv.saveContact(t.db, ben, { connectionId: id, contact: "call me" });
    if (how === "removed") await end(ben);
    if (how === "reported") {
      await r.reportQuest(t.db, ana, questId, { reason: "sexual" });
    }
    if (how === "deleted") {
      await eraseAccount(t.db, "Ben", memoryPhotoStore());
      const [row] = await t.db.select().from(s.connections);
      expect([row?.contactLo, row?.contactHi]).toEqual([null, null]);
    }
    if (how === "suspended") {
      await t.db
        .update(s.profiles)
        .set({ status: "suspended" })
        .where(eq(s.profiles.userId, ben));
      await t.db.transaction((tx) => q.endAllQuests(tx, ben, "moderation"));
    }
    for (const who of [ana, ben]) {
      expect(await rv.getConnection(t.db, who, id)).toBeNull();
      expect(await rv.connectionPhotoKey(t.db, who, id)).toBeNull();
      expect(await rv.listConnections(t.db, who)).toEqual([]);
      expect(await view(who)).toBeNull();
    }
  });

  it("lets a reviewer see the photo only while a report from a match is open", async () => {
    await match();
    await r.reportQuest(t.db, ana, questId, { reason: "sexual" });
    const [report] = await r.openReports(t.db);
    expect(report?.evidence.connected).toEqual({ bio: "Ben's bio" });
    const id = report?.id ?? "";
    expect(await r.reportedPhotoKey(t.db, id)).toBe("photos/Ben.jpg");
    await r.resolveReport(t.db, ana, id, "dismiss");
    expect(await r.reportedPhotoKey(t.db, id)).toBeNull();
  });

  it("gives a reviewer no photo when the two never connected", async () => {
    await r.reportQuest(t.db, ana, questId, { reason: "other" });
    const [report] = await r.openReports(t.db);
    expect(report?.evidence.connected).toBeUndefined();
    expect(await r.reportedPhotoKey(t.db, report?.id ?? "")).toBeNull();
  });

  it("is purged with its quest, 90 days after it ends", async () => {
    await match();
    expect(await q.purgeQuests(t.db)).toBe(0);
    await end(ana);
    await t.db
      .update(s.quests)
      .set({ safetyPurgeAt: sql`now() - interval '1 minute'` });
    expect(await q.purgeQuests(t.db)).toBe(1);
    expect(await t.db.select().from(s.connections)).toEqual([]);
  });
});

it("names what two people share", () => {
  expect(describeTypes(["platonic", "penpal"])).toBe("Penpals and friends");
  expect(describeTypes(["activity_partner"])).toBe("Activity partners");
});
