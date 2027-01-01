import type { RefObject } from "react";
import { BIO_MAX } from "~/lib/profile";
import { errorClass, inputClass, mutedClass } from "../_lib/messages";
import type { useDraft } from "../_lib/use-draft";
import { describe, type Errors, FieldError, Label } from "./field-parts";
import { bioLength, errorId, fieldId } from "./logic";

const COUNTER_ID = "profile-bio-counter";
const UNSAVED_ID = "profile-bio-unsaved";
const bioClass = `${inputClass} col-start-1 row-start-1 min-h-28 max-h-[60vh] py-3 leading-relaxed`;

export function BioField({
  bio,
  fieldRef,
  errors,
  pending,
  onEdit,
}: {
  bio: ReturnType<typeof useDraft>;
  fieldRef: RefObject<HTMLTextAreaElement | null>;
  errors: Errors;
  pending: boolean;
  onEdit: () => void;
}) {
  const length = bioLength(bio.draft.text);
  const tooLong = length > BIO_MAX;

  return (
    <div>
      <Label field="bio" optional>
        Bio
      </Label>
      {/* The hidden copy sets the height, so the box grows with its text. */}
      <div className="mt-1 grid">
        <div
          aria-hidden="true"
          className={`${bioClass} invisible overflow-hidden whitespace-pre-wrap wrap-anywhere`}
        >
          {`${bio.draft.text} `}
        </div>
        <textarea
          id={fieldId("bio")}
          readOnly={pending}
          aria-invalid={errors.problems.bio ? true : undefined}
          aria-describedby={describe(
            errors.problems.bio && errorId("bio"),
            COUNTER_ID,
          )}
          ref={fieldRef}
          autoComplete="off"
          value={bio.draft.text}
          onChange={(e) => {
            bio.update({ text: e.target.value, libraryId: null });
            onEdit();
          }}
          className={`${bioClass} resize-none wrap-anywhere`}
        />
      </div>
      <p
        id={COUNTER_ID}
        className={`mt-1 text-right tabular-nums ${tooLong ? `font-medium ${errorClass}` : `text-sm ${mutedClass}`}`}
      >
        <span aria-hidden="true">
          {length}/{BIO_MAX}
        </span>
        <span className="sr-only">
          {length} of {BIO_MAX} characters
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-x-3 text-sm">
        {/* Always present, so screen readers notice when the note appears. */}
        <p id={UNSAVED_ID} aria-live="polite" className={mutedClass}>
          {bio.unsavedRestored && "You have unsaved changes on this device."}
        </p>
        {bio.unsavedRestored && (
          <button
            type="button"
            disabled={pending}
            aria-describedby={UNSAVED_ID}
            className="min-h-11 min-w-11 cursor-pointer font-medium underline underline-offset-4 disabled:opacity-50"
            onClick={() => {
              bio.restoreSaved();
              onEdit();
              // The button is about to disappear, so focus needs a place to go.
              fieldRef.current?.focus();
            }}
          >
            Use saved
          </button>
        )}
      </div>
      <FieldError field="bio" errors={errors} />
    </div>
  );
}
