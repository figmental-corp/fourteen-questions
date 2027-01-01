// Pure helpers for the question screen: no React, no server-only imports.
import {
  type Advice,
  adviceFor,
  duplicateKey,
  normalizeQuestion,
  QUESTION_COUNT,
  QUESTION_MIN,
  questionLength,
  sameQuestion,
} from "~/lib/question-rules";

/** Ties the heading's label (server) to the text box (client). */
export const QUESTION_FIELD_ID = "question-text";

export const CATEGORIES = [
  { value: "playful", label: "Playful" },
  { value: "curiosity", label: "Curiosity" },
  { value: "values", label: "Values" },
  { value: "memory", label: "Memory" },
  { value: "imagination", label: "Imagination" },
  { value: "craft", label: "Craft" },
];

export const DEPTHS = [
  { value: 1, label: "Light" },
  { value: 2, label: "Medium" },
  { value: 3, label: "Deep" },
];

export type LibraryItem = {
  id: string;
  category: string;
  depth: number;
  text: string;
};

/** The position in a URL segment, or null unless it is exactly "1" to "7". */
export function parsePosition(segment: string): number | null {
  for (let position = 1; position <= QUESTION_COUNT; position++) {
    if (segment === String(position)) return position;
  }
  return null;
}

const questionPath = (position: number) => `/onboarding/questions/${position}`;

export function backPath(position: number): string {
  return position === 1 ? "/onboarding/location" : questionPath(position - 1);
}

/**
 * Where "Save & next" goes. /onboarding picks the right page itself, so it is
 * used after question 7 and after an edit once all seven are saved. Pressing
 * on without a change steps to the next question, so all seven can be reviewed.
 */
export function nextPaths(
  position: number,
  savedPositions: number[],
): { changed: string; unchanged: string } {
  const next =
    position === QUESTION_COUNT ? "/onboarding" : questionPath(position + 1);
  const allSaved = savedPositions.length === QUESTION_COUNT;
  return { changed: allSaved ? "/onboarding" : next, unchanged: next };
}

/** Advice once there is enough text to judge. */
export function adviceToShow(text: string): Advice | null {
  return questionLength(text) < QUESTION_MIN ? null : adviceFor(text);
}

/** Ids of library questions the person has already saved, edited or not. */
export function usedLibraryIds(
  library: LibraryItem[],
  saved: { text: string; libraryId: string | null }[],
): string[] {
  const ids = new Set(saved.map((q) => q.libraryId));
  const texts = new Set(saved.map((q) => duplicateKey(q.text)));
  return library
    .filter((item) => ids.has(item.id) || texts.has(duplicateKey(item.text)))
    .map((item) => item.id);
}

/** Library questions to offer. A null category or depth means any. */
export function filterLibrary(
  library: LibraryItem[],
  usedIds: string[],
  category: string | null,
  depth: number | null,
): LibraryItem[] {
  return library.filter(
    (item) =>
      !usedIds.includes(item.id) &&
      (category === null || item.category === category) &&
      (depth === null || item.depth === depth),
  );
}

/** Takes one from each category in turn, so the first few ideas vary. */
export function mixCategories(library: LibraryItem[]): LibraryItem[] {
  const groups = [...Map.groupBy(library, (item) => item.category).values()];
  const longest = Math.max(0, ...groups.map((group) => group.length));
  return Array.from({ length: longest }, (_, i) =>
    groups.flatMap((group) => group[i] ?? []),
  ).flat();
}

/** True if replacing the text would lose something the person wrote. */
export function isOwnWriting(text: string, library: LibraryItem[]): boolean {
  return (
    normalizeQuestion(text) !== "" &&
    !library.some((item) => sameQuestion(item.text, text))
  );
}
