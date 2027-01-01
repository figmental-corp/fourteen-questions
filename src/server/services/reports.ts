import "server-only";
import { and, asc, eq, or, sql } from "drizzle-orm";
import { cleanMultiline } from "~/lib/profile";
import type { ReportReason } from "~/lib/quest";
import { ActionFailure } from "~/server/actions/action";
import type { Db, Tx } from "~/server/db";
import {
  blocks,
  connections,
  enforcementActions,
  ions,
  messages,
  profiles,
  questions,
  quests,
  reports,
} from "~/server/db/schema";
import { recordEvent } from "./analytics";
import { findCard, hideAuthor, markCard } from "./deck";
import { endAllQuests, endQuest } from "./quests";

/** What a reviewer sees: a copy made when the report was sent. */
export type Evidence = {
  question?: string;
  /** Set if they were connected, so the reporter had seen their profile. */
  connected?: { bio: string | null };
  ions?: {
    ordinal: number;
    question: string;
    messages: { from: "reporter" | "reported"; body: string }[];
  }[];
};

type Report = { reason: ReportReason; details?: string | null };

/** The most urgent reports are read first. */
const PRIORITY: Record<ReportReason, number> = {
  underage: 0,
  harassment: 1,
  sexual: 1,
  scam: 1,
  other: 2,
};

/**
 * Report the person behind a conversation. It ends, and they never meet again.
 * One that has already ended can be reported too, while the sealed copy lasts.
 */
export async function reportQuest(
  db: Db,
  reporterId: string,
  questId: string,
  report: Report,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [quest] = await tx
      .select()
      .from(quests)
      .where(
        and(
          eq(quests.id, questId),
          or(eq(quests.hostId, reporterId), eq(quests.guestId, reporterId)),
        ),
      )
      .for("update");
    if (!quest) throw new ActionFailure("not_found");
    const [seen] = await tx
      .select({ id: connections.id })
      .from(connections)
      .where(eq(connections.questId, questId));
    if (
      quest.removedFromViewAt === null ||
      (quest.state === "closed_no_match" &&
        quest.removedFromViewAt > new Date())
    ) {
      await endQuest(tx, reporterId, questId, "report");
    } else {
      const [already] = await tx
        .select({ id: reports.id })
        .from(reports)
        .where(
          and(eq(reports.questId, questId), eq(reports.reporterId, reporterId)),
        );
      // Sent twice, perhaps after a lost connection.
      if (already) return;
    }
    const otherId = quest.hostId === reporterId ? quest.guestId : quest.hostId;
    const said = await tx
      .select({
        ordinal: ions.ordinal,
        question: ions.questionText,
        senderId: messages.senderId,
        body: messages.body,
      })
      .from(ions)
      .leftJoin(messages, eq(messages.ionId, ions.id))
      .where(eq(ions.questId, questId))
      .orderBy(asc(ions.ordinal), asc(messages.createdAt), asc(messages.id));
    const [reported] = seen
      ? await tx
          .select({ bio: profiles.bio })
          .from(profiles)
          .where(eq(profiles.userId, otherId))
      : [];
    const evidence: Evidence = {
      ...(reported && { connected: reported }),
      ions: [...Map.groupBy(said, (m) => m.ordinal)].map(([ordinal, rows]) => ({
        ordinal,
        question: rows[0]?.question ?? "",
        messages: rows.flatMap((m) =>
          m.body === null
            ? []
            : [
                {
                  from:
                    m.senderId === reporterId
                      ? ("reporter" as const)
                      : ("reported" as const),
                  body: m.body,
                },
              ],
        ),
      })),
    };
    await fileReport(tx, { reporterId, otherId, questId, evidence, ...report });
  });
}

/** Report someone for their intro question. */
export async function reportCard(
  db: Db,
  reporterId: string,
  cardId: string,
  report: Report,
): Promise<void> {
  await db.transaction(async (tx) => {
    const card = await findCard(tx, reporterId, cardId);
    const [shown] = await tx
      .select({ text: questions.text })
      .from(questions)
      .where(eq(questions.id, card.questionId));
    await hideAuthor(tx, reporterId, card);
    await markCard(tx, card, "reported");
    await fileReport(tx, {
      reporterId,
      otherId: card.authorId,
      questId: null,
      evidence: { question: shown?.text },
      ...report,
    });
  });
}

async function fileReport(
  tx: Tx,
  r: Report & {
    reporterId: string;
    otherId: string;
    questId: string | null;
    evidence: Evidence;
  },
): Promise<void> {
  await tx
    .insert(blocks)
    .values({
      blockerId: r.reporterId,
      blockedId: r.otherId,
      source: "report",
    })
    .onConflictDoNothing();
  await tx.insert(reports).values({
    reporterId: r.reporterId,
    reportedId: r.otherId,
    questId: r.questId,
    reason: r.reason,
    details: cleanMultiline(r.details ?? "") || null,
    evidence: r.evidence,
    priority: PRIORITY[r.reason],
  });
  await recordEvent(tx, {
    name: "report_filed",
    userId: r.reporterId,
    questId: r.questId,
    props: { reason: r.reason },
  });
}

/** Reports nobody has dealt with, most urgent first. For reviewers only. */
export async function openReports(db: Db): Promise<
  {
    id: string;
    reason: string;
    details: string | null;
    evidence: Evidence;
    /** Reports ever made about the same person, including this one. */
    total: number;
  }[]
> {
  const rows = await db
    .select({
      id: reports.id,
      reason: reports.reason,
      details: reports.details,
      evidence: reports.evidence,
      total: sql<number>`(select count(*)::int from reports r
        where r.reported_id = reports.reported_id)`,
    })
    .from(reports)
    .where(eq(reports.status, "open"))
    .orderBy(asc(reports.priority), asc(reports.createdAt))
    .limit(20);
  return rows.map((r) => ({ ...r, evidence: r.evidence as Evidence }));
}

/**
 * The reported person's current photo, for a reviewer, while a report from
 * someone who was shown it is open.
 */
export async function reportedPhotoKey(
  db: Db,
  reportId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ key: profiles.photoBlobKey })
    .from(reports)
    .innerJoin(profiles, eq(profiles.userId, reports.reportedId))
    .where(
      and(
        eq(reports.id, reportId),
        eq(reports.status, "open"),
        sql`${reports.evidence} ? 'connected'`,
      ),
    );
  return row?.key ?? null;
}

/**
 * Close a report. Suspending stops the reported person using the app and ends
 * their conversations; it can be reversed by setting the account active again.
 */
export async function resolveReport(
  db: Db,
  reviewerId: string,
  reportId: string,
  decision: "dismiss" | "suspend",
): Promise<void> {
  await db.transaction(async (tx) => {
    const [report] = await tx
      .update(reports)
      .set({
        status: decision === "suspend" ? "actioned" : "dismissed",
        resolution: decision,
        reviewedBy: reviewerId,
        resolvedAt: sql`now()`,
      })
      .where(and(eq(reports.id, reportId), eq(reports.status, "open")))
      .returning({ reportedId: reports.reportedId, reason: reports.reason });
    if (!report) throw new ActionFailure("conflict");
    if (decision === "suspend") {
      // Only an active account: one that was deleted must stay deleted.
      await tx
        .update(profiles)
        .set({ status: "suspended" })
        .where(
          and(
            eq(profiles.userId, report.reportedId),
            eq(profiles.status, "active"),
          ),
        );
      await endAllQuests(tx, report.reportedId, "moderation");
      await tx.insert(enforcementActions).values({
        userId: report.reportedId,
        action: "suspend",
        reason: report.reason,
        reportId,
        createdBy: reviewerId,
      });
    }
    await recordEvent(tx, {
      name: "report_resolved",
      userId: reviewerId,
      props: { reportId, decision },
    });
  });
}
