// Unsaved question text, kept on this device only. Pure apart from the storage
// it is given, which may be missing, blocked or full.
import { normalizeQuestion, sameQuestion } from "~/lib/question-rules";

export type Draft = { text: string; libraryId: string | null };

/** Includes the person, so two people sharing a phone never see each other's. */
export function draftKey(userId: string, position: number): string {
  return `fq:draft:${userId}:${position}`;
}

/** The draft, or null if it is blank or adds nothing to the saved text. */
export function draftToKeep(draft: Draft, savedText: string): Draft | null {
  return normalizeQuestion(draft.text) === "" ||
    sameQuestion(draft.text, savedText)
    ? null
    : draft;
}

/**
 * What the box holds once the page is ready. `typed` is what it held before
 * that: anything typed while the page was loading is newest, so it wins.
 */
export function initialDraft(
  saved: Draft,
  stored: Draft | null,
  typed: string,
): Draft {
  if (typed !== saved.text && normalizeQuestion(typed) !== "") {
    return { text: typed, libraryId: saved.libraryId };
  }
  return (stored && draftToKeep(stored, saved.text)) ?? saved;
}

function sameDraft(a: Draft | null, b: Draft | null): boolean {
  return a?.text === b?.text && a?.libraryId === b?.libraryId;
}

function parse(raw: string | null): Draft | null {
  if (raw === null) return null;
  const value = JSON.parse(raw);
  if (typeof value?.text !== "string") return null;
  return {
    text: value.text,
    libraryId: typeof value.libraryId === "string" ? value.libraryId : null,
  };
}

/**
 * When storage refuses a write, the draft stays in memory instead, so moving
 * between questions still keeps it until the page is reloaded.
 */
export function createDraftStore(
  getStorage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">,
) {
  // `replaced` is the older stored draft that the one in memory stands in for.
  const memory = new Map<string, { draft: Draft; replaced: Draft | null }>();

  function read(key: string): Draft | null {
    try {
      return parse(getStorage().getItem(key));
    } catch {
      return null;
    }
  }

  return {
    load(key: string): Draft | null {
      return memory.get(key)?.draft ?? read(key);
    },
    save(key: string, draft: Draft): void {
      try {
        getStorage().setItem(key, JSON.stringify(draft));
        memory.delete(key);
      } catch {
        const held = memory.get(key);
        memory.set(key, { draft, replaced: held ? held.replaced : read(key) });
      }
    },
    /**
     * Removes the stored draft only if it is still `draft`, the one the caller
     * last loaded or saved. Newer text from another tab stays.
     */
    clear(key: string, draft: Draft): void {
      const held = memory.get(key);
      let expected: Draft | null = draft;
      if (held && sameDraft(held.draft, draft)) {
        memory.delete(key);
        expected = held.replaced;
      }
      const stored = read(key);
      if (!stored || !sameDraft(stored, expected)) return;
      try {
        getStorage().removeItem(key);
      } catch {
        // It stays until the next visit, where it is dropped if already saved.
      }
    },
  };
}
