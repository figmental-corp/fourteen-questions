"use client";

import { useRef, useState } from "react";
import {
  MAX_PHOTO_BYTES,
  PHOTO_TOO_BIG_MESSAGE,
  PHOTO_UNREADABLE_MESSAGE,
} from "~/lib/photo";
import { submitPhoto } from "~/server/actions/onboarding";
import { failureMessage, NETWORK_MESSAGE } from "../_lib/messages";
import { shrinkPhoto } from "./shrink-photo";

// Counts up for as long as this browser tab lives, so the address always
// changes when the photo might have. It says nothing about the photo itself.
let lastVersion = 0;
const nextVersion = () => ++lastVersion;

/**
 * Saves a photo as soon as it is chosen, apart from the text fields. One at a
 * time: choices made during an upload are ignored, and the control says so.
 */
export function usePhotoUpload({
  savedPhoto,
  onError,
  onStepMissing,
}: {
  savedPhoto: boolean;
  onError: (message: string) => void;
  /** An earlier step is missing or the account closed. */
  onStepMissing: () => void;
}) {
  const [hasPhoto, setHasPhoto] = useState(savedPhoto);
  const [version, setVersion] = useState(nextVersion);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const busy = useRef(false);

  async function upload(file: File) {
    if (busy.current) return;
    busy.current = true;
    setUploading(true);
    setJustSaved(false);
    let previewUrl: string | null = null;
    try {
      const photo = await shrinkPhoto(file);
      if (!photo) {
        onError(PHOTO_UNREADABLE_MESSAGE);
        return;
      }
      if (photo.size > MAX_PHOTO_BYTES) {
        onError(PHOTO_TOO_BIG_MESSAGE);
        return;
      }
      previewUrl = URL.createObjectURL(photo);
      setPreview(previewUrl);
      const result = await submitPhoto({ photo });
      if (result.ok) {
        setHasPhoto(true);
        setVersion(nextVersion());
        setJustSaved(true);
      } else if (result.error === "conflict" || result.error === "forbidden") {
        onStepMissing();
      } else {
        onError(failureMessage(result, "photo"));
      }
    } catch {
      onError(NETWORK_MESSAGE);
    } finally {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreview(null);
      setUploading(false);
      busy.current = false;
    }
  }

  return {
    hasPhoto,
    uploading,
    justSaved,
    /** The photo being sent, else the saved one, else null. */
    src: preview ?? (hasPhoto ? `/onboarding/photo?v=${version}` : null),
    upload,
  };
}
