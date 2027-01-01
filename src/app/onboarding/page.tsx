export default function OnboardingPage() {
  // M2.2 builds onboarding: 18+ gate → phone verification → zip + radius → intent →
  // interests → all 7 questions → reveal profile. On completion it sets
  // profiles.onboardedAt and Clerk publicMetadata.onboarded = true.
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center p-4">
      <h1 className="text-2xl font-bold">Welcome to Fourteen Questions</h1>
      <p className="mt-2 text-black/60 dark:text-white/60">
        Before you meet anyone, you&apos;ll write the seven questions you&apos;d
        ask to really get to know someone. Onboarding is coming soon.
      </p>
    </main>
  );
}
