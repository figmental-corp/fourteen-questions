"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  type Advice,
  BLOCK_MESSAGES,
  blockReason,
  normalizeQuestion,
  QUESTION_MAX,
  questionLength,
  RAW_TEXT_MAX,
  RAW_TEXT_MESSAGE,
  sameQuestion,
} from "~/lib/question-rules";
import { submitQuestion } from "~/server/actions/onboarding";
import {
  errorClass,
  failureMessage,
  inputClass,
  mutedClass,
  NETWORK_MESSAGE,
  primaryButtonClass,
  secondaryButtonClass,
} from "../../_lib/messages";
import { useDraft } from "../../_lib/use-draft";
import { Guide } from "./guide";
import { LibraryPicker } from "./library-picker";
import { adviceToShow, type LibraryItem, QUESTION_FIELD_ID } from "./logic";

const ADVICE_DELAY_MS = 600;

/** Why this text can't be saved, or null. The server checks again. */
function problemWith(text: string): string | null {
  const reason = blockReason(text);
  if (reason) return BLOCK_MESSAGES[reason];
  return text.length > RAW_TEXT_MAX ? RAW_TEXT_MESSAGE : null;
}

/** Render with key={position}, so nothing carries over between questions. */
export function QuestionForm({
  userId,
  position,
  savedText,
  savedLibraryId,
  library,
  usedIds,
  backHref,
  nextHref,
  saveLabel = "Save & next",
}: {
  userId: string;
  position: number;
  savedText: string;
  savedLibraryId: string | null;
  library: LibraryItem[];
  usedIds: string[];
  backHref: string;
  nextHref: string;
  saveLabel?: string;
}) {
  const router = useRouter();
  const counterId = useId();
  const errorId = useId();
  const unsavedId = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const adviceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { draft, ready, unsavedRestored, update, restoreSaved, clearStored } =
    useDraft({
      userId,
      slot: position,
      saved: { text: savedText, libraryId: savedLibraryId },
      fieldId: QUESTION_FIELD_ID,
      fieldRef,
      clean: normalizeQuestion,
    });
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [error, setError] = useState<{
    message: string;
    attempt: number;
  } | null>(null);
  const attempt = useRef(0);
  // True once the person heads elsewhere, so a slow save can't pull them on.
  const leaving = useRef(false);
  const [announcement, setAnnouncement] = useState("");
  const [saving, setSaving] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const pending = saving || navigating;

  const { text } = draft;
  const length = questionLength(text);
  const tooLong = length > QUESTION_MAX;

  useEffect(() => {
    const leave = () => {
      leaving.current = true;
    };
    leaving.current = false;
    window.addEventListener("popstate", leave);
    return () => {
      leave();
      window.removeEventListener("popstate", leave);
      clearTimeout(adviceTimer.current);
    };
  }, []);

  function handleTyping(value: string) {
    // An emptied box is a fresh start, no longer based on a library question.
    const libraryId = value.trim() === "" ? null : draft.libraryId;
    update({ text: value, libraryId });
    setError(null);
    setAnnouncement("");
    clearTimeout(adviceTimer.current);
    adviceTimer.current = setTimeout(
      () => setAdvice(adviceToShow(value)),
      ADVICE_DELAY_MS,
    );
  }

  function chooseIdea(item: LibraryItem) {
    clearTimeout(adviceTimer.current);
    update({ text: item.text, libraryId: item.id });
    setError(null);
    setAdvice(null);
    setAnnouncement(`Added to your question: ${item.text}`);
    fieldRef.current?.focus();
  }

  function backToSaved() {
    restoreSaved();
    setError(null);
    setAnnouncement("Your saved question is back.");
    // The button is about to disappear, so focus needs somewhere to go.
    fieldRef.current?.focus();
  }

  function showError(message: string) {
    clearTimeout(adviceTimer.current);
    setAdvice(null);
    attempt.current += 1;
    setError({ message, attempt: attempt.current });
    fieldRef.current?.focus();
  }

  function goTo(href: string) {
    if (leaving.current) return;
    startNavigation(() => router.push(href));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pending || !ready) return;
    leaving.current = false;
    setError(null);

    if (savedText !== "" && sameQuestion(text, savedText)) {
      clearStored();
      goTo(nextHref);
      return;
    }
    const problem = problemWith(text);
    if (problem) {
      showError(problem);
      return;
    }

    setSaving(true);
    try {
      const result = await submitQuestion({
        position,
        text,
        libraryId: draft.libraryId,
      });
      if (result.ok) {
        clearStored();
        goTo(nextHref);
      } else if (result.error === "conflict" || result.error === "forbidden") {
        // An earlier step is missing or the account closed: let the server
        // pick the page. The draft stays.
        goTo("/onboarding");
      } else {
        showError(failureMessage(result, "text"));
      }
    } catch {
      showError(NETWORK_MESSAGE);
    }
    setSaving(false);
  }

  const boxClass = `${inputClass} col-start-1 row-start-1 min-h-28 max-h-[60vh] py-3 leading-relaxed`;

  return (
    <form method="post" onSubmit={save} noValidate className="mt-4">
      {/* The hidden copy sets the height, so the box grows with its text. */}
      <div className="grid">
        <div
          aria-hidden="true"
          className={`${boxClass} invisible overflow-hidden whitespace-pre-wrap wrap-anywhere`}
        >
          {`${text} `}
        </div>
        {/* No name attribute: the text must never be able to reach a URL. */}
        <textarea
          id={QUESTION_FIELD_ID}
          ref={fieldRef}
          required
          autoComplete="off"
          value={text}
          readOnly={pending}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${errorId} ${counterId}` : counterId}
          className={`${boxClass} resize-none wrap-anywhere`}
        />
      </div>
      <p
        id={counterId}
        className={`mt-1 text-right tabular-nums ${tooLong ? `font-medium ${errorClass}` : `text-sm ${mutedClass}`}`}
      >
        <span aria-hidden="true">
          {length}/{QUESTION_MAX}
        </span>
        <span className="sr-only">
          {length} of {QUESTION_MAX} characters
        </span>
      </p>

      <div className="flex flex-wrap items-center gap-x-3 text-sm">
        {/* Always present, like the notes below. */}
        <p id={unsavedId} aria-live="polite" className={mutedClass}>
          {unsavedRestored && "You have unsaved changes on this device."}
        </p>
        {unsavedRestored && (
          <button
            type="button"
            disabled={pending}
            aria-describedby={unsavedId}
            className="min-h-11 min-w-11 cursor-pointer font-medium underline underline-offset-4 disabled:opacity-50"
            onClick={backToSaved}
          >
            Use saved
          </button>
        )}
      </div>

      {error && (
        // A new key each time, so pressing Save again repeats the announcement.
        <p
          key={error.attempt}
          id={errorId}
          role="alert"
          className={`mt-1 ${errorClass}`}
        >
          {error.message}
        </p>
      )}
      {/* Always present, so screen readers notice when a note appears. */}
      <div aria-live="polite" className="text-sm">
        {!error && tooLong && (
          <p className={`mt-1 ${errorClass}`}>{BLOCK_MESSAGES.too_long}</p>
        )}
        {!error && !tooLong && advice && (
          <div className="mt-1 rounded-lg bg-black/5 px-3 py-2 dark:bg-white/10">
            <p>{advice.message}</p>
            {advice.example && (
              <p className="mt-1">For example: “{advice.example}”</p>
            )}
          </div>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="mt-4 divide-y divide-black/10 border-y border-black/10 dark:divide-white/10 dark:border-white/10">
        <Guide open={position === 1} />
        <LibraryPicker
          library={library}
          usedIds={usedIds}
          currentText={text}
          disabled={pending}
          onChoose={chooseIdea}
        />
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Link
          href={backHref}
          prefetch={false}
          onNavigate={() => {
            leaving.current = true;
          }}
          className={secondaryButtonClass}
        >
          Back
        </Link>
        <button
          type="submit"
          className={primaryButtonClass}
          disabled={pending || !ready}
        >
          {saving ? "Saving…" : saveLabel}
        </button>
      </div>
    </form>
  );
}
