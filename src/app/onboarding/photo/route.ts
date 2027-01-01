import { getViewer } from "~/server/auth";
import { photoResponse } from "~/server/photo-response";

/** The signed-in person's own photo. There is no way to ask for anyone else's. */
export async function GET(): Promise<Response> {
  const viewer = await getViewer();
  return photoResponse(
    viewer?.status === "active" ? viewer.photoBlobKey : null,
  );
}
