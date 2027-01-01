import { z } from "zod";
import { isAdmin } from "~/server/admin";
import { db } from "~/server/db";
import { photoResponse } from "~/server/photo-response";
import { reportedPhotoKey } from "~/server/services/reports";

/** For reviewers, while the report is open. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reportId: string }> },
): Promise<Response> {
  const id = z.uuid().safeParse((await params).reportId);
  if (!id.success || !(await isAdmin())) return photoResponse(null);
  return photoResponse(await reportedPhotoKey(db(), id.data));
}
