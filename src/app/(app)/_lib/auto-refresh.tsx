"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY_MS = 30_000;

/** Brings in what the other person wrote, but only while the page is on screen. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== "visible") return;
      // A refresh can replace the page, for example when a quest has ended.
      if (document.querySelector("[data-hold-refresh]")) return;
      router.refresh();
    };
    const timer = setInterval(check, EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);
  return null;
}
