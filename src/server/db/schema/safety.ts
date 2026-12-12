import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, id, ts } from "./_common";
import { reportStatus } from "./enums";
import { profiles } from "./people";
import { quests } from "./quests";

export const moderationChecks = pgTable(
  "moderation_checks",
  {
    id: id(),
    subjectType: text().notNull(), // question | message | profile_field | photo
    subjectId: uuid().notNull(),
    authorId: uuid().references(() => profiles.userId),
    layer: text().notNull(), // l1 | l2 | human
    model: text(),
    promptVersion: text(),
    categories: jsonb(),
    severity: smallint(),
    decision: text().notNull(), // allow | soft_block | hold | block | crisis
    latencyMs: integer(),
    createdAt: createdAt(),
  },
  (t) => [
    index("mod_checks_subject_idx").on(t.subjectType, t.subjectId),
    index("mod_checks_author_idx").on(t.authorId, t.createdAt),
    index("mod_checks_queue_idx")
      .on(t.decision, t.createdAt)
      .where(sql`${t.decision} IN ('hold','block','crisis')`),
  ],
);

export const reports = pgTable(
  "reports",
  {
    id: id(),
    reporterId: uuid()
      .notNull()
      .references(() => profiles.userId),
    reportedId: uuid()
      .notNull()
      .references(() => profiles.userId),
    questId: uuid().references(() => quests.id),
    reason: text().notNull(),
    details: varchar({ length: 1000 }),
    evidence: jsonb().notNull(),
    status: reportStatus().notNull().default("open"),
    priority: smallint().notNull().default(2),
    reviewedBy: uuid().references(() => profiles.userId),
    resolution: text(),
    createdAt: createdAt(),
    resolvedAt: ts(),
  },
  (t) => [
    index("reports_queue_idx").on(t.status, t.priority, t.createdAt),
    index("reports_reported_idx").on(t.reportedId),
  ],
);

export const enforcementActions = pgTable(
  "enforcement_actions",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => profiles.userId),
    action: text().notNull(), // warn | suspend | ban | restrict_deck | remove_content
    reason: text().notNull(),
    reportId: uuid().references(() => reports.id),
    expiresAt: ts(),
    createdBy: uuid().references(() => profiles.userId),
    createdAt: createdAt(),
  },
  (t) => [index("enforcement_user_idx").on(t.userId, t.createdAt)],
);

export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    key: text().notNull(),
    windowStart: timestamp({ withTimezone: true }).notNull(),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);
