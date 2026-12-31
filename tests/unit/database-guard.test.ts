import { describe, expect, it } from "vitest";
import { requireAppDatabase } from "../../scripts/database-guard.mjs";

const url = (db: string) =>
  `postgres://user:hunter2@host.example/${db}?sslmode=require`;

describe("requireAppDatabase", () => {
  it("accepts this app's database", () => {
    const ok = url("fourteen_questions");
    expect(requireAppDatabase("DATABASE_URL", ok)).toBe(ok);
  });

  it.each([
    "verceldb",
    "neondb",
    "",
    "fourteen_questions_old",
  ])("refuses database %j", (db) => {
    expect(() => requireAppDatabase("DATABASE_URL", url(db))).toThrow(
      /Refusing to migrate/,
    );
  });

  it("refuses a missing or malformed URL", () => {
    expect(() => requireAppDatabase("DATABASE_URL", undefined)).toThrow(
      /not set/,
    );
    expect(() => requireAppDatabase("DATABASE_URL", "nope")).toThrow(
      /not a valid/,
    );
  });

  it("never leaks the password in errors", () => {
    expect(() => requireAppDatabase("DATABASE_URL", url("verceldb"))).toThrow(
      expect.not.objectContaining({
        message: expect.stringContaining("hunter2"),
      }),
    );
  });
});
