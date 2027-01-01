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
  const memory = new Map<string, Draft>();
  return {
    load(key: string): Draft | null {
      const held = memory.get(key);
      if (held) return held;
      try {
        return parse(getStorage().getItem(key));
      } catch {
        return null;
      }
    },
    save(key: string, draft: Draft): void {
      try {
        getStorage().setItem(key, JSON.stringify(draft));
        memory.delete(key);
      } catch {
        memory.set(key, draft);
      }
    },
    clear(key: string): void {
      memory.delete(key);
      try {
        getStorage().removeItem(key);
      } catch {
        // Nothing was stored, so there is nothing to remove.
      }
    },
  };
}
