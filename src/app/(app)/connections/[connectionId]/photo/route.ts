import { z } from "zod";
import { getViewer } from "~/server/auth";
import { db } from "~/server/db";
import { photoResponse } from "~/server/photo-response";
import { connectionPhotoKey } from "~/server/services/reveal";

/** The photo of someone the viewer is connected to, for as long as they are. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ connectionId: string }> },
): Promise<Response> {
  const viewer = await getViewer();
  const id = z.uuid().safeParse((await params).connectionId);
  if (viewer?.status !== "active" || !id.success) return photoResponse(null);
  return photoResponse(await connectionPhotoKey(db(), viewer.userId, id.data));
}
