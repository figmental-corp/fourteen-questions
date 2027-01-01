import { redirect } from "next/navigation";
import { ageOn, todayPacific } from "~/lib/age";
import { INTERESTS } from "~/lib/profile";
import { requireStep } from "../_lib/guard";
import { STEP_PATH } from "../_lib/steps";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Your profile · Fourteen Questions" };

export default async function ProfilePage() {
  const viewer = await requireStep("profile");
  // requireStep already makes sure of this; the check is for the type.
  if (!viewer.birthDate) redirect(STEP_PATH.age);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <p className="text-sm text-black/60 dark:text-white/60">Your profile</p>
      <h1 className="mt-1 text-2xl font-bold">Your private profile</h1>
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-black/20 p-4 dark:border-white/20">
        <LockIcon />
        <p className="font-medium">
          Nobody sees this until you both choose to connect.
        </p>
      </div>
      {/* Only the age goes to the browser, never the birth date or photo key. */}
      <ProfileForm
        userId={viewer.userId}
        age={ageOn(viewer.birthDate, todayPacific())}
        saved={{
          firstName: viewer.firstName ?? "",
          city: viewer.city ?? "",
          bio: viewer.bio ?? "",
          pronouns: viewer.pronouns ?? "",
          interests: INTERESTS.filter((i) => viewer.interests.includes(i)),
        }}
        savedPhoto={viewer.photoBlobKey !== null}
      />
    </main>
  );
}

function LockIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-6 shrink-0"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
