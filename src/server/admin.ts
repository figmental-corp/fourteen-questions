import "server-only";
import { auth } from "@clerk/nextjs/server";

/**
 * Whether the caller is a reviewer: `"role": "admin"` in their Clerk public
 * metadata, which only the Clerk dashboard or our server can set. It reaches us
 * in the signed session token, so a change takes up to a minute to apply.
 */
export async function isAdmin(): Promise<boolean> {
  const { isAuthenticated, sessionClaims } = await auth();
  const claims = sessionClaims as { metadata?: { role?: unknown } } | null;
  return isAuthenticated === true && claims?.metadata?.role === "admin";
}
