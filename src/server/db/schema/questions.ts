import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgTable,
  real,
  smallint,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, id, ts } from "./_common";
import { modStatus, questionSource } from "./enums";
import { profiles } from "./people";

export const questionLibrary = pgTable("question_library", {
  id: id(),
  text: varchar({ length: 200 }).notNull(),
  category: text().notNull(),
  depth: smallint().notNull(),
  active: boolean().notNull().default(true),
  answerRate: real(),
  createdAt: createdAt(),
});

/**
 * A user's 7 questions (D-21). Versioned: an edit inserts a new row and marks the
 * old one superseded. Open quests are unaffected because they hold a snapshot.
 */
export const questions = pgTable(
  "questions",
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    position: smallint().notNull(),
    text: varchar({ length: 200 }).notNull(),
    source: questionSource().notNull().default("custom"),
    libraryId: uuid().references(() => questionLibrary.id),
    modStatus: modStatus().notNull().default("pending"),
    qualityScore: real(),
    isCurrent: boolean().notNull().default(true),
    createdAt: createdAt(),
    supersededAt: ts(),
  },
  (t) => [
    check("position_range", sql`${t.position} BETWEEN 1 AND 7`),
    uniqueIndex("questions_current_position_uq")
      .on(t.userId, t.position)
      .where(sql`${t.isCurrent}`),
    index("questions_user_current_idx").on(t.userId).where(sql`${t.isCurrent}`),
  ],
);
