// Keeps track of photo uploads for the whole browser tab, because an upload
// carries on when the person leaves the form that started it. Pure apart from
// the two functions it is given.
import {
  MAX_PHOTO_BYTES,
  PHOTO_TOO_BIG_MESSAGE,
  PHOTO_UNREADABLE_MESSAGE,
} from "~/lib/photo";
import type { ActionResult } from "~/server/actions/action";
import { failureMessage, NETWORK_MESSAGE } from "../_lib/messages";

export type UploadOutcome =
  | { kind: "saved" }
  | { kind: "error"; message: string }
  /** An earlier step is missing or the account closed. */
  | { kind: "step-missing" };

export type PhotoUploadState = {
  uploading: boolean;
  /** An upload from this tab was saved, whatever the page said when it loaded. */
  saved: boolean;
  /** The picture to show: the one being sent, else the last one saved here. */
  file: File | null;
  /** How the last upload ended. Null while one is running. */
  outcome: UploadOutcome | null;
};

/** One object, so an unchanged state compares as equal. */
export const IDLE: PhotoUploadState = {
  uploading: false,
  saved: false,
  file: null,
  outcome: null,
};

export function createPhotoUploads({
  shrink,
  submit,
}: {
  /** Null if the file can't be read. */
  shrink: (file: File) => Promise<File | null>;
  submit: (input: { photo: File }) => Promise<ActionResult<unknown>>;
}) {
  // Both by user id, so two people using one tab never see each other's.
  const states = new Map<string, PhotoUploadState>();
  const listeners = new Map<string, Set<() => void>>();

  const get = (userId: string) => states.get(userId) ?? IDLE;

  function update(userId: string, change: Partial<PhotoUploadState>) {
    states.set(userId, { ...get(userId), ...change });
    for (const notify of listeners.get(userId) ?? []) notify();
  }

  async function send(userId: string, chosen: File): Promise<UploadOutcome> {
    try {
      const photo = await shrink(chosen);
      if (!photo) return { kind: "error", message: PHOTO_UNREADABLE_MESSAGE };
      if (photo.size > MAX_PHOTO_BYTES) {
        return { kind: "error", message: PHOTO_TOO_BIG_MESSAGE };
      }
      update(userId, { file: photo });
      const result = await submit({ photo });
      if (result.ok) return { kind: "saved" };
      if (result.error === "conflict" || result.error === "forbidden") {
        return { kind: "step-missing" };
      }
      return { kind: "error", message: failureMessage(result, "photo") };
    } catch {
      return { kind: "error", message: NETWORK_MESSAGE };
    }
  }

  return {
    get,

    /** Call while a form is open. Returns the function to call when it closes. */
    subscribe(userId: string, onChange: () => void): () => void {
      const open = listeners.get(userId) ?? new Set();
      listeners.set(userId, open.add(onChange));
      return () => {
        open.delete(onChange);
        const state = get(userId);
        if (open.size > 0 || state.uploading) return;
        // Nobody is looking: let go of the picture and the old news.
        if (state.saved) states.set(userId, { ...IDLE, saved: true });
        else states.delete(userId);
      };
    },

    /**
     * Shrinks and saves a photo. Ignored while another is on its way: with two
     * at once, the earlier could arrive last and win.
     */
    async choose(userId: string, chosen: File): Promise<void> {
      const before = get(userId);
      if (before.uploading) return;
      update(userId, { uploading: true, outcome: null });
      const outcome = await send(userId, chosen);

      const current = get(userId);
      const saved = outcome.kind === "saved";
      const watched = (listeners.get(userId)?.size ?? 0) > 0;
      update(userId, {
        uploading: false,
        saved: current.saved || saved,
        // With no form open, the next one loads the saved photo instead.
        file: watched ? (saved ? current.file : before.file) : null,
        outcome,
      });
    },
  };
}
