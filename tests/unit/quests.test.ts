import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pickAliases } from "~/lib/aliases";
import { MESSAGE_MAX, messageProblem } from "~/lib/message-rules";
import { createTestDb } from "../helpers/db";
import { untouchablePhotoStore } from "../helpers/photo-store";

vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const t = await createTestDb();
const s = await import("~/server/db/schema");
const deck = await import("~/server/services/deck");
const q = await import("~/server/services/quests");
const r = await import("~/server/services/reports");
const { saveQuestion } = await import("~/server/services/questions");
const { eraseAccount } = await import("~/server/services/account");
afterAll(() => t.close());

beforeEach(async () => {
  await t.query("truncate profiles, domain_events, zcta cascade");
  await t.query("insert into zcta (zip, lat, lng) values ('11216', 40, -73)");
});

/** A member with seven questions: "<name> asks number 1?" and so on. */
async function member(name: string) {
  const [row] = await t.db
    .insert(s.profiles)
    .values({ clerkUserId: name, zip: "11216", onboardedAt: new Date() })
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
const card = async (viewer: string, now?: Date) => {
  const c = await deck.nextCard(t.db, viewer, now);
  if (!c) throw new Error("no card");
  return c;
};
const start = async (guest: string, body = "My answer") =>
  (await q.startQuest(t.db, guest, { card: (await card(guest)).id, body }))
    .questId;
const quest = async (id: string) => {
  const [row] = await t.db.select().from(s.quests).where(eq(s.quests.id, id));
  if (!row) throw new Error("no quest");
  return row;
};
const view = async (user: string, id: string) => {
  const v = await q.getQuest(t.db, user, id);
  if (!v) throw new Error("no view");
  return v;
};
const end = (user: string, id: string) =>
  t.db.transaction((tx) => q.endQuest(tx, user, id, "end_kindly"));
const edit = (userId: string, position: number, text: string) =>
  saveQuestion(t.db, userId, { position, text });
/** Timestamps within one test must differ. */
const tick = () => new Promise((done) => setTimeout(done, 5));

describe("the deck", () => {
  it("shows other members, never yourself, and keeps the card on reload", async () => {
    const ana = await member("Ana");
    expect(await deck.nextCard(t.db, ana)).toBeNull();
    await member("Ben");
    const first = await card(ana);
    expect(first.text).toBe("Ben asks number 1?");
    expect(await card(ana)).toEqual(first);
    expect(Object.keys(first).sort()).toEqual(["id", "text"]);
  });

  it("moves on after a skip, and the card can return another day", async () => {
    const ana = await member("Ana");
    await member("Ben");
    await member("Cal");
    const seen = [];
    for (let i = 0; i < 2; i++) {
      const c = await card(ana);
      seen.push(c.text);
      await deck.skipCard(t.db, ana, c.id);
    }
    expect(seen.sort()).toEqual(["Ben asks number 1?", "Cal asks number 1?"]);
    expect(await deck.nextCard(t.db, ana)).toBeNull();
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    expect(await deck.nextCard(t.db, ana, tomorrow)).not.toBeNull();
  });

  it("never shows a hidden pair to each other again", async () => {
    const ana = await member("Ana");
    const ben = await member("Ben");
    await deck.hideCard(t.db, ana, (await card(ana)).id);
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    expect(await deck.nextCard(t.db, ana, tomorrow)).toBeNull();
    expect(await deck.nextCard(t.db, ben)).toBeNull();
  });

  it("deals at most 12 a day", async () => {
    const ana = await member("Ana");
    for (let i = 0; i < 14; i++) await member(`P${i}`);
    for (let i = 0; i < deck.CARDS_PER_DAY; i++) {
      await deck.skipCard(t.db, ana, (await card(ana)).id);
    }
    expect(await deck.nextCard(t.db, ana)).toBeNull();
  });

  it.each([
    ["suspended", { status: "suspended" as const }],
    ["not onboarded", { onboardedAt: null }],
    ["long gone", { lastActiveAt: new Date(Date.now() - 31 * 864e5) }],
  ])("leaves out someone %s, even after their card was shown", async (_n, set) => {
    const ana = await member("Ana");
    const ben = await member("Ben");
    const c = await card(ana);
    await t.db.update(s.profiles).set(set).where(eq(s.profiles.userId, ben));
    expect(await deck.nextCard(t.db, ana)).toBeNull();
    await expect(
      q.startQuest(t.db, ana, { card: c.id, body: "Hi" }),
    ).rejects.toMatchObject({ error: "conflict" });
  });

  it("leaves out someone with a question that was sent back", async () => {
    const ana = await member("Ana");
    const ben = await member("Ben");
    await t.db
      .update(s.questions)
      .set({ modStatus: "needs_edit" })
      .where(and(eq(s.questions.userId, ben), eq(s.questions.position, 4)));
    expect(await deck.nextCard(t.db, ana)).toBeNull();
  });

  it("drops a card whose question was sent back, even once it's fixed", async () => {
    const ana = await member("Ana");
    const ben = await member("Ben");
    await card(ana);
    await t.db
      .update(s.questions)
      .set({ modStatus: "needs_edit" })
      .where(and(eq(s.questions.userId, ben), eq(s.questions.position, 1)));
    await edit(ben, 1, "What would you teach a stranger?");
    expect(await deck.nextCard(t.db, ana)).toBeNull();
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    expect((await card(ana, tomorrow)).text).toBe(
      "What would you teach a stranger?",
    );
  });

  it("refuses someone else's card, a made-up one, and one not yet shown", async () => {
    const ana = await member("Ana");
    await member("Ben");
    await member("Cal");
    const c = await card(ana);
    const [date, n] = c.id.split(".");
    for (const id of [
      "",
      "x.1",
      "2027-99-99.1",
      `${date}.${n === "1" ? 2 : 1}`,
    ]) {
      await expect(deck.skipCard(t.db, ana, id)).rejects.toMatchObject({
        error: "not_found",
      });
    }
    const dee = await member("Dee");
    await expect(deck.skipCard(t.db, dee, c.id)).rejects.toMatchObject({
      error: "not_found",
    });
  });
});

describe("starting a quest", () => {
  it("records the answer, asks the guest's first question, and makes it the host's move", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const id = await start(ana, "  I grew up by the sea.\r\n\r\n\r\nYou?  ");
    expect(await quest(id)).toMatchObject({
      hostId: ben,
      guestId: ana,
      state: "open",
      answeredCount: 1,
      waitingOn: ben,
    });
    const host = await view(ben, id);
    expect(host).toMatchObject({ myMove: 2, canPass: true, answered: 1 });
    expect(host.ions).toEqual([
      {
        ordinal: 1,
        question: "Ben asks number 1?",
        askedByMe: true,
        answer: "I grew up by the sea.\n\nYou?",
        replies: 0,
        unread: 1,
      },
      {
        ordinal: 2,
        question: "Ana asks number 1?",
        askedByMe: false,
        answer: null,
        replies: 0,
        unread: 0,
      },
    ]);
    const guest = await view(ana, id);
    expect(guest).toMatchObject({ myMove: null, canPass: false });
    expect(guest.alias).not.toBe(host.alias);
    // Neither view says who the other person is.
    expect(JSON.stringify(host)).not.toContain(ana);
    expect(JSON.stringify(guest)).not.toContain(ben);
  });

  it("stops someone suspended after the request began", async () => {
    await member("Ben");
    const ana = await member("Ana");
    const { id } = await card(ana);
    await t.db
      .update(s.profiles)
      .set({ status: "suspended" })
      .where(eq(s.profiles.userId, ana));
    await expect(
      q.startQuest(t.db, ana, { card: id, body: "Hi" }),
    ).rejects.toMatchObject({ error: "forbidden" });
  });

  it("can't be started twice, in either direction, even after it ends", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const benSees = await card(ben);
    const c = await card(ana);
    const { questId } = await q.startQuest(t.db, ana, {
      card: c.id,
      body: "Hi",
    });
    await expect(
      q.startQuest(t.db, ana, { card: c.id, body: "Hi" }),
    ).rejects.toMatchObject({ error: "not_found" });
    await expect(
      q.startQuest(t.db, ben, { card: benSees.id, body: "Hi" }),
    ).rejects.toMatchObject({ error: "conflict" });
    await end(ana, questId);
    expect(await deck.nextCard(t.db, ana)).toBeNull();
    expect(await deck.nextCard(t.db, ben)).toBeNull();
  });

  it("pauses a card once two answers wait for a first reply", async () => {
    const ben = await member("Ben");
    for (const name of ["Ana", "Cal"]) {
      const guest = await member(name);
      // Only Ben's card, whoever else is there.
      for (;;) {
        const c = await card(guest);
        if (c.text.startsWith("Ben")) {
          await q.startQuest(t.db, guest, { card: c.id, body: "Hi" });
          break;
        }
        await deck.skipCard(t.db, guest, c.id);
      }
    }
    const dee = await member("Dee");
    const texts = [];
    for (;;) {
      const c = await deck.nextCard(t.db, dee);
      if (!c) break;
      texts.push(c.text);
      await deck.skipCard(t.db, dee, c.id);
    }
    expect(texts.sort()).toEqual(["Ana asks number 1?", "Cal asks number 1?"]);
    expect(await q.isFull(t.db, ben)).toBe(false);
  });

  it("stops at five open quests, and ending one makes room", async () => {
    const ana = await member("Ana");
    for (let i = 0; i < 6; i++) await member(`P${i}`);
    const ids = [];
    for (let i = 0; i < 5; i++) ids.push(await start(ana));
    expect(await q.isFull(t.db, ana)).toBe(true);
    await expect(start(ana)).rejects.toMatchObject({
      error: "conflict",
      message: q.VIEWER_FULL_MESSAGE,
    });
    await end(ana, ids[0] ?? "");
    await start(ana);
  });
});

describe("questions can't be tailored (D-46)", () => {
  const SNEAKY = "I love D&D too! What is your favorite class?";

  it("uses the guest's questions from before they saw the card", async () => {
    await member("Ben");
    const ana = await member("Ana");
    const c = await card(ana);
    await tick();
    await edit(ana, 1, SNEAKY);
    await edit(ana, 2, `${SNEAKY} Really?`);
    const { questId } = await q.startQuest(t.db, ana, {
      card: c.id,
      body: "Hi",
    });
    const sets = await t.db
      .select()
      .from(s.questQuestionSets)
      .where(eq(s.questQuestionSets.questId, questId));
    expect(sets).toHaveLength(14);
    expect(sets.map((x) => x.text).join()).not.toContain("D&D");
    expect((await view(ana, questId)).ions[1]?.question).toBe(
      "Ana asks number 1?",
    );
  });

  it("still does when the card was skipped and comes back another day", async () => {
    await member("Ben");
    const ana = await member("Ana");
    await deck.skipCard(t.db, ana, (await card(ana)).id);
    await tick();
    await edit(ana, 1, SNEAKY);
    const c = await card(ana, new Date(Date.now() + 24 * 3600 * 1000));
    const { questId } = await q.startQuest(t.db, ana, {
      card: c.id,
      body: "Hi",
    });
    expect((await view(ana, questId)).ions[1]?.question).toBe(
      "Ana asks number 1?",
    );
  });

  it("uses what a host had before they saw the guest's card", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    await card(ben); // Ben sees Ana's question…
    await tick();
    await edit(ben, 1, SNEAKY); // …and changes his own.
    await edit(ben, 2, `${SNEAKY} Really?`);
    const c = await card(ana);
    expect(c.text).toBe("Ben asks number 1?");
    const { questId } = await q.startQuest(t.db, ana, {
      card: c.id,
      body: "Hi",
    });
    await q.answerIon(t.db, ben, { questId, ordinal: 2, body: "Yes" });
    expect((await view(ana, questId)).ions[2]?.question).toBe(
      "Ben asks number 2?",
    );
  });

  it("keeps the host's question as it was on the card, and uses edits for new people", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const c = await card(ana);
    await tick();
    await edit(ben, 1, "What is the best smell in the world?");
    const { questId } = await q.startQuest(t.db, ana, {
      card: c.id,
      body: "Hi",
    });
    expect((await view(ana, questId)).ions[0]?.question).toBe(
      "Ben asks number 1?",
    );
    const cal = await member("Cal");
    const texts = [];
    for (;;) {
      const next = await deck.nextCard(t.db, cal);
      if (!next) break;
      texts.push(next.text);
      await deck.skipCard(t.db, cal, next.id);
    }
    expect(texts).toContain("What is the best smell in the world?");
  });

  it("ignores edits once it has started", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    for (let p = 1; p <= 7; p++) await edit(ben, p, `${SNEAKY} ${p}?`);
    await q.answerIon(t.db, ben, { questId, ordinal: 2, body: "Yes" });
    expect((await view(ana, questId)).ions[2]?.question).toBe(
      "Ben asks number 2?",
    );
  });
});

describe("a whole quest", () => {
  it("alternates through all fourteen, never showing a question early", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    for (let ordinal = 2; ordinal <= 14; ordinal++) {
      const [mover, other] = ordinal % 2 === 0 ? [ben, ana] : [ana, ben];
      const before = await view(mover, questId);
      expect(before.myMove).toBe(ordinal);
      expect(before.ions).toHaveLength(ordinal);
      expect((await view(other, questId)).myMove).toBeNull();
      await expect(
        q.answerIon(t.db, other, { questId, ordinal, body: "Me first" }),
      ).rejects.toMatchObject({ error: "conflict" });
      await q.answerIon(t.db, mover, { questId, ordinal, body: `A${ordinal}` });
      // A double tap can't answer the next one too.
      await expect(
        q.answerIon(t.db, mover, { questId, ordinal, body: "Again" }),
      ).rejects.toMatchObject({ error: "conflict" });
    }
    const done = await view(ana, questId);
    expect(done).toMatchObject({ stage: "choose", answered: 14, myMove: null });
    expect(done.ions.map((i) => i.question)).toEqual(
      [1, 2, 3, 4, 5, 6, 7].flatMap((n) => [
        `Ben asks number ${n}?`,
        `Ana asks number ${n}?`,
      ]),
    );
    expect(await quest(questId)).toMatchObject({
      state: "choosing",
      waitingOn: null,
    });
    // Finished quests leave room for new ones, and can still be talked in.
    expect(await q.isFull(t.db, ana)).toBe(false);
    await q.replyInIon(t.db, ben, { questId, ordinal: 3, body: "Loved it" });
    const events = await t.db.select().from(s.domainEvents);
    expect(events.filter((e) => e.name === "quest_completed")).toHaveLength(1);
    expect(JSON.stringify(events)).not.toMatch(/asks number|A13|Loved/);
  });
});

describe("replies", () => {
  it("go back and forth without changing whose move it is, and get read", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    const say = (who: string, body: string, ordinal = 1) =>
      q.replyInIon(t.db, who, { questId, ordinal, body });
    await say(ben, "Which sea?");
    await say(ana, "The cold one");
    expect((await quest(questId)).waitingOn).toBe(ben);
    expect(await q.getMessages(t.db, ben, questId, 1)).toMatchObject([
      { mine: false, body: "My answer" },
      { mine: true, body: "Which sea?" },
      { mine: false, body: "The cold one" },
    ]);
    await expect(say(ana, "Early", 2)).rejects.toMatchObject({
      error: "conflict",
    });
    const unread = async (who: string) =>
      (await q.listQuests(t.db, who)).quests[0]?.unread;
    expect(await unread(ben)).toBe(2);
    const shown = await q.getMessages(t.db, ben, questId, 1);
    await tick();
    await say(ana, "Arrived after the page loaded");
    await q.markRead(t.db, ana, { questId, ordinal: 1 });
    expect(await unread(ben)).toBe(3);
    // The quest page shows answers, not replies.
    await q.markRead(t.db, ben, { questId, ordinal: 1 });
    expect(await unread(ben)).toBe(2);
    const upTo = shown.at(-1)?.id;
    await q.markRead(t.db, ben, { questId, ordinal: 1, upTo });
    expect(await unread(ben)).toBe(1);
  });

  it("sent twice in a row, as after a lost connection, arrive once", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    for (const who of [ana, ana, ben, ana]) {
      await q.replyInIon(t.db, who, { questId, ordinal: 1, body: "Same" });
      await tick();
    }
    const said = await q.getMessages(t.db, ana, questId, 1);
    expect(said.map((m) => m.mine)).toEqual([true, true, false, true]);
  });

  it("stop at 60 an hour", async () => {
    await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    await t.query(
      `insert into messages (id, ion_id, quest_id, sender_id, kind, body)
       select gen_random_uuid(), i.id, i.quest_id, $1, 'reply', 'x'
       from ions i, generate_series(1, 59) where i.ordinal = 1`,
      [ana],
    );
    await expect(
      q.replyInIon(t.db, ana, { questId, ordinal: 1, body: "One more" }),
    ).rejects.toMatchObject({ error: "rate_limited" });
  });
});

describe("privacy between people", () => {
  it("lets nobody outside a quest see or touch it", async () => {
    await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    const eve = await member("Eve");
    expect(await q.getQuest(t.db, eve, questId)).toBeNull();
    expect(await q.getQuest(t.db, eve, "not-an-id")).toBeNull();
    expect(await q.getMessages(t.db, eve, questId, 1)).toEqual([]);
    expect(await q.listQuests(t.db, eve)).toEqual({ quests: [], ended: [] });
    const notFound = { error: "not_found" };
    await expect(
      q.answerIon(t.db, eve, { questId, ordinal: 2, body: "Hi" }),
    ).rejects.toMatchObject(notFound);
    await expect(
      q.replyInIon(t.db, eve, { questId, ordinal: 1, body: "Hi" }),
    ).rejects.toMatchObject(notFound);
    await expect(end(eve, questId)).rejects.toMatchObject(notFound);
    await expect(
      r.reportQuest(t.db, eve, questId, { reason: "other" }),
    ).rejects.toMatchObject(notFound);
    await q.markRead(t.db, eve, { questId, ordinal: 1 });
    expect(
      (await t.db.select().from(s.messages)).every((m) => m.readAt === null),
    ).toBe(true);
  });
});

describe("ending", () => {
  it("removes it for both and tells the other person only that it ended", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    await q.answerIon(t.db, ben, { questId, ordinal: 2, body: "Hi" });
    const { alias } = await view(ana, questId);
    await end(ben, questId);
    for (const who of [ana, ben]) {
      expect(await q.getQuest(t.db, who, questId)).toBeNull();
      expect(await q.getMessages(t.db, who, questId, 1)).toEqual([]);
    }
    expect(await q.listQuests(t.db, ana)).toEqual({
      quests: [],
      ended: [{ id: questId, alias }],
    });
    expect(await q.listQuests(t.db, ben)).toEqual({ quests: [], ended: [] });
    await expect(
      q.replyInIon(t.db, ana, { questId, ordinal: 1, body: "Wait" }),
    ).rejects.toMatchObject({ error: "not_found" });
    expect(await quest(questId)).toMatchObject({
      state: "ended",
      endReason: "end_kindly",
      endedBy: ben,
    });
  });

  it("counts as passing when the host hasn't answered yet", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    await end(ben, questId);
    expect((await quest(questId)).state).toBe("declined");
  });

  it("happens when an account is deleted", async () => {
    await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana);
    const { alias } = await view(ana, questId);
    await eraseAccount(t.db, "Ben", untouchablePhotoStore);
    expect((await q.listQuests(t.db, ana)).ended).toEqual([
      { id: questId, alias },
    ]);
    expect(await quest(questId)).toMatchObject({
      endReason: "account_deleted",
    });
  });
});

describe("reports", () => {
  it("end the quest, keep a copy, and reach a reviewer without naming anyone", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const questId = await start(ana, "Something awful");
    await r.reportQuest(t.db, ben, questId, {
      reason: "harassment",
      details: "  Not ok  ",
    });
    expect(await q.getQuest(t.db, ana, questId)).toBeNull();
    const [report] = await r.openReports(t.db);
    expect(report).toMatchObject({
      reason: "harassment",
      details: "Not ok",
      total: 1,
      evidence: {
        ions: [
          {
            ordinal: 1,
            question: "Ben asks number 1?",
            messages: [{ from: "reported", body: "Something awful" }],
          },
          { ordinal: 2, messages: [] },
        ],
      },
    });
    expect(JSON.stringify(report)).not.toMatch(new RegExp(`${ana}|${ben}`));
    expect(await t.db.select().from(s.blocks)).toMatchObject([
      { blockerId: ben, blockedId: ana, source: "report" },
    ]);
  });

  it("still work after the other person ended it, once each", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const eve = await member("Eve");
    const questId = await start(ana, "Something awful");
    expect(await q.canReportEnded(t.db, ben, questId)).toBe(false);
    await end(ana, questId);
    const mine = await quest(questId);
    const host = mine.hostId;
    const stranger = host === ben ? eve : ben;
    expect(await q.canReportEnded(t.db, host, questId)).toBe(true);
    expect(await q.canReportEnded(t.db, stranger, questId)).toBe(false);
    await expect(
      r.reportQuest(t.db, stranger, questId, { reason: "other" }),
    ).rejects.toMatchObject({ error: "not_found" });
    for (let i = 0; i < 2; i++) {
      await r.reportQuest(t.db, host, questId, { reason: "harassment" });
    }
    const open = await r.openReports(t.db);
    expect(open).toHaveLength(1);
    expect(JSON.stringify(open[0]?.evidence)).toContain("Something awful");
    expect(await quest(questId)).toMatchObject({
      endedBy: ana,
      endReason: "end_kindly",
    });
    expect(await q.canReportEnded(t.db, host, questId)).toBe(false);
    expect((await q.listQuests(t.db, host)).ended).toEqual([]);
  });

  it("count only the reported person's reports", async () => {
    const ana = await member("Ana");
    await member("Ben");
    await member("Cal");
    for (let i = 0; i < 2; i++) {
      await r.reportCard(t.db, ana, (await card(ana)).id, { reason: "other" });
    }
    expect((await r.openReports(t.db)).map((x) => x.total)).toEqual([1, 1]);
  });

  it("about a card hide that person for good and put urgent ones first", async () => {
    const ana = await member("Ana");
    await member("Ben");
    await r.reportCard(t.db, ana, (await card(ana)).id, { reason: "other" });
    expect(await deck.nextCard(t.db, ana)).toBeNull();
    await member("Cal");
    await r.reportCard(t.db, ana, (await card(ana)).id, { reason: "underage" });
    const open = await r.openReports(t.db);
    expect(open.map((x) => x.evidence.question)).toEqual([
      "Cal asks number 1?",
      "Ben asks number 1?",
    ]);
  });

  it("can suspend someone, which ends their other quests, or be dismissed once", async () => {
    const admin = await member("Admin");
    await t.db
      .update(s.profiles)
      .set({ onboardedAt: null })
      .where(eq(s.profiles.userId, admin));
    const ben = await member("Ben");
    const ana = await member("Ana");
    const first = await start(ana);
    const cal = await member("Cal");
    const seen = await start(cal);
    await r.reportQuest(t.db, ben, first, { reason: "scam" });
    const [report] = await r.openReports(t.db);
    const resolve = (decision: "dismiss" | "suspend") =>
      r.resolveReport(t.db, admin, report?.id ?? "", decision);
    await resolve("suspend");
    await expect(resolve("dismiss")).rejects.toMatchObject({
      error: "conflict",
    });
    const [profile] = await t.db
      .select()
      .from(s.profiles)
      .where(eq(s.profiles.userId, ana));
    expect(profile?.status).toBe("suspended");
    const other = await quest(seen);
    const involvesAna = [other.hostId, other.guestId].includes(ana);
    expect(other.state).toBe(involvesAna ? "ended" : "open");
  });

  it("never bring a deleted account back to suspended", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    await r.reportQuest(t.db, ben, await start(ana), { reason: "scam" });
    await eraseAccount(t.db, "Ana", untouchablePhotoStore);
    const [report] = await r.openReports(t.db);
    await r.resolveReport(t.db, ben, report?.id ?? "", "suspend");
    const [profile] = await t.db
      .select()
      .from(s.profiles)
      .where(eq(s.profiles.userId, ana));
    expect(profile?.status).toBe("deleted");
  });
});

describe("purgeQuests", () => {
  it("deletes sealed copies past their date, but not one under review", async () => {
    const ben = await member("Ben");
    const ana = await member("Ana");
    const cal = await member("Cal");
    const ended = await start(ana, "Secret one");
    await end(ana, ended);
    const reported = await start(cal, "Secret two");
    await r.reportQuest(t.db, cal, reported, { reason: "other" });
    expect(await q.purgeQuests(t.db)).toBe(0);
    await t.db
      .update(s.quests)
      .set({ safetyPurgeAt: sql`now() - interval '1 minute'` });
    expect(await q.purgeQuests(t.db)).toBe(1);
    expect(await t.db.select().from(s.quests)).toMatchObject([
      { id: reported },
    ]);

    const [report] = await r.openReports(t.db);
    await r.resolveReport(t.db, ben, report?.id ?? "", "dismiss");
    expect(await q.purgeQuests(t.db)).toBe(1);
    for (const table of [s.quests, s.ions, s.messages, s.questQuestionSets]) {
      expect(await t.db.select().from(table)).toHaveLength(0);
    }
    expect(JSON.stringify(await t.db.select().from(s.reports))).not.toContain(
      "Secret",
    );
    // They still never meet again.
    expect(await t.db.select().from(s.pairHistory)).toHaveLength(2);
  });
});

describe("message rules", () => {
  it.each([
    ["nothing", " \n​ "],
    ["too much", "a".repeat(MESSAGE_MAX + 1)],
    ["a link", "Look at mysite.com"],
    ["a phone number", "Call 212\n555\n0142"],
    ["a handle", "I'm @somebody there"],
    ["a link split by a hidden character", "Look at mysite.c\u0001om"],
    ["an email split by one", "Write to sam@mail\u0001.com"],
    ["asking where someone lives", "So where do you live?"],
  ])("stop %s", (_name, text) => {
    expect(messageProblem(text)).toEqual(expect.any(String));
  });

  it.each([
    "I was born in 1990, and moved in 2010 2011 2012.",
    "My favorite was Curse of Strahd.\n\nWe played for 3 years!",
    "a".repeat(MESSAGE_MAX),
  ])("allow %s", (text) => {
    expect(messageProblem(text)).toBeNull();
  });

  it("apply on the server too", async () => {
    await member("Ben");
    const ana = await member("Ana");
    await expect(start(ana, "Email me: a@b.com")).rejects.toMatchObject({
      error: "invalid_input",
    });
    expect(await t.db.select().from(s.quests)).toHaveLength(0);
  });
});

it("aliases in a quest never share a word", () => {
  for (const edge of [() => 0, () => 0.999999, Math.random]) {
    for (let i = 0; i < 200; i++) {
      const [a, b] = pickAliases(edge);
      const words = [...a.split(" "), ...b.split(" ")];
      expect(new Set(words).size).toBe(4);
      expect(words).not.toContain("undefined");
    }
  }
});
