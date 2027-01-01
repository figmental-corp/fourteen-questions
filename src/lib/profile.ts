// Rules for the private profile. Pure: shared by the browser form and the server.
// Names are not questions: apostrophes stay as typed, and the joiners that Indic
// and Persian names need stay between letters.
import { z } from "zod";
import { INVISIBLE, LONE_SURROGATE } from "~/lib/question-rules";

export const INTERESTS = [
  "coffee",
  "food",
  "drinks",
  "outdoors",
  "games",
  "arts",
  "music",
  "books",
  "sports",
  "making things",
] as const;
export type Interest = (typeof INTERESTS)[number];

export const FIRST_NAME_MAX = 40;
export const CITY_MAX = 80;
export const BIO_MAX = 300;
export const PRONOUNS_MAX = 30;
/** Longest raw text accepted in any field, before cleaning, so huge pastes cost nothing. */
export const PROFILE_RAW_MAX = 2000;

const BRAILLE_BLANK = /\u2800/g;
// A joiner survives only after a letter or mark and before a letter.
const STRAY_JOINER =
  /(?<![\p{L}\p{M}])[\u200C\u200D]|[\u200C\u200D](?!\p{L})/gu;
const LINE_BREAKS = /\r\n?|[\u2028\u2029\u0085]/g;
const SPACES = /[^\S\n]+/gu;
const CONTROL_NOT_NEWLINE = /(?!\n)\p{Cc}/gu;

/** Drops what renders as nothing, keeping joiners between letters. Text is NFC. */
function stripInvisible(text: string): string {
  return text
    .replace(LONE_SURROGATE, "")
    .replace(BRAILLE_BLANK, " ")
    .replace(INVISIBLE, (c) => (c === "\u200C" || c === "\u200D" ? c : ""))
    .replace(STRAY_JOINER, "")
    .normalize("NFC");
}

/** One line: whitespace and control characters collapse to single spaces. */
export function cleanLine(text: string): string {
  return stripInvisible(text)
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();
}

/** Several lines: spaces collapse, and at most one blank line in a row. */
export function cleanMultiline(text: string): string {
  return stripInvisible(text)
    .replace(LINE_BREAKS, "\n")
    .replace(/[\t\v\f]/g, " ")
    .replace(CONTROL_NOT_NEWLINE, "")
    .replace(SPACES, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Length in code points, which is what Postgres varchar counts. */
export function profileTextLength(text: string): number {
  let n = 0;
  for (const _ of text) n++;
  return n;
}

const HAS_LETTER = /\p{L}/u;

function text(opts: {
  max: number;
  tooLong: string;
  clean: (s: string) => string;
}) {
  return z
    .string()
    .max(PROFILE_RAW_MAX, opts.tooLong)
    .transform(opts.clean)
    .pipe(
      z.string().refine((s) => profileTextLength(s) <= opts.max, opts.tooLong),
    );
}

const required = (opts: { max: number; empty: string; tooLong: string }) =>
  text({ ...opts, clean: cleanLine }).refine((s) => HAS_LETTER.test(s), {
    message: opts.empty,
  });

const optional = (opts: {
  max: number;
  tooLong: string;
  clean: (s: string) => string;
}) =>
  text(opts)
    .nullish()
    .transform((s) => (s ? s : null));

export const profileSchema = z.object({
  firstName: z.string({ error: "Enter your first name." }).pipe(
    required({
      max: FIRST_NAME_MAX,
      empty: "Enter your first name.",
      tooLong: `Keep your first name to ${FIRST_NAME_MAX} characters.`,
    }),
  ),
  city: z.string({ error: "Enter your town or city." }).pipe(
    required({
      max: CITY_MAX,
      empty: "Enter your town or city.",
      tooLong: `Keep your town or city to ${CITY_MAX} characters.`,
    }),
  ),
  bio: optional({
    max: BIO_MAX,
    tooLong: `Keep your bio to ${BIO_MAX} characters.`,
    clean: cleanMultiline,
  }),
  pronouns: optional({
    max: PRONOUNS_MAX,
    tooLong: `Keep pronouns to ${PRONOUNS_MAX} characters.`,
    clean: cleanLine,
  }),
  interests: z
    .array(z.enum(INTERESTS, { error: "Pick interests from the list." }), {
      error: "Pick interests from the list.",
    })
    .max(INTERESTS.length * 5, "Pick interests from the list.")
    .default([])
    .transform((picked) => INTERESTS.filter((i) => picked.includes(i))),
});

export type ProfileInput = z.input<typeof profileSchema>;
export type ProfileValues = z.output<typeof profileSchema>;
