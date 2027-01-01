import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  loadLibrary,
  loadLibraryForDeploy,
  parseLibrary,
  readLibrary,
} from "../../scripts/load-library.mjs";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));

const CATEGORIES = [
  "craft",
  "curiosity",
  "imagination",
  "memory",
  "playful",
  "shared",
  "values",
];

describe("readLibrary", () => {
  const rows = readLibrary();

  it("has unique ids and unique texts ignoring case", () => {
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    expect(new Set(rows.map((r) => r.text.toLowerCase())).size).toBe(
      rows.length,
    );
  });

  it("uses exactly the known categories and depths 1-3", () => {
    expect([...new Set(rows.map((r) => r.category))].sort()).toEqual(
      CATEGORIES,
    );
    expect(rows.every((r) => [1, 2, 3].includes(r.depth))).toBe(true);
  });

  it("has at least 3 questions for every category and depth", () => {
    for (const category of CATEGORIES) {
      for (const depth of [1, 2, 3]) {
        const n = rows.filter(
          (r) => r.category === category && r.depth === depth,
        ).length;
        expect(n, `${category} depth ${depth}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("keeps every text between 10 and 200 characters", () => {
    for (const r of rows) {
      expect(r.text.length).toBeGreaterThanOrEqual(10);
      expect(r.text.length).toBeLessThanOrEqual(200);
    }
  });
});

describe("parseLibrary", () => {
  const head = "id,category,depth,text\n";
  const id = "3ace3d67-6659-41af-958d-f51287259c71";

  it("parses quoted fields with commas and doubled quotes", () => {
    const [row] = parseLibrary(
      `${head}${id},playful,2,"Say ""hi"", then what?"\n`,
    );
    expect(row).toEqual({
      id,
      category: "playful",
      depth: 2,
      text: 'Say "hi", then what?',
    });
  });

  it("handles CRLF line endings", () => {
    expect(
      parseLibrary(`${head}${id},playful,1,Hello there friend\r\n`),
    ).toHaveLength(1);
  });

  it.each([
    ["empty file", ""],
    ["header only", head],
    ["wrong header", `id,cat,depth,text\n${id},playful,1,Hello there friend\n`],
    ["too few fields", `${head}${id},playful,1\n`],
    ["too many fields", `${head}${id},playful,1,Hello there,friend\n`],
    ["unterminated quote", `${head}${id},playful,1,"Hello there friend\n`],
    ["text after closing quote", `${head}${id},playful,1,"Hello"there\n`],
    ["quote inside unquoted field", `${head}${id},playful,1,Hello"there\n`],
    ["bad id", `${head}nope,playful,1,Hello there friend\n`],
    ["bad depth", `${head}${id},playful,4,Hello there friend\n`],
    ["unknown category", `${head}${id},spicy,1,Hello there friend\n`],
    ["short text", `${head}${id},playful,1,Hi\n`],
    ["missing final newline", `${head}${id},playful,1,Hello there friend`],
    [
      "text cut mid-row",
      `${head}${id},playful,1,Hello there friend\n${id.replace("3ace", "4ace")},playful,1,Half a que`,
    ],
    ["leading space in text", `${head}${id},playful,1, Hello there friend\n`],
    ["trailing space in text", `${head}${id},playful,1,Hello there friend \n`],
    ["padded short text", `${head}${id},playful,1,"   Hi       "\n`],
    ["blank line", `${head}\n${id},playful,1,Hello there friend\n`],
    [
      "duplicate id",
      `${head}${id},playful,1,Hello there friend\n${id},playful,1,Another one here\n`,
    ],
  ])("rejects %s", (_name, csv) => {
    expect(() => parseLibrary(csv)).toThrow();
  });
});

describe("loadLibraryForDeploy", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const rows = readLibrary();
  beforeAll(async () => {
    t = await createTestDb();
  });
  afterAll(() => t.close());

  const edit = () =>
    t.query("update question_library set text = 'Edited live' where id = $1", [
      rows[0].id,
    ]);
  const text = async () =>
    (
      await t.query("select text from question_library where id = $1", [
        rows[0].id,
      ])
    ).rows[0].text;

  it("fills an empty library from a preview, then leaves it alone", async () => {
    expect(await loadLibraryForDeploy(t.query, "preview")).toBe(rows.length);
    await edit();
    expect(await loadLibraryForDeploy(t.query, "preview")).toBeNull();
    expect(await text()).toBe("Edited live");
  });

  it.each([
    "production",
    undefined,
  ])("always loads when VERCEL_ENV is %s", async (vercelEnv) => {
    await edit();
    expect(await loadLibraryForDeploy(t.query, vercelEnv)).toBe(rows.length);
    expect(await text()).toBe(rows[0].text);
  });
});

describe("loadLibrary", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  const rows = readLibrary();
  beforeAll(async () => {
    t = await createTestDb();
  });
  afterAll(() => t.close());

  const one = async (id: string) =>
    (
      await t.query("select text, active from question_library where id = $1", [
        id,
      ])
    ).rows[0];
  const count = async () =>
    (await t.query("select count(*)::int as n from question_library")).rows[0]
      .n;

  it("loads every row, and loading twice leaves the same rows", async () => {
    expect(await loadLibrary(t.query)).toBe(rows.length);
    expect(await loadLibrary(t.query)).toBe(rows.length);
    expect(await count()).toBe(rows.length);
    const { rows: active } = await t.query(
      "select count(*)::int as n from question_library where active",
    );
    expect(active[0].n).toBe(rows.length);
  });

  it("updates an edited text in place", async () => {
    await t.query("update question_library set text = 'old' where id = $1", [
      rows[0].id,
    ]);
    await loadLibrary(t.query);
    expect((await one(rows[0].id)).text).toBe(rows[0].text);
    expect(await count()).toBe(rows.length);
  });

  it("deactivates rows no longer in the file, then reactivates them", async () => {
    const gone = "11111111-1111-4111-8111-111111111111";
    await t.query(
      "insert into question_library (id, text, category, depth) values ($1, 'Retired question text', 'playful', 1)",
      [gone],
    );
    await loadLibrary(t.query);
    expect(await one(gone)).toMatchObject({ active: false });
    expect(await count()).toBe(rows.length + 1);

    await t.query("update question_library set active = false where id = $1", [
      rows[1].id,
    ]);
    await loadLibrary(t.query);
    expect((await one(rows[1].id)).active).toBe(true);
  });

  it("throws the original error even when rollback fails", async () => {
    const failing = async (sql: string, params: unknown[] = []) => {
      if (/set active = false/.test(sql)) throw new Error("boom");
      if (sql === "rollback") throw new Error("rollback failed");
      return t.query(sql, params);
    };
    await expect(loadLibrary(failing)).rejects.toThrow("boom");
    await t.query("rollback").catch(() => {});
  });

  it("rolls back entirely when a write fails, leaving the library intact", async () => {
    const failing = async (sql: string, params: unknown[] = []) => {
      if (/set active = false/.test(sql)) throw new Error("boom");
      return t.query(sql, params);
    };
    await t.query(
      "update question_library set text = 'changed' where id = $1",
      [rows[2].id],
    );
    await expect(loadLibrary(failing)).rejects.toThrow("boom");
    expect((await one(rows[2].id)).text).toBe("changed");
    await loadLibrary(t.query);
    expect((await one(rows[2].id)).text).toBe(rows[2].text);
  });
});
