"use client";

import { useState } from "react";
import {
  errorClass,
  secondaryButtonClass,
} from "~/app/onboarding/_lib/messages";

/** Nobody checks photos beforehand, so they open only when asked to (D-51). */
export function PhotoReveal({ src, alt }: { src: string; alt: string }) {
  const [state, setState] = useState<"closed" | "open" | "failed">("closed");
  if (state === "open") {
    return (
      // biome-ignore lint/performance/noImgElement: private, per-viewer image that must not be optimised or cached
      <img
        src={src}
        alt={alt}
        width={800}
        height={1000}
        onError={() => setState("failed")}
        className="h-auto max-h-[70vh] w-full rounded-2xl bg-black/5 object-contain dark:bg-white/10"
      />
    );
  }
  return (
    <div>
      <button
        type="button"
        className={secondaryButtonClass}
        onClick={() => setState("open")}
      >
        {state === "failed" ? "Try the photo again" : "See photo"}
      </button>
      {state === "failed" && (
        <p role="alert" className={`mt-2 ${errorClass}`}>
          The photo didn&apos;t load.
        </p>
      )}
    </div>
  );
}
