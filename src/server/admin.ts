import "server-only";
import { auth } from "@clerk/nextjs/server";
import { getViewer } from "~/server/auth";

/**
 * Whether the caller is a reviewer: `"role": "admin"` in their Clerk public
 * metadata, which only the Clerk dashboard or our server can set. It reaches us
 * in the signed session token, so a change takes up to a minute to apply. A
 * suspended or closed account is never a reviewer, whatever its role.
 */
export async function isAdmin(): Promise<boolean> {
  const { isAuthenticated, sessionClaims } = await auth();
  const claims = sessionClaims as { metadata?: { role?: unknown } } | null;
  if (isAuthenticated !== true || claims?.metadata?.role !== "admin") {
    return false;
  }
  return (await getViewer())?.status === "active";
}
