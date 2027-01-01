import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import type { OnboardingClerk } from "~/server/services/finish-onboarding";

/** Clerk calls that finishing onboarding needs. */
export const onboardingClerk: OnboardingClerk = {
  async hasVerifiedPhone(clerkUserId) {
    const clerk = await clerkClient();
    const user = await clerk.users.getUser(clerkUserId);
    return user.phoneNumbers.some((p) => p.verification?.status === "verified");
  },
  async markOnboarded(clerkUserId) {
    const clerk = await clerkClient();
    // Merges into publicMetadata, so the internal userId stays.
    await clerk.users.updateUserMetadata(clerkUserId, {
      publicMetadata: { onboarded: true },
    });
  },
};
