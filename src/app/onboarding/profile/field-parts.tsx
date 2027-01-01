import type { ReactNode } from "react";
import { errorClass, mutedClass } from "../_lib/messages";
import { errorId, type Field, fieldId, type Problems } from "./logic";

export type Errors = {
  problems: Problems;
  /** The only one announced. The rest are read out on reaching their field. */
  announced: Field | "form" | null;
  attempt: number;
};

/** Ids for aria-describedby, leaving out the ones that aren't on the page. */
export function describe(...ids: (string | undefined)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}

export function Optional() {
  return <span className={`font-normal ${mutedClass}`}>(optional)</span>;
}

export function Label({
  field,
  optional = false,
  children,
}: {
  field: Field;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <label htmlFor={fieldId(field)} className="block text-sm font-medium">
      {children} {optional && <Optional />}
    </label>
  );
}

export function FieldError({
  field,
  errors,
}: {
  field: Field | "form";
  errors: Errors;
}) {
  const message = errors.problems[field];
  if (!message) return null;
  const announced = errors.announced === field;
  return (
    <p
      // A new key each time, so pressing Save again repeats the announcement.
      key={announced ? errors.attempt : "quiet"}
      id={errorId(field)}
      role={announced ? "alert" : undefined}
      className={`mt-2 ${errorClass}`}
    >
      {message}
    </p>
  );
}
