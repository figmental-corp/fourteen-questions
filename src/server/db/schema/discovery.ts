import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, ts } from "./_common";
import { deckAction, markKind } from "./enums";
import { profiles } from "./people";
import { questions } from "./questions";

const userRef = () =>
  uuid()
    .notNull()
    .references(() => profiles.userId, { onDelete: "cascade" });

/** One row per author: eligibility + counters, maintained by services (deck.ts). */
export const discoveryPool = pgTable(
  "discovery_pool",
  {
    authorId: uuid()
      .primaryKey()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    q1Id: uuid().references(() => questions.id),
    eligible: boolean().notNull().default(false),
    openSlots: smallint().notNull().default(5),
    pendingFirstReplies: smallint().notNull().default(0),
    impressions7d: integer().notNull().default(0),
    responsiveness: real().notNull().default(1),
    lat: real(),
    lng: real(),
    radiusMiles: smallint().notNull().default(10),
    lastActiveAt: ts(),
  },
  (t) => [
    index("discovery_pool_eligible_idx")
      .on(t.eligible)
      .where(sql`${t.eligible}`),
  ],
);

/** Materialized daily deck + every viewer interaction with it. */
export const deckCards = pgTable(
  "deck_cards",
  {
    viewerId: userRef(),
    authorId: userRef(),
    questionId: uuid()
      .notNull()
      .references(() => questions.id),
    deckDate: date({ mode: "string" }).notNull(),
    position: smallint().notNull(),
    lastAction: deckAction().notNull().default("shown"),
    shownAt: ts(),
    actedAt: ts(),
  },
  (t) => [
    primaryKey({ columns: [t.viewerId, t.deckDate, t.position] }),
    uniqueIndex("deck_cards_viewer_day_author_uq").on(
      t.viewerId,
      t.deckDate,
      t.authorId,
    ),
    index("deck_cards_author_shown_idx").on(t.authorId, t.shownAt),
  ],
);

/** Persistent save / hide marks (hide is author-level and permanent). */
export const viewerMarks = pgTable(
  "viewer_marks",
  {
    viewerId: userRef(),
    authorId: userRef(),
    kind: markKind().notNull(),
    questionId: uuid().references(() => questions.id),
    createdAt: createdAt(),
    expiresAt: ts(),
  },
  (t) => [
    primaryKey({ columns: [t.viewerId, t.authorId, t.kind] }),
    index("viewer_marks_viewer_kind_idx").on(t.viewerId, t.kind, t.createdAt),
  ],
);

/** Any two users who ever had a quest: never re-matched. Stored as an ordered pair. */
export const pairHistory = pgTable(
  "pair_history",
  {
    userLo: userRef(),
    userHi: userRef(),
    firstQuestId: uuid(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userLo, t.userHi] }),
    check("pair_history_ordered", sql`${t.userLo} < ${t.userHi}`),
  ],
);

export const blocks = pgTable(
  "blocks",
  {
    blockerId: userRef(),
    blockedId: userRef(),
    source: text().notNull().default("block"), // 'block' | 'report'
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.blockerId, t.blockedId] }),
    index("blocks_blocked_idx").on(t.blockedId),
  ],
);
