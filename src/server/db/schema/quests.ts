import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, id, ts, updatedAt } from "./_common";
import { endReason, messageKind, modStatus, questState } from "./enums";
import { profiles } from "./people";
import { questions } from "./questions";

const userRef = () =>
  uuid()
    .notNull()
    .references(() => profiles.userId);

/**
 * A quest = one two-person journey through 14 questions (D-30 naming).
 * Host owns the intro question (Q1) that was answered; Guest answered it.
 * No turn deadlines (D-11): `waitingOn` + nudge fields drive "Your move" and reminders.
 */
export const quests = pgTable(
  "quests",
  {
    id: id(),
    hostId: userRef(),
    guestId: userRef(),
    userLo: userRef(),
    userHi: userRef(),
    hostAlias: varchar({ length: 40 }).notNull(),
    guestAlias: varchar({ length: 40 }).notNull(),
    state: questState().notNull().default("open"),
    answeredCount: smallint().notNull().default(0),
    waitingOn: uuid().references(() => profiles.userId),
    waitingSince: ts(),
    nextNudgeAt: ts(),
    choiceDeadlineAt: ts(),
    startedAt: createdAt(),
    lastActivityAt: ts(),
    completedAt: ts(),
    endedAt: ts(),
    endedBy: uuid().references(() => profiles.userId),
    endReason: endReason(),
    /** D-27: hidden from BOTH people from this time. In the future only for closed_no_match (D-26). */
    removedFromViewAt: ts(),
    /** Sealed safety copy is hard-deleted after this (90d; extended while a report is open). */
    safetyPurgeAt: ts(),
    version: integer().notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("quests_distinct_users", sql`${t.hostId} <> ${t.guestId}`),
    check("quests_pair_ordered", sql`${t.userLo} < ${t.userHi}`),
    check("quests_answered_range", sql`${t.answeredCount} BETWEEN 0 AND 14`),
    uniqueIndex("quests_pair_uq").on(t.userLo, t.userHi),
    index("quests_waiting_on_idx")
      .on(t.waitingOn)
      .where(sql`${t.state} = 'open'`),
    index("quests_next_nudge_idx")
      .on(t.nextNudgeAt)
      .where(sql`${t.nextNudgeAt} IS NOT NULL`),
    index("quests_host_state_idx").on(t.hostId, t.state),
    index("quests_guest_state_idx").on(t.guestId, t.state),
  ],
);

/** D-21: both users' full 7-question sets, snapshotted (locked) when the quest starts. */
export const questQuestionSets = pgTable(
  "quest_question_sets",
  {
    questId: uuid()
      .notNull()
      .references(() => quests.id, { onDelete: "cascade" }),
    userId: userRef(),
    position: smallint().notNull(),
    text: varchar({ length: 200 }).notNull(),
    sourceQuestionId: uuid().references(() => questions.id),
  },
  (t) => [
    primaryKey({ columns: [t.questId, t.userId, t.position] }),
    check("qqs_position_range", sql`${t.position} BETWEEN 1 AND 7`),
  ],
);

/** An ion = one question inside a quest, plus its free-form thread. Ordinal: H1=1, G1=2, H2=3 … */
export const ions = pgTable(
  "ions",
  {
    id: id(),
    questId: uuid()
      .notNull()
      .references(() => quests.id, { onDelete: "cascade" }),
    ordinal: smallint().notNull(),
    askedBy: userRef(),
    questionText: varchar({ length: 200 }).notNull(),
    askedAt: createdAt(),
    answeredAt: ts(),
  },
  (t) => [
    check("ions_ordinal_range", sql`${t.ordinal} BETWEEN 1 AND 14`),
    uniqueIndex("ions_quest_ordinal_uq").on(t.questId, t.ordinal),
  ],
);

/** Answers and free-form replies inside an ion. Exactly one answer per ion. */
export const messages = pgTable(
  "messages",
  {
    id: id(),
    ionId: uuid()
      .notNull()
      .references(() => ions.id, { onDelete: "cascade" }),
    questId: uuid()
      .notNull()
      .references(() => quests.id, { onDelete: "cascade" }),
    senderId: userRef(),
    kind: messageKind().notNull(),
    body: text().notNull(),
    modStatus: modStatus().notNull().default("pending"),
    createdAt: createdAt(),
    deliveredAt: ts(),
    readAt: ts(),
  },
  (t) => [
    check("messages_body_len", sql`char_length(${t.body}) BETWEEN 1 AND 2000`),
    uniqueIndex("messages_one_answer_per_ion_uq")
      .on(t.ionId)
      .where(sql`${t.kind} = 'answer'`),
    index("messages_ion_created_idx").on(t.ionId, t.createdAt),
    index("messages_quest_created_idx").on(t.questId, t.createdAt),
  ],
);

/** Autosaved composer drafts (also preserves deck answers when an author fills up). */
export const drafts = pgTable(
  "drafts",
  {
    userId: uuid()
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    scopeKey: text().notNull(),
    payload: jsonb().notNull(),
    updatedAt: updatedAt(),
    expiresAt: ts(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.scopeKey] })],
);
