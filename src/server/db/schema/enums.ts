import { pgEnum } from "drizzle-orm/pg-core";

export const accountStatus = pgEnum("account_status", [
  "active",
  "suspended",
  "banned",
  "deleted",
  "ineligible",
]);

/** romantic exists in the schema but is flag-gated until after the beta (D-02). */
export const connectionType = pgEnum("connection_type", [
  "penpal",
  "platonic",
  "romantic",
  "activity_partner", // D-37
]);

export const questState = pgEnum("quest_state", [
  "open",
  "choosing",
  "matched",
  "closed_no_match",
  "declined",
  "ended",
  "removed",
]);

export const endReason = pgEnum("end_reason", [
  "end_kindly",
  "disconnect",
  "block",
  "report",
  "moderation",
  "account_deleted",
]);

export const modStatus = pgEnum("mod_status", [
  "pending",
  "approved",
  "needs_edit",
  "held",
  "rejected",
]);

export const questionSource = pgEnum("question_source", [
  "custom",
  "library",
  "ai_assisted",
]);

export const messageKind = pgEnum("message_kind", ["answer", "reply"]);

export const markKind = pgEnum("mark_kind", ["save", "hide"]);

export const deckAction = pgEnum("deck_action", [
  "shown",
  "answered",
  "saved",
  "hidden",
  "skipped",
  "reported",
]);

export const reportStatus = pgEnum("report_status", [
  "open",
  "reviewing",
  "actioned",
  "dismissed",
]);
