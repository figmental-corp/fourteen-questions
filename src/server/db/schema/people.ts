import { sql } from "drizzle-orm";
import {
  char,
  check,
  date,
  index,
  jsonb,
  pgTable,
  real,
  smallint,
  text,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, id, ts, updatedAt } from "./_common";
import { accountStatus, connectionType } from "./enums";

/** US ZCTA centroids (static seed from Census data). Used to suggest meeting places; there is no distance limit for now (D-39). */
export const zcta = pgTable("zcta", {
  zip: char({ length: 5 }).primaryKey(),
  lat: real().notNull(),
  lng: real().notNull(),
  city: text(),
  state: char({ length: 2 }),
});

export type ContactMethod = { kind: string; value: string };

/**
 * One row per person. Created by the Clerk `user.created` webhook; completed in onboarding.
 * Reveal fields (first name, city, photo …) are shown ONLY to matched connections (D-25).
 */
export const profiles = pgTable(
  "profiles",
  {
    userId: id(),
    clerkUserId: text().notNull().unique(),
    status: accountStatus().notNull().default("active"),
    birthDate: date({ mode: "string" }),
    phoneVerifiedAt: ts(),

    // Location (D-24). Never exposed before reveal; only city after.
    zip: char({ length: 5 }).references(() => zcta.zip),
    radiusMiles: smallint().notNull().default(10),
    lat: real(),
    lng: real(),

    openTo: connectionType()
      .array()
      .notNull()
      .default(sql`'{penpal,platonic}'::connection_type[]`),
    interests: text().array().notNull().default(sql`'{}'::text[]`),

    // Reveal profile (D-25): required at onboarding, shown only to matches.
    firstName: varchar({ length: 40 }),
    city: varchar({ length: 80 }),
    photoBlobKey: text(),
    bio: varchar({ length: 300 }),
    pronouns: varchar({ length: 30 }),
    contactMethods: jsonb().$type<ContactMethod[]>().notNull().default([]),

    responsiveness: real().notNull().default(1),
    strikes: smallint().notNull().default(0),
    trustLevel: smallint().notNull().default(0),

    lastActiveAt: ts(),
    onboardedAt: ts(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: ts(),
  },
  (t) => [
    check("radius_range", sql`${t.radiusMiles} BETWEEN 2 AND 50`),
    index("profiles_status_active_idx").on(t.status, t.lastActiveAt),
  ],
);
