import { getViewer } from "~/server/auth";
import { photoStore } from "~/server/photo-store";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

/** The signed-in person's own photo. There is no way to ask for anyone else's. */
export async function GET(): Promise<Response> {
  const viewer = await getViewer();
  if (viewer?.status !== "active" || !viewer.photoBlobKey) {
    return new Response(null, { status: 404, headers });
  }
  let file: ReadableStream | null;
  try {
    file = await photoStore().get(viewer.photoBlobKey);
  } catch {
    // Storage errors can name the file, so they stop here.
    return new Response(null, { status: 503, headers });
  }
  if (!file) return new Response(null, { status: 404, headers });
  return new Response(file, {
    headers: { ...headers, "Content-Type": "image/jpeg" },
  });
}
