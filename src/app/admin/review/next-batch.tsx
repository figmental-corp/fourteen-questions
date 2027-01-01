"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { secondaryButtonClass } from "~/app/onboarding/_lib/messages";

/** Reloads the queue, which drops decided questions and brings in more. */
export function NextBatch({ label }: { label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={`${secondaryButtonClass} mt-6`}
      onClick={() => start(() => router.refresh())}
    >
      {pending ? "Loading…" : label}
    </button>
  );
}
