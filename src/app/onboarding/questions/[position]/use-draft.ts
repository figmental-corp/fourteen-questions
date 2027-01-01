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
import { QUESTION_FIELD_ID } from "./logic";

// Shared by every question, so the in-memory fallback survives navigation.
const store = createDraftStore(() => window.localStorage);

/**
 * The text being written. Starts as the saved text, so the first render matches
 * the server. Once mounted, a draft on this device or anything typed while the
 * page was loading replaces it, and `ready` turns true.
 */
export function useDraft(
  userId: string,
  position: number,
  saved: Draft,
  fieldRef: RefObject<HTMLTextAreaElement | null>,
) {
  const key = draftKey(userId, position);
  const [draft, setDraft] = useState(saved);
  const [ready, setReady] = useState(false);
  const [unsavedRestored, setUnsavedRestored] = useState(false);
  const restored = useRef(false);
  const typedEarly = useTypedBeforeHydration();

  /** Shows the text and stores it at once, so leaving never loses typing. */
  function update(next: Draft, previous = draft) {
    setDraft(next);
    setUnsavedRestored(false);
    const kept = draftToKeep(next, saved.text);
    if (kept) store.save(key, kept);
    else store.clear(key, previous);
  }

  const restore = useEffectEvent(() => {
    store.tidy(userId);
    const stored = store.load(key);
    const inBox = fieldRef.current?.value ?? saved.text;
    const typed = inBox === saved.text ? (typedEarly ?? saved.text) : inBox;
    const initial = initialDraft(saved, stored, typed);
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
 * What the server-rendered box holds as React takes over the page, or null on
 * later navigations. Read while rendering because hydrating a box that already
 * has saved text resets it, losing any edit made while the page was loading.
 */
function useTypedBeforeHydration(): string | null {
  const hydrating = useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true,
  );
  const [typed] = useState(() => {
    if (!hydrating || typeof document === "undefined") return null;
    const box = document.getElementById(QUESTION_FIELD_ID);
    return box instanceof HTMLTextAreaElement ? box.value : null;
  });
  return typed;
}
