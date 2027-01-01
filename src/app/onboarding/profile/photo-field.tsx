"use client";

import { type ReactNode, useState } from "react";
import { secondaryButtonClass } from "../_lib/messages";
import { mutedClass } from "../questions/[position]/styles";
import { errorId, fieldId } from "./logic";

/** Choose, see and replace the photo. The saving itself is in usePhotoUpload. */
export function PhotoField({
  src,
  hasPhoto,
  uploading,
  justSaved,
  ready,
  locked,
  invalid,
  error,
  onChoose,
}: {
  src: string | null;
  hasPhoto: boolean;
  uploading: boolean;
  justSaved: boolean;
  ready: boolean;
  /** True while the rest of the form is being saved. */
  locked: boolean;
  invalid: boolean;
  error: ReactNode;
  onChoose: (file: File) => void;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = src !== null && src === failedSrc;
  // Not `disabled`, which would drop keyboard focus during every upload.
  const inert = uploading || locked;

  return (
    <div>
      <p id="profile-photo-label" className="text-sm font-medium">
        Photo
      </p>
      <div className="mt-2 flex items-center gap-4">
        <div className="flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-black/5 dark:bg-white/10">
          {/* Waits for the page to be ready, or a failed load would go unnoticed. */}
          {ready && src && !failed ? (
            // A plain img: the image optimizer must never see a private photo.
            // biome-ignore lint/performance/noImgElement: see above
            <img
              src={src}
              // biome-ignore lint/a11y/noRedundantAlt: says whose photo it is
              alt="Your photo"
              onError={() => setFailedSrc(src)}
              className={`size-full object-cover ${uploading ? "opacity-60" : ""}`}
            />
          ) : (
            <PersonIcon />
          )}
        </div>
        <div>
          <input
            id={fieldId("photo")}
            type="file"
            accept="image/*"
            className="peer sr-only"
            disabled={!ready}
            aria-disabled={inert || undefined}
            aria-labelledby="profile-photo-label profile-photo-button"
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId("photo") : undefined}
            onClick={(e) => {
              if (inert) e.preventDefault();
            }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Emptied so choosing the same file again still counts.
              e.target.value = "";
              if (file && !inert) onChoose(file);
            }}
          />
          <label
            id="profile-photo-button"
            htmlFor={fieldId("photo")}
            className={`${secondaryButtonClass} peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${inert ? "opacity-50" : "cursor-pointer"}`}
          >
            {hasPhoto ? "Replace photo" : "Choose a photo"}
          </label>
          {/* Always present, so screen readers notice when it changes. */}
          <p aria-live="polite" className={`mt-2 text-sm ${mutedClass}`}>
            {uploading && "Uploading…"}
            {!uploading && failed && "We can't show your photo right now."}
            {!uploading && !failed && justSaved && "Photo saved."}
          </p>
        </div>
      </div>
      {error}
    </div>
  );
}

function PersonIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-12 text-black/20 dark:text-white/20"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0Z" />
    </svg>
  );
}
