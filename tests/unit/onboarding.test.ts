import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));
// action.ts imports getViewer, which would load env and the real database.
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const { ActionFailure } = await import("~/server/actions/action");
const { domainEvents, profiles, questions, zcta } = await import(
  "~/server/db/schema"
);
const {
  ensureProfile,
  getProgress,
  nextStep,
  saveBirthDate,
  saveZip,
  zipSchema,
} = await import("~/server/services/onboarding");
const { saveQuestion } = await import("~/server/services/questions");

// 20:00 UTC is noon on 2027-01-01 in Los Angeles.
const NOW = new Date("2027-01-01T20:00:00Z");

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
const newUser = () => ensureProfile(t.db, `clerk_${++n}_${Math.random()}`);
const eventsFor = (userId: string) =>
  t.db.select().from(domainEvents).where(eq(domainEvents.userId, userId));
const profileOf = async (userId: string) => {
  const [row] = await t.db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  if (!row) throw new Error("profile not found");
  return row;
};

describe("nextStep", () => {
  const all = [1, 2, 3, 4, 5, 6, 7];
  it("walks age, location, questions, done", () => {
    expect(nextStep({ birthDate: null, zip: null }, [])).toBe("age");
    expect(nextStep({ birthDate: "1990-01-01", zip: null }, [])).toBe(
      "location",
    );
    expect(nextStep({ birthDate: "1990-01-01", zip: "11216" }, [])).toBe(
      "questions",
    );
    expect(nextStep({ birthDate: "1990-01-01", zip: "11216" }, [1, 2])).toBe(
      "questions",
    );
    expect(nextStep({ birthDate: "1990-01-01", zip: "11216" }, all)).toBe(
      "done",
    );
  });
});

describe("getProgress", () => {
  const texts = [
    "What did you love doing as a kid?",
    "Which place has surprised you most?",
    "What is a small habit you are proud of?",
    "Who taught you something you still use?",
    "What would you build with a free month?",
    "What is the best meal you ever cooked?",
    "Where would you go for a perfect quiet day?",
  ];
  const located = async () => {
    const u = await newUser();
    await saveBirthDate(t.db, u.userId, "1990-01-01", NOW);
    await saveZip(t.db, u.userId, "11216");
    return profileOf(u.userId);
  };
  const save = async (userId: string, position: number) =>
    saveQuestion(t.db, userId, { position, text: texts[position - 1] ?? "" });

  it("sends a person with no zip to location", async () => {
    const u = await newUser();
    await saveBirthDate(t.db, u.userId, "1990-01-01", NOW);
    expect(await getProgress(t.db, await profileOf(u.userId))).toEqual({
      step: "location",
      question: null,
    });
  });

  it("points at the first missing question, then done after seven", async () => {
    const u = await located();
    expect(await getProgress(t.db, u)).toEqual({
      step: "questions",
      question: 1,
    });
    for (const position of [1, 2, 3]) await save(u.userId, position);
    expect(await getProgress(t.db, u)).toEqual({
      step: "questions",
      question: 4,
    });
    for (const position of [4, 5, 6, 7]) await save(u.userId, position);
    expect(await getProgress(t.db, u)).toEqual({
      step: "done",
      question: null,
    });
  });

  it("reports the first missing position when positions 1, 2 and 4 are saved", async () => {
    const u = await located();
    await save(u.userId, 1);
    await save(u.userId, 2);
    // Position 4 cannot be saved around a gap, so place the row directly.
    await t.db.insert(questions).values({
      userId: u.userId,
      position: 4,
      text: texts[3] ?? "",
    });
    expect(await getProgress(t.db, u)).toEqual({
      step: "questions",
      question: 3,
    });
  });
});

describe("ensureProfile", () => {
  it("is idempotent for repeat calls", async () => {
    const id = `clerk_race_${Math.random()}`;
    const [a, b] = await Promise.all([
      ensureProfile(t.db, id),
      ensureProfile(t.db, id),
    ]);
    expect(a.userId).toBe(b.userId);
    const rows = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.clerkUserId, id));
    expect(rows).toHaveLength(1);
    const events = (await eventsFor(a.userId)).filter(
      (e) => e.name === "signup_completed",
    );
    expect(events).toHaveLength(1);
  });
});

describe("ensureProfile after deletion", () => {
  it("returns the deleted row and records no signup", async () => {
    const id = `clerk_gone_${Math.random()}`;
    await t.db
      .insert(profiles)
      .values({ clerkUserId: id, status: "deleted", deletedAt: new Date() });
    const v = await ensureProfile(t.db, id);
    expect(v.status).toBe("deleted");
    expect(
      (await eventsFor(v.userId)).filter((e) => e.name === "signup_completed"),
    ).toHaveLength(0);
  });
});

describe("saveBirthDate", () => {
  it("stores an adult's date and records a bare step event", async () => {
    const v = await newUser();
    expect(await saveBirthDate(t.db, v.userId, "1990-05-05", NOW)).toBe(
      "eligible",
    );
    expect((await profileOf(v.userId)).birthDate).toBe("1990-05-05");
    const e = (await eventsFor(v.userId)).find(
      (x) => x.name === "onboarding_step_completed",
    );
    expect(e?.props).toEqual({ step: "age" });
  });

  it("marks under 18 ineligible and stores no date anywhere", async () => {
    const v = await newUser();
    expect(await saveBirthDate(t.db, v.userId, "2010-06-15", NOW)).toBe(
      "ineligible",
    );
    const p = await profileOf(v.userId);
    expect(p.status).toBe("ineligible");
    expect(p.birthDate).toBeNull();
    const e = (await eventsFor(v.userId)).find(
      (x) => x.name === "onboarding_ineligible",
    );
    expect(e?.props).toEqual({});
    expect(JSON.stringify(await eventsFor(v.userId))).not.toContain("2010");
  });

  it("is eligible exactly on the 18th birthday", async () => {
    const v = await newUser();
    expect(await saveBirthDate(t.db, v.userId, "2009-01-01", NOW)).toBe(
      "eligible",
    );
  });

  it("is ineligible the day before the 18th birthday", async () => {
    const v = await newUser();
    expect(await saveBirthDate(t.db, v.userId, "2009-01-02", NOW)).toBe(
      "ineligible",
    );
  });

  it("uses the Los Angeles date, not the UTC date", async () => {
    // 07:59 UTC is still 2026-12-31 in Los Angeles: not yet 18.
    const before = await newUser();
    expect(
      await saveBirthDate(
        t.db,
        before.userId,
        "2009-01-01",
        new Date("2027-01-01T07:59:00Z"),
      ),
    ).toBe("ineligible");
    // 08:00 UTC is midnight on 2027-01-01 in Los Angeles: 18.
    const after = await newUser();
    expect(
      await saveBirthDate(
        t.db,
        after.userId,
        "2009-01-01",
        new Date("2027-01-01T08:00:00Z"),
      ),
    ).toBe("eligible");
  });

  it("refuses a second date", async () => {
    const v = await newUser();
    await saveBirthDate(t.db, v.userId, "1990-05-05", NOW);
    await expect(
      saveBirthDate(t.db, v.userId, "1985-01-01", NOW),
    ).rejects.toMatchObject({ error: "conflict" });
    expect((await profileOf(v.userId)).birthDate).toBe("1990-05-05");
  });

  it("refuses an already ineligible user, even with an adult date", async () => {
    const v = await newUser();
    await saveBirthDate(t.db, v.userId, "2010-06-15", NOW);
    await expect(
      saveBirthDate(t.db, v.userId, "1990-05-05", NOW),
    ).rejects.toMatchObject({ error: "conflict" });
    const p = await profileOf(v.userId);
    expect(p.status).toBe("ineligible");
    expect(p.birthDate).toBeNull();
  });

  it("accepts only the first of two conflicting submissions", async () => {
    const v = await newUser();
    const results = await Promise.allSettled([
      saveBirthDate(t.db, v.userId, "2010-06-15", NOW),
      saveBirthDate(t.db, v.userId, "1990-05-05", NOW),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const p = await profileOf(v.userId);
    if (results[0]?.status === "fulfilled") {
      expect(p.status).toBe("ineligible");
      expect(p.birthDate).toBeNull();
    } else {
      expect(p.status).toBe("active");
      expect(p.birthDate).toBe("1990-05-05");
    }
  });

  it("rejects impossible dates without storing anything", async () => {
    const v = await newUser();
    await expect(
      saveBirthDate(t.db, v.userId, "2001-02-30", NOW),
    ).rejects.toMatchObject({ error: "invalid_input" });
    const p = await profileOf(v.userId);
    expect(p.birthDate).toBeNull();
    expect(p.status).toBe("active");
  });
});

describe("saveZip", () => {
  it("copies coordinates from zcta and records a bare step event", async () => {
    const v = await newUser();
    await saveBirthDate(t.db, v.userId, "1990-05-05", NOW);
    await saveZip(t.db, v.userId, "11216");
    const p = await profileOf(v.userId);
    expect(p.zip).toBe("11216");
    expect(p.lat).toBeCloseTo(40.67);
    expect(p.lng).toBeCloseTo(-73.95);
    const e = (await eventsFor(v.userId)).find(
      (x) => x.props.step === "location",
    );
    expect(e?.props).toEqual({ step: "location" });
  });

  it("rejects an unknown zip", async () => {
    const v = await newUser();
    await saveBirthDate(t.db, v.userId, "1990-05-05", NOW);
    const err = await saveZip(t.db, v.userId, "00000").catch((e) => e);
    expect(err).toBeInstanceOf(ActionFailure);
    expect(err.error).toBe("invalid_input");
    expect(err.message).toBe(
      "We don't recognize that zip. Try the one where you live, or a neighbor's.",
    );
  });

  it("requires a saved birth date first", async () => {
    const v = await newUser();
    await expect(saveZip(t.db, v.userId, "11216")).rejects.toMatchObject({
      error: "conflict",
    });
    expect((await profileOf(v.userId)).zip).toBeNull();
  });

  it("refuses an ineligible user", async () => {
    const v = await newUser();
    await saveBirthDate(t.db, v.userId, "2010-06-15", NOW);
    await expect(saveZip(t.db, v.userId, "11216")).rejects.toMatchObject({
      error: "conflict",
    });
  });
});

describe("zipSchema", () => {
  it("normalizes zip+4 and whitespace, rejects junk", () => {
    expect(zipSchema.parse("11216-1234")).toBe("11216");
    expect(zipSchema.parse(" 11216 ")).toBe("11216");
    expect(zipSchema.safeParse("1121").success).toBe(false);
    expect(zipSchema.safeParse("abcde").success).toBe(false);
  });
});
