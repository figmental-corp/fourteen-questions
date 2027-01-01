import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/**
 * Proxy does REDIRECTS ONLY. It is never the authorization layer: every Server
 * Action / route handler re-checks auth and ownership (the 2024 code relied on
 * middleware alone and was exposed to CVE-2025-29927).
 *
 * The onboarding gate reads `metadata.onboarded` from the session token, so no
 * DB call happens here. Requires the Clerk session token customization
 * { "metadata": "{{user.public_metadata}}" } (see README).
 */
const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/guidelines",
  "/privacy",
  "/terms",
  "/api/webhooks(.*)",
  // Private functions run by Vercel's scheduler, which has no session.
  "/api/jobs(.*)",
]);
const isOnboardingRoute = createRouteMatcher(["/onboarding(.*)"]);
/** Reviewers needn't be members. The page and its actions check the role. */
const isAdminRoute = createRouteMatcher(["/admin(.*)"]);

type SessionMetadata = { metadata?: { onboarded?: boolean } };

export default clerkMiddleware(
  async (auth, req) => {
    if (isPublicRoute(req)) return;

    const { isAuthenticated, sessionClaims, redirectToSignIn } = await auth();
    if (!isAuthenticated) return redirectToSignIn({ returnBackUrl: req.url });

    const onboarded =
      (sessionClaims as SessionMetadata | null)?.metadata?.onboarded === true;
    if (!onboarded && !isOnboardingRoute(req) && !isAdminRoute(req)) {
      return NextResponse.redirect(new URL("/onboarding", req.url));
    }
    if (onboarded && isOnboardingRoute(req)) {
      return NextResponse.redirect(new URL("/deck", req.url));
    }
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    // Skip Next internals and static files unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
