import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, id, ts } from "./_common";
import { profiles } from "./people";

const userRef = () =>
  uuid()
    .notNull()
    .references(() => profiles.userId, { onDelete: "cascade" });

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: id(),
  userId: userRef(),
  endpoint: text().notNull().unique(),
  p256dh: text().notNull(),
  auth: text().notNull(),
  userAgent: text(),
  createdAt: createdAt(),
  lastSuccessAt: ts(),
  failedCount: smallint().notNull().default(0),
});

export const notificationPrefs = pgTable("notification_prefs", {
  userId: uuid()
    .primaryKey()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  pushEnabled: boolean().notNull().default(true),
  emailMode: text().notNull().default("immediate"), // immediate | digest | off
  emailStatus: text().notNull().default("ok"), // ok | bounced | complained
  digestHour: smallint().notNull().default(18),
});

/** Transactional outbox: written in the same tx as the state change; sent by a queue consumer. */
export const notificationOutbox = pgTable(
  "notification_outbox",
  {
    id: id(),
    userId: userRef(),
    kind: text().notNull(),
    channel: text().notNull(), // push | email
    payload: jsonb().notNull(),
    dedupeKey: text().notNull().unique(),
    scheduledFor: ts().notNull(),
    sentAt: ts(),
    openedAt: ts(),
    error: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index("outbox_due_idx").on(t.scheduledFor).where(sql`${t.sentAt} IS NULL`),
  ],
);
