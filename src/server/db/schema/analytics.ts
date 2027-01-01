import {
  index,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, id } from "./_common";
import { profiles } from "./people";

/**
 * Append-only domain event log: the analytics source of truth (D-20).
 * Written in the same transaction as the state change it describes.
 * Mirrored to PostHog WITHOUT private props (choices, DOB, content, location).
 */
export const domainEvents = pgTable(
  "domain_events",
  {
    id: id(),
    userId: uuid().references(() => profiles.userId, { onDelete: "set null" }),
    name: text().notNull(),
    props: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    questId: uuid(),
    occurredAt: createdAt(),
  },
  (t) => [
    index("domain_events_name_idx").on(t.name, t.occurredAt),
    index("domain_events_user_idx").on(t.userId, t.occurredAt),
  ],
);

export const surveys = pgTable(
  "surveys",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    surveyKey: text().notNull(),
    questId: uuid(),
    answers: jsonb().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("surveys_once_uq").on(t.userId, t.surveyKey, t.questId)],
);
