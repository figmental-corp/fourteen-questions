import "server-only";
import type { Db, Tx } from "~/server/db";
import { domainEvents } from "~/server/db/schema";

/** Props that must never leave Postgres (D-12, D-20). The PostHog mirror strips these. */
export const PRIVATE_PROPS = new Set([
  "choices",
  "offered",
  "birthDate",
  "zip",
  "lat",
  "lng",
  "body",
  "text",
  "contactMethods",
  "contact",
]);

export type DomainEvent = {
  name: string;
  userId?: string | null;
  questId?: string | null;
  props?: Record<string, unknown>;
};

/** Append a domain event. Pass the transaction so the event commits with the state change. */
export async function recordEvent(tx: Db | Tx, event: DomainEvent) {
  await tx.insert(domainEvents).values({
    name: event.name,
    userId: event.userId ?? null,
    questId: event.questId ?? null,
    props: event.props ?? {},
  });
}

/** Shape of an event as mirrored to third-party analytics: private props removed. */
export function toPublicProps(
  props: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(props).filter(([k]) => !PRIVATE_PROPS.has(k)),
  );
}
