// Pure helpers for the profile screen: no React, no server-only imports.
import {
  cleanMultiline,
  type Interest,
  type ProfileInput,
  profileSchema,
  profileTextLength,
} from "~/lib/profile";

/** In the order they appear on the screen. */
const FIELDS = [
  "firstName",
  "city",
  "photo",
  "bio",
  "interests",
  "pronouns",
] as const;
export type Field = (typeof FIELDS)[number];

/** One message per field. "form" is for problems with no field of their own. */
export type Problems = Partial<Record<Field | "form", string>>;

export const PHOTO_MISSING_MESSAGE =
  "Add a photo so your match can recognize you.";

/** Ids tie labels, fields and errors together across components. */
export const fieldId = (field: Field) => `profile-${field}`;
export const errorId = (field: Field | "form") => `profile-${field}-error`;

const isField = (name: string): name is Field =>
  (FIELDS as readonly string[]).includes(name);

function add(problems: Problems, name: string, message: string | undefined) {
  if (message && isField(name)) problems[name] ??= message;
}

/** What stops this from being saved. The server checks the text again. */
export function profileProblems(
  input: ProfileInput,
  hasPhoto: boolean,
): Problems {
  const problems: Problems = {};
  const parsed = profileSchema.safeParse(input);
  for (const issue of parsed.error?.issues ?? []) {
    add(problems, String(issue.path[0]), issue.message);
  }
  if (!hasPhoto) problems.photo = PHOTO_MISSING_MESSAGE;
  return problems;
}

/** The server's field errors, whose keys can be paths such as "interests.2". */
export function serverProblems(
  fieldErrors: Record<string, string[]> | undefined,
): Problems {
  const problems: Problems = {};
  for (const [path, messages] of Object.entries(fieldErrors ?? {})) {
    add(problems, path.split(".")[0], messages[0]);
  }
  return problems;
}

/** The problem highest on the screen, or null when there are none. */
export function firstProblem(problems: Problems): Field | "form" | null {
  const field = FIELDS.find((name) => problems[name]);
  return field ?? (problems.form ? "form" : null);
}

/** Length of the bio as it would be saved. */
export function bioLength(text: string): number {
  return profileTextLength(cleanMultiline(text));
}

export function interestLabel(interest: Interest): string {
  return interest[0].toUpperCase() + interest.slice(1);
}

export function toggleInterest(
  picked: Interest[],
  interest: Interest,
): Interest[] {
  return picked.includes(interest)
    ? picked.filter((i) => i !== interest)
    : [...picked, interest];
}

/** Dimensions that fit in a `max` by `max` square, same shape, never larger. */
export function fitWithin(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
