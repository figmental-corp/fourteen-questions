import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { isReviewReason, type ReviewReason } from "~/lib/review";
import { ActionFailure } from "~/server/actions/action";
import type { Db } from "~/server/db";
import { moderationChecks, profiles, questions } from "~/server/db/schema";
import { recordEvent } from "./analytics";

const PAGE_SIZE = 20;

/**
 * Current questions no reviewer has looked at, from members who finished
 * onboarding. They are in use meanwhile: only "needs_edit" takes one out (D-45).
 */
const waiting = and(
  eq(questions.isCurrent, true),
  eq(questions.modStatus, "pending"),
  eq(profiles.status, "active"),
  isNotNull(profiles.onboardedAt),
);

/** The oldest questions to review. Says nothing about who wrote them. */
export async function reviewQueue(db: Db): Promise<{
  items: { id: string; position: number; text: string }[];
  total: number;
}> {
  const items = await db
    .select({
      id: questions.id,
      position: questions.position,
      text: questions.text,
    })
    .from(questions)
    .innerJoin(profiles, eq(profiles.userId, questions.userId))
    .where(waiting)
    .orderBy(asc(questions.createdAt), asc(questions.id))
    .limit(PAGE_SIZE);
  const [all] = await db
    .select({ n: count() })
    .from(questions)
    .innerJoin(profiles, eq(profiles.userId, questions.userId))
    .where(waiting);
  return { items, total: all?.n ?? 0 };
}

export type ReviewDecision =
  | { decision: "approve" }
  | { decision: "needs_edit"; reason: ReviewReason }
  /** Puts a decided question back in the queue. */
  | { decision: "undo" };

/**
 * Record a reviewer's decision. The caller must already be known to be an
 * admin. Fails with "conflict" if the question was edited or decided meanwhile,
 * so a decision never lands on text the reviewer didn't see.
 */
export async function reviewQuestion(
  db: Db,
  reviewerId: string,
  questionId: string,
  input: ReviewDecision,
): Promise<void> {
  const undo = input.decision === "undo";
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(questions)
      .set({
        modStatus: undo
          ? "pending"
          : input.decision === "approve"
            ? "approved"
            : "needs_edit",
      })
      .where(
        and(
          eq(questions.id, questionId),
          eq(questions.isCurrent, true),
          undo
            ? inArray(questions.modStatus, ["approved", "needs_edit"])
            : eq(questions.modStatus, "pending"),
        ),
      )
      .returning({ userId: questions.userId });
    if (!updated) throw new ActionFailure("conflict");

    const reason = input.decision === "needs_edit" ? input.reason : undefined;
    await tx.insert(moderationChecks).values({
      subjectType: "question",
      subjectId: questionId,
      authorId: updated.userId,
      layer: "human",
      decision: undo
        ? "undo"
        : input.decision === "approve"
          ? "allow"
          : "soft_block",
      categories: reason ? { reason } : null,
    });
    await recordEvent(tx, {
      name: "question_reviewed",
      userId: reviewerId,
      props: { questionId, decision: input.decision, reason },
    });
  });
}

/** Someone's own seven questions, and why any of them needs a change. */
export async function myQuestions(
  db: Db,
  userId: string,
): Promise<{ position: number; text: string; reason: ReviewReason | null }[]> {
  const mine = await db
    .select({
      id: questions.id,
      position: questions.position,
      text: questions.text,
      modStatus: questions.modStatus,
    })
    .from(questions)
    .where(and(eq(questions.userId, userId), eq(questions.isCurrent, true)))
    .orderBy(asc(questions.position));

  const flagged = mine.filter((q) => q.modStatus === "needs_edit");
  const checks =
    flagged.length === 0
      ? []
      : await db
          .select({
            subjectId: moderationChecks.subjectId,
            categories: moderationChecks.categories,
          })
          .from(moderationChecks)
          .where(
            and(
              eq(moderationChecks.subjectType, "question"),
              eq(moderationChecks.decision, "soft_block"),
              inArray(
                moderationChecks.subjectId,
                flagged.map((q) => q.id),
              ),
            ),
          )
          .orderBy(desc(moderationChecks.createdAt), desc(moderationChecks.id));

  const reasonFor = (id: string): ReviewReason => {
    const latest = checks.find((c) => c.subjectId === id)?.categories;
    const reason = (latest as { reason?: unknown } | null | undefined)?.reason;
    return isReviewReason(reason) ? reason : "other";
  };
  return mine.map(({ id, position, text, modStatus }) => ({
    position,
    text,
    reason: modStatus === "needs_edit" ? reasonFor(id) : null,
  }));
}
