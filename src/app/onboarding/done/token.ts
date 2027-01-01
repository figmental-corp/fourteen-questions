/**
 * Whether a Clerk session token carries `metadata.onboarded`, which is what
 * src/proxy.ts checks before letting anyone open /deck. Reads the token without
 * verifying it, so use it only to decide what to show.
 */
export function tokenSaysOnboarded(token: string | null): boolean {
  try {
    const payload = token?.split(".")[1];
    if (!payload) return false;
    const json = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
    return JSON.parse(json)?.metadata?.onboarded === true;
  } catch {
    return false;
  }
}
