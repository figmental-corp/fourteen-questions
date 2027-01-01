// Unsaved questions and the unsaved bio, kept on this device only. Pure apart
// from the storage it is given, which may be missing, blocked or full.
// Functions that compare text take `clean`, which gives the text as the server
// would save it. It defaults to the rule for questions.
import { normalizeQuestion } from "~/lib/question-rules";

type Clean = (text: string) => string;

/** `libraryId` is for questions; the bio leaves it null. */
export type Draft = { text: string; libraryId: string | null };

const KEY_PREFIX = "fq:draft:";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const userPrefix = (userId: string) => `${KEY_PREFIX}${userId}:`;

/** For a question's position, the bio, a deck card or a quest's answer. Includes the person, so two people sharing a phone never see each other's. */
export function draftKey(userId: string, slot: number | string): string {
  return `${userPrefix(userId)}${slot}`;
}

/** The draft, or null if it is blank or adds nothing to the saved text. */
export function draftToKeep(
  draft: Draft,
  savedText: string,
  clean: Clean = normalizeQuestion,
): Draft | null {
  const text = clean(draft.text);
  return text === "" || text === clean(savedText) ? null : draft;
}

/**
 * What the box holds once the page is ready. `typed` is what it held before
 * that: anything typed while the page was loading is newest, so it wins.
 */
export function initialDraft(
  saved: Draft,
  stored: Draft | null,
  typed: string,
  clean: Clean = normalizeQuestion,
): Draft {
  if (typed !== saved.text && clean(typed) !== "") {
    return { text: typed, libraryId: saved.libraryId };
  }
  return (stored && draftToKeep(stored, saved.text, clean)) ?? saved;
}

/** True if the box starts with a stored draft in place of saved text. */
export function replacesSaved(
  saved: Draft,
  stored: Draft | null,
  initial: Draft,
): boolean {
  return saved.text !== "" && initial === stored;
}

function sameDraft(a: Draft | null, b: Draft | null): boolean {
  return a?.text === b?.text && a?.libraryId === b?.libraryId;
}

/** Null if the draft is missing, damaged or too old. */
function parse(raw: string | null, now: number): Draft | null {
  if (raw === null) return null;
  const value = JSON.parse(raw);
  if (typeof value?.text !== "string") return null;
  if (typeof value.savedAt !== "number") return null;
  if (now - value.savedAt > MAX_AGE_MS) return null;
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
  getStorage: () => Pick<
    Storage,
    "getItem" | "setItem" | "removeItem" | "key" | "length"
  >,
  now: () => number = Date.now,
) {
  // `replaced` is the older stored draft that the one in memory stands in for.
  const memory = new Map<string, { draft: Draft; replaced: Draft | null }>();

  function read(key: string): Draft | null {
    try {
      return parse(getStorage().getItem(key), now());
    } catch {
      return null;
    }
  }

  return {
    /** Removes other people's drafts, and any that are damaged or too old. */
    tidy(userId: string): void {
      const own = userPrefix(userId);
      for (const key of memory.keys()) {
        if (!key.startsWith(own)) memory.delete(key);
      }
      try {
        const storage = getStorage();
        // Listed first, because removing one renumbers the rest.
        const keys = Array.from({ length: storage.length }, (_, i) =>
          storage.key(i),
        );
        for (const key of keys) {
          if (!key?.startsWith(KEY_PREFIX)) continue;
          if (!key.startsWith(own) || !read(key)) storage.removeItem(key);
        }
      } catch {
        // Storage is blocked, so there is nothing to tidy.
      }
    },
    /** Removes this person's drafts for a card or quest that is over. */
    forget(userId: string, about: string): void {
      const own = userPrefix(userId);
      const matches = (key: string) =>
        key.startsWith(own) && key.slice(own.length).split(":").includes(about);
      for (const key of memory.keys()) if (matches(key)) memory.delete(key);
      try {
        const storage = getStorage();
        const keys = Array.from({ length: storage.length }, (_, i) =>
          storage.key(i),
        );
        for (const key of keys)
          if (key && matches(key)) storage.removeItem(key);
      } catch {
        // Storage is blocked, so nothing was stored.
      }
    },
    load(key: string): Draft | null {
      return memory.get(key)?.draft ?? read(key);
    },
    save(key: string, draft: Draft): void {
      try {
        getStorage().setItem(key, JSON.stringify({ ...draft, savedAt: now() }));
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
