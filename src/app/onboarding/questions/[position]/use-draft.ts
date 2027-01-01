"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import { createDraftStore, type Draft, draftKey, draftToKeep } from "./drafts";

// Shared by every question, so the in-memory fallback survives navigation.
const store = createDraftStore(() => window.localStorage);

/**
 * The text being written. Starts as the saved text, so the first render matches
 * the server, then any draft on this device replaces it after mounting.
 */
export function useDraft(
  userId: string,
  position: number,
  saved: Draft,
  fieldRef: RefObject<HTMLTextAreaElement | null>,
) {
  const key = draftKey(userId, position);
  const [draft, setDraft] = useState(saved);
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const stored = store.load(key);
    const kept = stored && draftToKeep(stored, saved.text);
    if (kept) {
      setDraft(kept);
      return;
    }
    if (stored) store.clear(key);
    // Keep anything typed before this page's JavaScript was ready.
    const typed = fieldRef.current?.value ?? "";
    if (typed !== saved.text) {
      setDraft({ text: typed, libraryId: saved.libraryId });
    }
  }, [key, saved, fieldRef]);

  return {
    draft,
    /** Updates the text and stores it at once, so leaving never loses typing. */
    update(next: Draft) {
      setDraft(next);
      const kept = draftToKeep(next, saved.text);
      if (kept) store.save(key, kept);
      else store.clear(key);
    },
    clearStored: () => store.clear(key),
  };
}
