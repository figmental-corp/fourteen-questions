import { redirect } from "next/navigation";
import { SUPPORT_EMAIL } from "~/lib/site";
import { requireViewer } from "../_lib/guard";

export const metadata = { title: "Fourteen Questions" };

export default async function ClosedPage() {
  // requireViewer handles signed-out visitors and missing profiles, so this
  // page can't loop with the step pages.
  const viewer = await requireViewer();
  if (viewer.status === "active") redirect("/onboarding");

  const email = (
    <a
      className="underline underline-offset-4"
      href={`mailto:${SUPPORT_EMAIL}`}
    >
      {SUPPORT_EMAIL}
    </a>
  );
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center p-4">
      <h1 className="text-2xl font-bold">
        {viewer.status === "ineligible"
          ? "We can't open an account"
          : "This account isn't available"}
      </h1>
      <p className="mt-2 text-black/60 dark:text-white/60">
        {viewer.status === "ineligible" ? (
          <>
            Fourteen Questions is for people 18 and older, so we can&apos;t open
            an account for you right now. If you entered the wrong date, email
            us at {email}.
          </>
        ) : (
          <>This account isn&apos;t available. Questions? Email {email}.</>
        )}
      </p>
    </main>
  );
}
