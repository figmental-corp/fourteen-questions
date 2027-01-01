import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import {
  BLOCK_MESSAGES,
  blockReason,
  duplicateKey,
  normalizeQuestion,
  QUESTION_COUNT,
  RAW_TEXT_MAX,
  RAW_TEXT_MESSAGE,
} from "~/lib/question-rules";
import { ActionFailure } from "~/server/actions/action";
import type { Db } from "~/server/db";
import { profiles, questionLibrary, questions } from "~/server/db/schema";
import { recordEvent } from "./analytics";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function currentQuestions(
  db: Db,
  userId: string,
): Promise<{ position: number; text: string; libraryId: string | null }[]> {
  return db
    .select({
      position: questions.position,
      text: questions.text,
      libraryId: questions.libraryId,
    })
    .from(questions)
    .where(and(eq(questions.userId, userId), eq(questions.isCurrent, true)))
    .orderBy(asc(questions.position));
}

export async function libraryQuestions(
  db: Db,
): Promise<{ id: string; category: string; depth: number; text: string }[]> {
  return db
    .select({
      id: questionLibrary.id,
      category: questionLibrary.category,
      depth: questionLibrary.depth,
      text: questionLibrary.text,
    })
    .from(questionLibrary)
    .where(eq(questionLibrary.active, true))
    .orderBy(
      asc(questionLibrary.category),
      asc(questionLibrary.depth),
      // Ties would otherwise come back in any order and reshuffle the list.
      asc(questionLibrary.id),
    );
}

/**
 * Save one of the seven questions. Text is normalised and re-checked here, whatever
 * the browser did. The profile row is locked first so simultaneous saves take turns;
 * the old row is superseded before the new one is inserted (partial unique index).
 * Question text is never put in an error or event.
 */
export async function saveQuestion(
  db: Db,
  userId: string,
  input: { position: number; text: string; libraryId?: string | null },
): Promise<void> {
  const { position } = input;
  if (
    !Number.isInteger(position) ||
    position < 1 ||
    position > QUESTION_COUNT
  ) {
    throw new ActionFailure("invalid_input", "Pick a question from 1 to 7.");
  }
  if (input.text.length > RAW_TEXT_MAX) {
    throw new ActionFailure("invalid_input", RAW_TEXT_MESSAGE);
  }
  const reason = blockReason(input.text);
  if (reason) throw new ActionFailure("invalid_input", BLOCK_MESSAGES[reason]);
  const text = normalizeQuestion(input.text);

  await db.transaction(async (tx) => {
    const [profile] = await tx
      .select({
        status: profiles.status,
        zip: profiles.zip,
        onboardedAt: profiles.onboardedAt,
      })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1)
      .for("update");
    if (!profile || profile.status !== "active" || !profile.zip) {
      throw new ActionFailure("conflict");
    }

    const current = await tx
      .select({
        id: questions.id,
        position: questions.position,
        text: questions.text,
      })
      .from(questions)
      .where(and(eq(questions.userId, userId), eq(questions.isCurrent, true)));

    for (let lower = 1; lower < position; lower++) {
      if (!current.some((q) => q.position === lower)) {
        throw new ActionFailure("conflict");
      }
    }

    const existing = current.find((q) => q.position === position);
    if (existing && existing.text === text) return;

    const key = duplicateKey(text);
    if (
      current.some(
        (q) => q.position !== position && duplicateKey(q.text) === key,
      )
    ) {
      throw new ActionFailure(
        "invalid_input",
        "You've already used this question. Try a different one.",
      );
    }

    let libraryId: string | null = null;
    let source: "library" | "custom" = "custom";
    if (input.libraryId && UUID.test(input.libraryId)) {
      const [row] = await tx
        .select({ id: questionLibrary.id, text: questionLibrary.text })
        .from(questionLibrary)
        .where(
          and(
            eq(questionLibrary.id, input.libraryId),
            eq(questionLibrary.active, true),
          ),
        )
        .limit(1);
      if (row) {
        libraryId = row.id;
        if (normalizeQuestion(row.text) === text) source = "library";
      }
    }

    if (existing) {
      await tx
        .update(questions)
        .set({ isCurrent: false, supersededAt: sql`now()` })
        .where(eq(questions.id, existing.id));
    }
    await tx.insert(questions).values({
      userId,
      position,
      text,
      source,
      libraryId,
      // Pending questions are in use; it only means no reviewer has looked (D-45).
      modStatus: source === "library" ? "approved" : "pending",
    });

    await recordEvent(
      tx,
      profile.onboardedAt
        ? { name: "question_edited", userId, props: { position } }
        : {
            name: "onboarding_step_completed",
            userId,
            props: { step: "question", position },
          },
    );
  });
}
