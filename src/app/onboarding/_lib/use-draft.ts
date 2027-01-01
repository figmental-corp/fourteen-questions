"use client";

import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  createDraftStore,
  type Draft,
  draftKey,
  draftToKeep,
  initialDraft,
  replacesSaved,
} from "./drafts";

// Shared by every question and the bio, so the in-memory fallback survives navigation.
const store = createDraftStore(() => window.localStorage);

/** Drops unsent text about a card or quest that is over. */
export const forgetDrafts = (userId: string, about: string) =>
  store.forget(userId, about);

/**
 * The text being written. Starts as the saved text, so the first render matches
 * the server. Once mounted, a draft on this device or anything typed while the
 * page was loading replaces it, and `ready` turns true.
 */
export function useDraft({
  userId,
  slot,
  saved,
  fieldId,
  fieldRef,
  clean,
}: {
  userId: string;
  slot: number | string;
  saved: Draft;
  fieldId: string;
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  /** The text as the server would save it, for spotting real changes. */
  clean: (text: string) => string;
}) {
  const key = draftKey(userId, slot);
  const [draft, setDraft] = useState(saved);
  const [ready, setReady] = useState(false);
  const [unsavedRestored, setUnsavedRestored] = useState(false);
  const restored = useRef(false);
  const typedEarly = useTypedBeforeHydration(fieldId);

  /** Shows the text and stores it at once, so leaving never loses typing. */
  function update(next: Draft, previous = draft) {
    setDraft(next);
    setUnsavedRestored(false);
    const kept = draftToKeep(next, saved.text, clean);
    if (kept) store.save(key, kept);
    else store.clear(key, previous);
  }

  const restore = useEffectEvent(() => {
    store.tidy(userId);
    const stored = store.load(key);
    const inBox = fieldRef.current?.value ?? saved.text;
    const typed = inBox === saved.text ? (typedEarly ?? saved.text) : inBox;
    const initial = initialDraft(saved, stored, typed, clean);
    // Already stored. Writing it again would make an old draft look new.
    if (initial === stored) setDraft(initial);
    else update(initial, stored ?? saved);
    setUnsavedRestored(replacesSaved(saved, stored, initial));
    setReady(true);
  });

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    restore();
  }, []);

  return {
    draft,
    ready,
    /** The box opened with a draft over saved text, and nothing changed since. */
    unsavedRestored,
    update: (next: Draft) => update(next),
    /** Goes back to the saved text and drops the draft. */
    restoreSaved: () => update(saved),
    /** Forgets the stored copy, unless another tab has since replaced it. */
    clearStored: () => store.clear(key, draft),
  };
}

const subscribeToNothing = () => () => {};

/**
 * What a server-rendered text field holds as React takes over the page, or null on
 * later navigations. Read while rendering because hydrating a field that already
 * has saved text resets it, losing any edit made while the page was loading.
 */
export function useTypedBeforeHydration(fieldId: string): string | null {
  const hydrating = useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true,
  );
  const [typed] = useState(() => {
    if (!hydrating || typeof document === "undefined") return null;
    const field = document.getElementById(fieldId);
    return field instanceof HTMLTextAreaElement ||
      field instanceof HTMLInputElement
      ? field.value
      : null;
  });
  return typed;
}
