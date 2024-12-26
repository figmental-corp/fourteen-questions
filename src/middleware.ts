import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "./server/db";
import { eq } from "drizzle-orm";
import { users } from "./server/db/schema";

const cache = new Map<string, any>();

const isProtectedRoute = createRouteMatcher(["/auth/(.*)"]);

const isProfileRoute = createRouteMatcher(["/auth/profile(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    auth().protect();
  } else {
    return NextResponse.next();
  }

  try {
    const profile = await db.query.users.findFirst({
      where: eq(users.id, auth().userId || ""),
    });

    if (!profile?.id) {
      return NextResponse.redirect(new URL("/auth/profile", req.url));
    }
  } catch (error) {
    console.error("Profile check failed:", error);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
