import { INTERESTS, type Interest } from "~/lib/profile";
import { describe, type Errors, FieldError, Optional } from "./field-parts";
import { errorId, fieldId, interestLabel } from "./logic";

export function InterestsField({
  picked,
  errors,
  disabled,
  onToggle,
}: {
  picked: Interest[];
  errors: Errors;
  disabled: boolean;
  onToggle: (interest: Interest) => void;
}) {
  return (
    <fieldset
      className="min-w-0"
      aria-describedby={describe(
        errors.problems.interests && errorId("interests"),
      )}
    >
      <legend className="text-sm font-medium">
        Interests <Optional />
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {INTERESTS.map((interest, index) => (
          <button
            key={interest}
            // The first one takes focus if there is an error here.
            id={index === 0 ? fieldId("interests") : undefined}
            type="button"
            disabled={disabled}
            aria-pressed={picked.includes(interest)}
            className="min-h-11 cursor-pointer rounded-full border border-black/20 px-4 text-sm aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background dark:border-white/20"
            onClick={() => onToggle(interest)}
          >
            {interestLabel(interest)}
          </button>
        ))}
      </div>
      <FieldError field="interests" errors={errors} />
    </fieldset>
  );
}
