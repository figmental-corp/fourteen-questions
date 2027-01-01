import { eq } from "drizzle-orm";
import sharp from "sharp";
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
  saveProfile,
  saveZip,
  zipSchema,
} = await import("~/server/services/onboarding");
const { savePhoto } = await import("~/server/services/photos");
const { memoryPhotoStore } = await import("../helpers/photo-store");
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
  const none = { firstName: null, city: null, photoBlobKey: null };
  const full = { firstName: "Sam", city: "Brooklyn", photoBlobKey: "p.jpg" };
  const aged = { birthDate: "1990-01-01", zip: null, ...none };
  const located = { ...aged, zip: "11216" };
  it("walks age, location, questions, profile, done", () => {
    expect(nextStep({ birthDate: null, zip: null, ...none }, [])).toBe("age");
    expect(nextStep(aged, [])).toBe("location");
    expect(nextStep(located, [])).toBe("questions");
    expect(nextStep(located, [1, 2])).toBe("questions");
    expect(nextStep(located, all)).toBe("profile");
    expect(nextStep({ ...located, ...full }, all)).toBe("done");
  });

  it.each([
    ["first name", { firstName: null }],
    ["town", { city: null }],
    ["photo", { photoBlobKey: null }],
    ["first name (empty)", { firstName: "" }],
  ])("stays on profile when the %s is missing", (_, missing) => {
    expect(nextStep({ ...located, ...full, ...missing }, all)).toBe("profile");
  });

  it("does not need bio, pronouns or interests", () => {
    expect(nextStep({ ...located, ...full }, all)).toBe("done");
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
      step: "profile",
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

describe("saveProfile", () => {
  const texts = [
    "What did you love doing as a kid?",
    "Which place has surprised you most?",
    "What is a small habit you are proud of?",
    "Who taught you something you still use?",
    "What would you build with a free month?",
    "What is the best meal you ever cooked?",
    "Where would you go for a perfect quiet day?",
  ];
  const input = { firstName: "Sam", city: "Brooklyn" };
  const ready = async (count = 7) => {
    const u = await newUser();
    await saveBirthDate(t.db, u.userId, "1990-01-01", NOW);
    await saveZip(t.db, u.userId, "11216");
    for (let position = 1; position <= count; position++) {
      await saveQuestion(t.db, u.userId, {
        position,
        text: texts[position - 1] ?? "",
      });
    }
    return u;
  };
  const profileEvents = async (userId: string) =>
    (await eventsFor(userId)).filter(
      (e) => (e.props as { step?: string }).step === "profile",
    );
  const jpeg = () =>
    sharp({
      create: {
        width: 40,
        height: 40,
        channels: 3,
        background: { r: 200, g: 100, b: 50 },
      },
    })
      .png()
      .toBuffer();

  it("saves every field, cleaned, and reports nothing private", async () => {
    const u = await ready();
    await saveProfile(t.db, u.userId, {
      firstName: "  St.\u200B John's  ",
      city: "Brooklyn",
      bio: "Line one\n\n\n\nLine two",
      pronouns: "they/them",
      interests: ["music", "coffee", "music"],
    });
    const row = await profileOf(u.userId);
    expect(row.firstName).toBe("St. John's");
    expect(row.city).toBe("Brooklyn");
    expect(row.bio).toBe("Line one\n\nLine two");
    expect(row.pronouns).toBe("they/them");
    expect(row.interests).toEqual(["coffee", "music"]);
    for (const e of await eventsFor(u.userId)) {
      expect(JSON.stringify(e.props)).not.toMatch(/John|Brooklyn|Line one/);
    }
  });

  it("clears an optional field when it is sent empty", async () => {
    const u = await ready();
    await saveProfile(t.db, u.userId, {
      ...input,
      bio: "Hello",
      pronouns: "she/her",
      interests: ["books"],
    });
    await saveProfile(t.db, u.userId, {
      ...input,
      bio: "  ",
      pronouns: "",
      interests: [],
    });
    const row = await profileOf(u.userId);
    expect(row.bio).toBeNull();
    expect(row.pronouns).toBeNull();
    expect(row.interests).toEqual([]);
  });

  it("refuses before all seven questions are saved", async () => {
    const u = await ready(6);
    await expect(saveProfile(t.db, u.userId, input)).rejects.toMatchObject({
      error: "conflict",
    });
    expect((await profileOf(u.userId)).firstName).toBeNull();
  });

  it("refuses an inactive account", async () => {
    const u = await ready();
    await t.db
      .update(profiles)
      .set({ status: "suspended" })
      .where(eq(profiles.userId, u.userId));
    await expect(saveProfile(t.db, u.userId, input)).rejects.toMatchObject({
      error: "conflict",
    });
  });

  it("rejects bad input without echoing it", async () => {
    const u = await ready();
    const error = await saveProfile(t.db, u.userId, {
      firstName: "\u200B  ",
      city: "Secretville",
    }).catch((e) => e);
    expect(error).toBeInstanceOf(ActionFailure);
    expect(error).toMatchObject({
      error: "invalid_input",
      message: "Enter your first name.",
    });
    await expect(
      saveProfile(t.db, u.userId, {
        ...input,
        interests: ["nope" as never],
      }),
    ).rejects.toMatchObject({ error: "invalid_input" });
    expect((await profileOf(u.userId)).firstName).toBeNull();
  });

  it("records the profile step once, text last", async () => {
    const u = await ready();
    const store = memoryPhotoStore();
    await savePhoto(t.db, store, u.userId, await jpeg());
    expect(await profileEvents(u.userId)).toHaveLength(0);
    await saveProfile(t.db, u.userId, input);
    expect(await profileEvents(u.userId)).toHaveLength(1);
    await saveProfile(t.db, u.userId, { ...input, bio: "edited" });
    await savePhoto(t.db, store, u.userId, await jpeg());
    expect(await profileEvents(u.userId)).toHaveLength(1);
  });

  it("records the profile step once, photo last", async () => {
    const u = await ready();
    const store = memoryPhotoStore();
    await saveProfile(t.db, u.userId, input);
    expect(await profileEvents(u.userId)).toHaveLength(0);
    await savePhoto(t.db, store, u.userId, await jpeg());
    expect(await profileEvents(u.userId)).toHaveLength(1);
    await saveProfile(t.db, u.userId, { ...input, city: "Queens" });
    await savePhoto(t.db, store, u.userId, await jpeg());
    expect(await profileEvents(u.userId)).toHaveLength(1);
  });

  it("records the step once when text and photo arrive together", async () => {
    const u = await ready();
    const store = memoryPhotoStore();
    const bytes = await jpeg();
    await Promise.all([
      saveProfile(t.db, u.userId, input),
      savePhoto(t.db, store, u.userId, bytes),
      saveProfile(t.db, u.userId, input),
      savePhoto(t.db, store, u.userId, bytes),
    ]);
    expect(await profileEvents(u.userId)).toHaveLength(1);
  });
});
