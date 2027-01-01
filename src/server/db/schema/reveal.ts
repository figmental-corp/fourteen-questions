import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, id, ts } from "./_common";
import { connectionType } from "./enums";
import { profiles } from "./people";
import { quests } from "./quests";

/**
 * PRIVATE (D-12): read only by the overlap computation in services/reveal.ts.
 * Never returned to clients, logged, or mirrored to analytics. Both rows are
 * deleted as soon as the result is known, or the quest ends (D-50).
 */
export const connectionChoices = pgTable(
  "connection_choices",
  {
    questId: uuid()
      .notNull()
      .references(() => quests.id, { onDelete: "cascade" }),
    userId: uuid()
      .notNull()
      .references(() => profiles.userId),
    choices: connectionType().array().notNull(),
    offered: connectionType().array().notNull(),
    sealedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.questId, t.userId] })],
);

/** Exists only after a mutual overlap. The relationship itself moves off-platform (D-28). */
export const connections = pgTable(
  "connections",
  {
    id: id(),
    questId: uuid()
      .notNull()
      .unique()
      .references(() => quests.id),
    userLo: uuid()
      .notNull()
      .references(() => profiles.userId),
    userHi: uuid()
      .notNull()
      .references(() => profiles.userId),
    types: connectionType().array().notNull(),
    status: text().notNull().default("active"), // active | removed
    /** How each person wants to be reached, in their own words. PRIVATE to the pair. */
    contactLo: varchar({ length: 200 }),
    contactHi: varchar({ length: 200 }),
    createdAt: createdAt(),
    removedAt: ts(),
    removedBy: uuid().references(() => profiles.userId),
  },
  (t) => [
    check("connections_pair_ordered", sql`${t.userLo} < ${t.userHi}`),
    check("connections_types_nonempty", sql`cardinality(${t.types}) > 0`),
    index("connections_lo_idx").on(t.userLo),
    index("connections_hi_idx").on(t.userHi),
  ],
);

/** Venues: partners (D-29) and cached non-partner places. */
export const venues = pgTable(
  "venues",
  {
    id: id(),
    name: varchar({ length: 120 }).notNull(),
    placeId: text().unique(),
    lat: real().notNull(),
    lng: real().notNull(),
    categories: text().array().notNull().default(sql`'{}'::text[]`),
    isPartner: boolean().notNull().default(false),
    partnerStatus: text(),
    boostWeight: real().notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [index("venues_partner_idx").on(t.isPartner)],
);

export const coupons = pgTable("coupons", {
  id: id(),
  venueId: uuid()
    .notNull()
    .references(() => venues.id, { onDelete: "cascade" }),
  title: varchar({ length: 120 }).notNull(),
  terms: text(),
  code: varchar({ length: 40 }),
  startsAt: ts(),
  endsAt: ts(),
  maxRedemptions: integer(),
  active: boolean().notNull().default(true),
});

/** The revenue event: a suggested first meetup and whether it happened. */
export const meetups = pgTable("meetups", {
  id: id(),
  connectionId: uuid()
    .notNull()
    .references(() => connections.id, { onDelete: "cascade" }),
  venueId: uuid().references(() => venues.id),
  suggestedAt: createdAt(),
  acceptedByLo: boolean().notNull().default(false),
  acceptedByHi: boolean().notNull().default(false),
  metReportedLo: boolean(),
  metReportedHi: boolean(),
  couponId: uuid().references(() => coupons.id),
  redeemedAt: ts(),
});

export const venueImpressions = pgTable(
  "venue_impressions",
  {
    id: id(),
    venueId: uuid()
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    connectionId: uuid()
      .notNull()
      .references(() => connections.id, { onDelete: "cascade" }),
    position: smallint().notNull(),
    isPartner: boolean().notNull(),
    shownAt: createdAt(),
    clickedAt: ts(),
  },
  (t) => [index("venue_impressions_venue_idx").on(t.venueId, t.shownAt)],
);
