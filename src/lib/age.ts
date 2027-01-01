/**
 * Age rules for the 18+ check. Pure functions with no server-only imports,
 * because the browser uses this module too. Dates are YYYY-MM-DD strings,
 * compared by parts so no local-time Date objects are involved.
 */

export const MIN_AGE = 18;

const MAX_AGE = 120;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pacificDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar date in America/Los_Angeles, as YYYY-MM-DD. */
export function todayPacific(now: Date = new Date()): string {
  const parts = pacificDay.formatToParts(now);
  const get = (type: "year" | "month" | "day") =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Whole years between birthDate and today. The age increases on the birthday. */
export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = splitIsoDate(birthDate);
  const [ty, tm, td] = splitIsoDate(today);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

/**
 * A real calendar date, not after today, and at most 120 years before today.
 * The 120-year bound keeps typos like 1850 out.
 */
export function isPlausibleBirthDate(
  birthDate: string,
  today: string,
): boolean {
  const match = ISO_DATE.exec(birthDate);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(0);
  probe.setUTCFullYear(y, m - 1, d);
  const isRealDate =
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d;
  if (!isRealDate) return false;
  if (birthDate > today) return false;
  return ageOn(birthDate, today) <= MAX_AGE;
}

function splitIsoDate(date: string): [number, number, number] {
  const match = ISO_DATE.exec(date);
  if (!match) throw new RangeError("Expected a YYYY-MM-DD date");
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}
