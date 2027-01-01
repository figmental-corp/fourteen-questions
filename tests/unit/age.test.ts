import { describe, expect, it } from "vitest";
import { ageOn, isPlausibleBirthDate, MIN_AGE, todayPacific } from "~/lib/age";

describe("MIN_AGE", () => {
  it("is 18", () => {
    expect(MIN_AGE).toBe(18);
  });
});

describe("ageOn", () => {
  it("counts the birthday itself as the day the age increases", () => {
    expect(ageOn("2009-01-01", "2027-01-01")).toBe(18); // birthday today
  });
  it("does not count a birthday that is tomorrow", () => {
    expect(ageOn("2009-01-02", "2027-01-01")).toBe(17); // birthday tomorrow
  });
  it("turns a leap day birthday on Mar 1 in a non-leap year", () => {
    expect(ageOn("2008-02-29", "2026-02-28")).toBe(17); // leap day turns on Mar 1
    expect(ageOn("2008-02-29", "2026-03-01")).toBe(18);
  });
});

describe("todayPacific", () => {
  it("uses the Los Angeles calendar date", () => {
    // 07:59Z on Jan 1 is still Dec 31 in Los Angeles
    expect(todayPacific(new Date("2027-01-01T07:59:00Z"))).toBe("2026-12-31");
    expect(todayPacific(new Date("2027-01-01T08:00:00Z"))).toBe("2027-01-01");
  });
  it("returns YYYY-MM-DD for the current time by default", () => {
    expect(todayPacific()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("isPlausibleBirthDate", () => {
  const today = "2027-01-01";

  it("accepts real calendar dates that are not in the future and are at most 120 years old", () => {
    expect(isPlausibleBirthDate("1990-06-15", today)).toBe(true);
    expect(isPlausibleBirthDate("2008-02-29", today)).toBe(true);
  });
  it("rejects dates that do not exist on the calendar", () => {
    expect(isPlausibleBirthDate("2001-02-30", today)).toBe(false);
  });
  it("rejects dates after today", () => {
    expect(isPlausibleBirthDate("2027-01-02", today)).toBe(false);
  });
  it("rejects dates more than 120 years ago", () => {
    expect(isPlausibleBirthDate("1850-01-01", today)).toBe(false);
  });
  it("rejects empty and non-ISO input", () => {
    expect(isPlausibleBirthDate("", today)).toBe(false);
    expect(isPlausibleBirthDate("06/15/1990", today)).toBe(false);
  });
});
