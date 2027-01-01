// Photo limits and messages shared by the browser form and the server.

/** Largest upload the server accepts. Vercel stops requests at 4.5 MB. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const PHOTO_UNREADABLE_MESSAGE =
  "We couldn't read that photo. Try a JPEG, PNG or WebP.";
export const PHOTO_TOO_BIG_MESSAGE =
  "That photo is too big. Choose one under 4 MB.";
