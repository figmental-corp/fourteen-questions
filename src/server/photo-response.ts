import "server-only";
import { photoStore } from "./photo-store";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

/** Sends a photo. The caller must already have checked who is asking. */
export async function photoResponse(key: string | null): Promise<Response> {
  if (!key) return new Response(null, { status: 404, headers });
  let file: ReadableStream | null;
  try {
    file = await photoStore().get(key);
  } catch {
    // Storage errors can name the file, so they stop here.
    return new Response(null, { status: 503, headers });
  }
  if (!file) return new Response(null, { status: 404, headers });
  return new Response(file, {
    headers: { ...headers, "Content-Type": "image/jpeg" },
  });
}
