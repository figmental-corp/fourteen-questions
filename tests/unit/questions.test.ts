import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  BLOCK_MESSAGES,
  RAW_TEXT_MAX,
  RAW_TEXT_MESSAGE,
} from "~/lib/question-rules";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const { ActionFailure } = await import("~/server/actions/action");
const { domainEvents, profiles, questionLibrary, questions, zcta } =
  await import("~/server/db/schema");
const { ensureProfile, saveBirthDate, saveZip } = await import(
  "~/server/services/onboarding"
);
const { currentQuestions, libraryQuestions, saveQuestion } = await import(
  "~/server/services/questions"
);

const NOW = new Date("2027-01-01T20:00:00Z");
const Q1 = "What did you love doing as a kid?";
const Q2 = "Which place has surprised you most?";
const Q3 = "What is a small habit you are proud of?";

let t: Awaited<ReturnType<typeof createTestDb>>;
let libActive: string;
let libInactive: string;
const LIB_TEXT = "What is something you changed your mind about?";
beforeAll(async () => {
  t = await createTestDb();
  await t.db.insert(zcta).values({
    zip: "11216",
    lat: 40.67,
    lng: -73.95,
    city: "Brooklyn",
    state: "NY",
  });
  const [a, b] = await t.db
    .insert(questionLibrary)
    .values([
      { text: LIB_TEXT, category: "values", depth: 2 },
      {
        text: "What is a retired library question?",
        category: "values",
        depth: 1,
        active: false,
      },
    ])
    .returning({ id: questionLibrary.id });
  libActive = a?.id ?? "";
  libInactive = b?.id ?? "";
});
afterAll(() => t.close());

let n = 0;
async function readyUser() {
  const u = await ensureProfile(t.db, `clerk_q_${++n}_${Math.random()}`);
  await saveBirthDate(t.db, u.userId, "1990-01-01", NOW);
  await saveZip(t.db, u.userId, "11216");
  return u.userId;
}
const rows = (userId: string, position?: number) =>
  t.db
    .select()
    .from(questions)
    .where(
      position === undefined
        ? eq(questions.userId, userId)
        : and(eq(questions.userId, userId), eq(questions.position, position)),
    );
const events = async (userId: string) =>
  (
    await t.db
      .select()
      .from(domainEvents)
      .where(eq(domainEvents.userId, userId))
  ).filter((e) => (e.props as { step?: string }).step === "question");
const failure = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    if (e instanceof ActionFailure) return e;
    throw e;
  }
  throw new Error("expected ActionFailure");
};

describe("saveQuestion", () => {
  it("saves a first question as pending custom, with one event", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, { position: 1, text: `  ${Q1}  ` });
    const [row, ...rest] = await rows(u);
    expect(rest).toEqual([]);
    expect(row).toMatchObject({
      position: 1,
      text: Q1,
      modStatus: "pending",
      source: "custom",
      libraryId: null,
      isCurrent: true,
    });
    const ev = await events(u);
    expect(ev).toHaveLength(1);
    expect(ev[0]?.props).toEqual({ step: "question", position: 1 });
  });

  it("records library when the text is unchanged", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, {
      position: 1,
      text: LIB_TEXT,
      libraryId: libActive,
    });
    expect((await rows(u))[0]).toMatchObject({
      source: "library",
      libraryId: libActive,
    });
  });

  it("records custom but keeps libraryId when the library text was edited", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, {
      position: 1,
      text: "What is something you changed your mind about recently?",
      libraryId: libActive,
    });
    expect((await rows(u))[0]).toMatchObject({
      source: "custom",
      libraryId: libActive,
    });
  });

  it("saves unknown, inactive or malformed libraryId as custom with none", async () => {
    const u = await readyUser();
    const ids = [
      "11111111-1111-4111-8111-111111111111",
      libInactive,
      "not-a-uuid",
    ];
    const texts = [Q1, Q2, Q3];
    for (const [i, libraryId] of ids.entries()) {
      await saveQuestion(t.db, u, {
        position: i + 1,
        text: texts[i] ?? "",
        libraryId,
      });
    }
    for (const r of await rows(u)) {
      expect(r).toMatchObject({ source: "custom", libraryId: null });
    }
  });

  it("matches the inactive library text as custom even when identical", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, {
      position: 1,
      text: "What is a retired library question?",
      libraryId: libInactive,
    });
    expect((await rows(u))[0]).toMatchObject({
      source: "custom",
      libraryId: null,
    });
  });

  it("supersedes the old row when the text changes", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, { position: 1, text: Q1 });
    await saveQuestion(t.db, u, { position: 1, text: Q2 });
    const all = await rows(u, 1);
    expect(all).toHaveLength(2);
    const old = all.find((r) => r.text === Q1);
    const fresh = all.find((r) => r.text === Q2);
    expect(old?.isCurrent).toBe(false);
    expect(old?.supersededAt).toBeInstanceOf(Date);
    expect(fresh).toMatchObject({ isCurrent: true, supersededAt: null });
    expect(await events(u)).toHaveLength(2);
  });

  it("does nothing for the same text again, even from a different source", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, { position: 1, text: LIB_TEXT });
    await saveQuestion(t.db, u, {
      position: 1,
      text: `  ${LIB_TEXT}  `,
      libraryId: libActive,
    });
    await saveQuestion(t.db, u, { position: 1, text: LIB_TEXT });
    const all = await rows(u);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ source: "custom", libraryId: null });
    expect(await events(u)).toHaveLength(1);
  });

  // Checks the outcome, not the race: PGlite has a single connection, so these
  // saves run one after the other. The race was checked on real Postgres.
  it("accepts two saves sent at once and ends with one current row", async () => {
    const u = await readyUser();
    const results = await Promise.allSettled([
      saveQuestion(t.db, u, { position: 1, text: Q1 }),
      saveQuestion(t.db, u, { position: 1, text: Q2 }),
    ]);
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
    const current = (await rows(u, 1)).filter((r) => r.isCurrent);
    expect(current).toHaveLength(1);
  });

  it("blocks text the rules block, saving nothing", async () => {
    const u = await readyUser();
    const e = await failure(
      saveQuestion(t.db, u, {
        position: 1,
        text: "Email me at a@b.com please",
      }),
    );
    expect(e.error).toBe("invalid_input");
    expect(e.message).toBe(BLOCK_MESSAGES.contact);
    const short = await failure(
      saveQuestion(t.db, u, { position: 1, text: "Why?" }),
    );
    expect(short.message).toBe(BLOCK_MESSAGES.too_short);
    expect(await rows(u)).toHaveLength(0);
    expect(await events(u)).toHaveLength(0);
  });

  it("rejects very long raw text even when it would trim down to fit", async () => {
    const u = await readyUser();
    const padded = Q1.padEnd(RAW_TEXT_MAX + 1, " ");
    const e = await failure(
      saveQuestion(t.db, u, { position: 1, text: padded }),
    );
    expect(e.error).toBe("invalid_input");
    expect(e.message).toBe(RAW_TEXT_MESSAGE);
    expect(await rows(u)).toHaveLength(0);

    await saveQuestion(t.db, u, { position: 1, text: padded.slice(0, -1) });
    expect((await currentQuestions(t.db, u))[0]?.text).toBe(Q1);
  });

  it("rejects a repeat of another position ignoring case, spacing and final punctuation", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, { position: 1, text: Q1 });
    const e = await failure(
      saveQuestion(t.db, u, {
        position: 2,
        text: "  WHAT did you   love doing as a kid ",
      }),
    );
    expect(e.error).toBe("invalid_input");
    expect(e.message).toBe(
      "You've already used this question. Try a different one.",
    );
    expect(await rows(u, 2)).toHaveLength(0);
  });

  it("lets a person go back to an earlier text, as a new version", async () => {
    const u = await readyUser();
    for (const text of [Q1, Q2, Q1]) {
      await saveQuestion(t.db, u, { position: 1, text });
    }
    const all = await rows(u, 1);
    expect(all.map((r) => r.text).sort()).toEqual([Q1, Q1, Q2].sort());
    expect(all.filter((r) => r.isCurrent)).toHaveLength(1);
    expect((await currentQuestions(t.db, u))[0]?.text).toBe(Q1);
  });

  it("doesn't count a small edit as a repeat of the question it replaces", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, { position: 1, text: Q1 });
    await saveQuestion(t.db, u, {
      position: 1,
      text: `${Q1.replace("?", "")}!`,
    });
    expect((await currentQuestions(t.db, u))[0]?.text).toBe(
      `${Q1.replace("?", "")}!`,
    );
  });

  it("conflicts when a lower position is missing", async () => {
    const u = await readyUser();
    await saveQuestion(t.db, u, { position: 1, text: Q1 });
    expect(
      (await failure(saveQuestion(t.db, u, { position: 3, text: Q3 }))).error,
    ).toBe("conflict");
    expect(await rows(u, 3)).toHaveLength(0);
  });

  it("rejects positions outside 1 to 7", async () => {
    const u = await readyUser();
    for (const position of [0, 8, 1.5, Number.NaN]) {
      expect(
        (await failure(saveQuestion(t.db, u, { position, text: Q1 }))).error,
      ).toBe("invalid_input");
    }
  });

  it("conflicts without a zip or when the account is not active", async () => {
    const noZip = await ensureProfile(t.db, `clerk_q_nozip_${Math.random()}`);
    await saveBirthDate(t.db, noZip.userId, "1990-01-01", NOW);
    expect(
      (
        await failure(
          saveQuestion(t.db, noZip.userId, { position: 1, text: Q1 }),
        )
      ).error,
    ).toBe("conflict");

    const u = await readyUser();
    await t.db
      .update(profiles)
      .set({ status: "suspended" })
      .where(eq(profiles.userId, u));
    expect(
      (await failure(saveQuestion(t.db, u, { position: 1, text: Q1 }))).error,
    ).toBe("conflict");
    expect(await rows(u)).toHaveLength(0);
  });

  it("lets a person edit any of seven saved questions", async () => {
    const u = await readyUser();
    const base = [
      Q1,
      Q2,
      Q3,
      "Who taught you something you still use?",
      "What would you build with a free month?",
      "What is the best meal you ever cooked?",
      "Where would you go for a perfect quiet day?",
    ];
    for (const [i, text] of base.entries()) {
      await saveQuestion(t.db, u, { position: i + 1, text });
    }
    await saveQuestion(t.db, u, {
      position: 2,
      text: "Which trip changed how you see things?",
    });
    const current = await currentQuestions(t.db, u);
    expect(current.map((q) => q.position)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(current[1]?.text).toBe("Which trip changed how you see things?");
  });
});

describe("libraryQuestions", () => {
  it("returns only active questions", async () => {
    const lib = await libraryQuestions(t.db);
    expect(lib.map((q) => q.id)).toContain(libActive);
    expect(lib.map((q) => q.id)).not.toContain(libInactive);
    expect(lib.find((q) => q.id === libActive)).toEqual({
      id: libActive,
      category: "values",
      depth: 2,
      text: LIB_TEXT,
    });
  });
});
