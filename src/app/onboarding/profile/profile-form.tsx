"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ComponentProps,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  BIO_MAX,
  cleanMultiline,
  INTERESTS,
  type Interest,
} from "~/lib/profile";
import { submitProfile } from "~/server/actions/onboarding";
import {
  errorClass,
  failureMessage,
  inputClass,
  NETWORK_MESSAGE,
  primaryButtonClass,
  secondaryButtonClass,
} from "../_lib/messages";
import { useDraft, useTypedBeforeHydration } from "../_lib/use-draft";
import { mutedClass } from "../questions/[position]/styles";
import {
  bioLength,
  errorId,
  type Field,
  fieldId,
  firstProblem,
  interestLabel,
  type Problems,
  profileProblems,
  serverProblems,
  toggleInterest,
} from "./logic";
import { PhotoField } from "./photo-field";
import { usePhotoUpload } from "./use-photo-upload";

const SAVE_BUTTON_ID = "profile-save";
const COUNTER_ID = "profile-bio-counter";
const UNSAVED_ID = "profile-bio-unsaved";

export type SavedProfile = {
  firstName: string;
  city: string;
  bio: string;
  pronouns: string;
  interests: Interest[];
};

type Errors = {
  problems: Problems;
  /** The only one announced. The rest are read out on reaching their field. */
  announced: Field | "form" | null;
  attempt: number;
};

export function ProfileForm({
  userId,
  age,
  saved,
  savedPhoto,
}: {
  userId: string;
  age: number;
  saved: SavedProfile;
  savedPhoto: boolean;
}) {
  const router = useRouter();
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const [firstName, setFirstName] = useTextField(
    fieldId("firstName"),
    saved.firstName,
  );
  const [city, setCity] = useTextField(fieldId("city"), saved.city);
  const [pronouns, setPronouns] = useTextField(
    fieldId("pronouns"),
    saved.pronouns,
  );
  const [interests, setInterests] = useState(saved.interests);
  // Only the bio is kept on this device, because it is the one field that takes
  // real effort to write again. Nothing else from the profile is stored here.
  const bio = useDraft({
    userId,
    slot: "bio",
    saved: { text: saved.bio, libraryId: null },
    fieldId: fieldId("bio"),
    fieldRef: bioRef,
    clean: cleanMultiline,
  });
  const { ready } = bio;

  const [errors, setErrors] = useState<Errors>({
    problems: {},
    announced: null,
    attempt: 0,
  });
  // A new object each time, so the same field can be focused twice in a row.
  const [focusOn, setFocusOn] = useState<{ id: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const pending = saving || navigating;
  // True once the person heads elsewhere, so a slow save can't pull them on.
  const leaving = useRef(false);

  const photo = usePhotoUpload({
    savedPhoto,
    // No focus change: the person may be typing in another field by now.
    onError: (message) => addProblem("photo", message),
    onStepMissing: () => goTo("/onboarding"),
  });

  const length = bioLength(bio.draft.text);
  const tooLong = length > BIO_MAX;

  useEffect(() => {
    const leave = () => {
      leaving.current = true;
    };
    leaving.current = false;
    window.addEventListener("popstate", leave);
    return () => {
      leave();
      window.removeEventListener("popstate", leave);
    };
  }, []);

  // After rendering, when the Save button is enabled again and can take focus.
  useEffect(() => {
    if (focusOn) document.getElementById(focusOn.id)?.focus();
  }, [focusOn]);

  function addProblem(name: Field, message: string) {
    setErrors((current) => ({
      problems: { ...current.problems, [name]: message },
      announced: name,
      attempt: current.attempt + 1,
    }));
  }

  function clearProblem(name: Field) {
    setErrors((current) =>
      current.problems[name]
        ? { ...current, problems: { ...current.problems, [name]: undefined } }
        : current,
    );
  }

  function showProblems(problems: Problems) {
    const first = firstProblem(problems);
    setErrors((current) => ({
      problems,
      announced: first,
      attempt: current.attempt + 1,
    }));
    if (first === "form") setFocusOn({ id: SAVE_BUTTON_ID });
    else if (first) setFocusOn({ id: fieldId(first) });
  }

  function goTo(href: string) {
    if (leaving.current) return;
    startNavigation(() => router.push(href));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pending || photo.uploading || !ready) return;
    leaving.current = false;

    const input = {
      firstName,
      city,
      bio: bio.draft.text,
      pronouns,
      interests,
    };
    const problems = profileProblems(input, photo.hasPhoto);
    showProblems(problems);
    if (firstProblem(problems)) return;

    setSaving(true);
    try {
      const result = await submitProfile(input);
      if (result.ok) {
        bio.clearStored();
        goTo("/onboarding/done");
      } else if (result.error === "conflict" || result.error === "forbidden") {
        // An earlier step is missing or the account closed: let the server
        // pick the page. The bio draft stays.
        goTo("/onboarding");
      } else {
        const found = serverProblems(result.fieldErrors);
        showProblems(
          firstProblem(found)
            ? found
            : { form: failureMessage(result, "form") },
        );
      }
    } catch {
      showProblems({ form: NETWORK_MESSAGE });
    }
    setSaving(false);
  }

  /** What every text field shares. */
  const fieldProps = (name: Field, describedBy?: string) => ({
    id: fieldId(name),
    readOnly: pending,
    "aria-invalid": errors.problems[name] ? true : undefined,
    "aria-describedby": describe(
      errors.problems[name] && errorId(name),
      describedBy,
    ),
  });
  const typing =
    (name: Field, set: (value: string) => void) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      set(e.target.value);
      clearProblem(name);
    };

  const bioClass = `${inputClass} col-start-1 row-start-1 min-h-28 max-h-[60vh] py-3 leading-relaxed`;

  return (
    <form method="post" onSubmit={save} noValidate className="mt-8">
      {/* No name attributes: nothing here may ever reach a URL. */}
      <div className="flex flex-col gap-6">
        <div>
          <Label field="firstName">First name</Label>
          <input
            {...fieldProps("firstName")}
            type="text"
            autoComplete="given-name"
            required
            value={firstName}
            onChange={typing("firstName", setFirstName)}
            className={`${inputClass} mt-1`}
          />
          <FieldError field="firstName" errors={errors} />
        </div>

        <div>
          <p className="text-sm font-medium">Age</p>
          <p className="mt-1">
            {age} <span className={mutedClass}>(from your birth date)</span>
          </p>
        </div>

        <div>
          <Label field="city">Town or city</Label>
          <input
            {...fieldProps("city")}
            type="text"
            autoComplete="address-level2"
            required
            value={city}
            onChange={typing("city", setCity)}
            className={`${inputClass} mt-1`}
          />
          <FieldError field="city" errors={errors} />
        </div>

        <PhotoField
          src={photo.src}
          hasPhoto={photo.hasPhoto}
          uploading={photo.uploading}
          justSaved={photo.justSaved}
          ready={ready}
          locked={pending}
          invalid={Boolean(errors.problems.photo)}
          error={<FieldError field="photo" errors={errors} />}
          onChoose={(file) => {
            clearProblem("photo");
            photo.upload(file);
          }}
        />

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
              {...fieldProps("bio", COUNTER_ID)}
              ref={bioRef}
              autoComplete="off"
              value={bio.draft.text}
              onChange={typing("bio", (text) =>
                bio.update({ text, libraryId: null }),
              )}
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
              {bio.unsavedRestored &&
                "You have unsaved changes on this device."}
            </p>
            {bio.unsavedRestored && (
              <button
                type="button"
                disabled={pending}
                aria-describedby={UNSAVED_ID}
                className="min-h-11 min-w-11 cursor-pointer font-medium underline underline-offset-4 disabled:opacity-50"
                onClick={() => {
                  bio.restoreSaved();
                  clearProblem("bio");
                  // The button is about to disappear, so focus needs a place to go.
                  bioRef.current?.focus();
                }}
              >
                Use saved
              </button>
            )}
          </div>
          <FieldError field="bio" errors={errors} />
        </div>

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
                disabled={pending || !ready}
                aria-pressed={interests.includes(interest)}
                className="min-h-11 cursor-pointer rounded-full border border-black/20 px-4 text-sm aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background dark:border-white/20"
                onClick={() => {
                  setInterests((picked) => toggleInterest(picked, interest));
                  clearProblem("interests");
                }}
              >
                {interestLabel(interest)}
              </button>
            ))}
          </div>
          <FieldError field="interests" errors={errors} />
        </fieldset>

        <div>
          <Label field="pronouns" optional>
            Pronouns
          </Label>
          <input
            {...fieldProps("pronouns")}
            type="text"
            autoComplete="off"
            value={pronouns}
            onChange={typing("pronouns", setPronouns)}
            className={`${inputClass} mt-1`}
          />
          <FieldError field="pronouns" errors={errors} />
        </div>
      </div>

      <FieldError field="form" errors={errors} />
      <div className="mt-8 flex items-center justify-between gap-3">
        <Link
          href="/onboarding/questions/7"
          prefetch={false}
          onNavigate={() => {
            leaving.current = true;
          }}
          className={secondaryButtonClass}
        >
          Back
        </Link>
        <button
          id={SAVE_BUTTON_ID}
          type="submit"
          className={primaryButtonClass}
          disabled={pending || photo.uploading || !ready}
        >
          {saveLabel(saving, photo.uploading)}
        </button>
      </div>
    </form>
  );
}

function saveLabel(saving: boolean, uploading: boolean): string {
  if (saving) return "Saving…";
  // The photo can be off screen on a phone, so say here what Save waits for.
  return uploading ? "Uploading photo…" : "Save and finish";
}

/** A text field's value, keeping what was typed while the page was loading. */
function useTextField(id: string, saved: string) {
  const typedEarly = useTypedBeforeHydration(id);
  const [value, setValue] = useState(saved);
  const restore = useEffectEvent(() => {
    if (typedEarly !== null) setValue(typedEarly);
  });
  useEffect(() => restore(), []);
  return [value, setValue] as const;
}

function describe(...ids: (string | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}

function Optional() {
  return <span className={`font-normal ${mutedClass}`}>(optional)</span>;
}

function Label({
  field,
  optional = false,
  children,
}: {
  field: Field;
  optional?: boolean;
  children: ComponentProps<"label">["children"];
}) {
  return (
    <label htmlFor={fieldId(field)} className="block text-sm font-medium">
      {children} {optional && <Optional />}
    </label>
  );
}

function FieldError({
  field,
  errors,
}: {
  field: Field | "form";
  errors: Errors;
}) {
  const message = errors.problems[field];
  if (!message) return null;
  const announced = errors.announced === field;
  return (
    <p
      // A new key each time, so pressing Save again repeats the announcement.
      key={announced ? errors.attempt : "quiet"}
      id={errorId(field)}
      role={announced ? "alert" : undefined}
      className={`mt-2 ${errorClass}`}
    >
      {message}
    </p>
  );
}
