import "server-only";
import { redirect } from "next/navigation";
import { getViewer, type Viewer } from "~/server/auth";

/**
 * The signed-in member. proxy.ts has already sent people who haven't finished
 * onboarding away, so anyone else here has a closed account. They go to the
 * home page: /onboarding would send them straight back.
 */
export async function requireMember(): Promise<Viewer> {
  const viewer = await getViewer();
  if (viewer?.status !== "active" || !viewer.onboardedAt) redirect("/");
  return viewer;
}
