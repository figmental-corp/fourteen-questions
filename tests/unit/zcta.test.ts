import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadZcta, readZcta } from "../../scripts/load-zcta.mjs";
import { createTestDb } from "../helpers/db";

vi.mock("server-only", () => ({}));

describe("readZcta", () => {
  const rows = readZcta();

  it("reads every ZCTA", () => {
    expect(rows).toHaveLength(33791);
    expect(rows.every((r) => /^\d{5}$/.test(r.zip))).toBe(true);
  });

  it("keeps leading zeros and 4-decimal coordinates", () => {
    expect(rows[0].zip).toBe("00601");
    expect(rows.find((r) => r.zip === "11216")).toEqual({
      zip: "11216",
      lat: 40.6808,
      lng: -73.9492,
    });
  });
});

describe("loadZcta", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => {
    t = await createTestDb();
  });
  afterAll(() => t.close());

  it("loads once and is safe to re-run", async () => {
    expect(await loadZcta(t.query)).toBe(33791);
    expect(await loadZcta(t.query)).toBe(0);
    const { rows } = await t.query("select count(*)::int as n from zcta");
    expect(rows[0].n).toBe(33791);
  });

  it("rewrites everything when the count differs, deleting nothing", async () => {
    await t.query("update zcta set lat = 0 where zip = '11216'");
    await t.query("delete from zcta where zip = '00601'");
    expect(await loadZcta(t.query)).toBe(33791);
    const { rows } = await t.query("select lat from zcta where zip = '11216'");
    expect(rows[0].lat).toBeCloseTo(40.6808, 3);
    const { rows: back } = await t.query(
      "select count(*)::int as n from zcta where zip = '00601'",
    );
    expect(back[0].n).toBe(1);
    const { rows: total } = await t.query(
      "select count(*)::int as n from zcta",
    );
    expect(total[0].n).toBe(33791);
  });
});
