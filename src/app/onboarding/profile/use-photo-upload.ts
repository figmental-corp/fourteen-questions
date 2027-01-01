"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { submitPhoto } from "~/server/actions/onboarding";
import { createPhotoUploads, IDLE } from "./photo-uploads";
import { shrinkPhoto } from "./shrink-photo";

const uploads = createPhotoUploads({
  shrink: shrinkPhoto,
  submit: submitPhoto,
});

// Counts up for as long as this browser tab lives, so each visit to the form
// asks for the photo afresh. It says nothing about the photo itself.
let lastVersion = 0;
const nextVersion = () => ++lastVersion;

/**
 * Saves a photo as soon as it is chosen, apart from the text fields. A form
 * opened while an earlier upload is still running picks it up where it is.
 */
export function usePhotoUpload({
  userId,
  savedPhoto,
  onError,
  onStepMissing,
}: {
  userId: string;
  savedPhoto: boolean;
  onError: (message: string) => void;
  /** An earlier step is missing or the account closed. */
  onStepMissing: () => void;
}) {
  const subscribe = useCallback(
    (onChange: () => void) => uploads.subscribe(userId, onChange),
    [userId],
  );
  const { uploading, saved, file, outcome } = useSyncExternalStore(
    subscribe,
    () => uploads.get(userId),
    () => IDLE,
  );
  const [version] = useState(nextVersion);
  const fileUrl = useObjectUrl(file);
  const hasPhoto = savedPhoto || saved;

  const report = useEffectEvent(() => {
    if (outcome?.kind === "error") onError(outcome.message);
    if (outcome?.kind === "step-missing") onStepMissing();
  });
  useEffect(() => {
    if (outcome) report();
  }, [outcome]);

  const savedUrl = hasPhoto ? `/onboarding/photo?v=${version}` : null;
  return {
    hasPhoto,
    uploading,
    justSaved: outcome?.kind === "saved",
    /** The picture chosen here, else the saved one, else null. */
    src: file ? fileUrl : savedUrl,
    upload: (chosen: File) => uploads.choose(userId, chosen),
  };
}

/** An address for showing a file, given up when it changes or the form closes. */
function useObjectUrl(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  // Before painting, so there is no blank frame between two pictures.
  useLayoutEffect(() => {
    if (!file) return;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
      setUrl(null);
    };
  }, [file]);
  return url;
}
