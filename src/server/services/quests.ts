import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { pickAliases } from "~/lib/aliases";
import { cleanMessage, messageProblem } from "~/lib/message-rules";
import { askerOf, ION_COUNT, MAX_OPEN_QUESTS, positionOf } from "~/lib/quest";
import { ActionFailure } from "~/server/actions/action";
import type { Db, Tx } from "~/server/db";
import {
  connectionChoices,
  connections,
  ions,
  messages,
  pairHistory,
  profiles,
  questQuestionSets,
  quests,
} from "~/server/db/schema";
import { recordEvent } from "./analytics";
import { canBeShownTo, findCard, markCard, questionsFor } from "./deck";

const STARTS_PER_DAY = 10;
const REPLIES_PER_HOUR = 60;
/** How long the server keeps a sealed copy of a removed quest (D-27). */
const SAFETY_COPY = sql`now() + interval '90 days'`;

export const AUTHOR_BUSY_MESSAGE =
  "This person can't take on a new conversation right now. Copy your answer if you want to keep it, then skip to the next card.";
export const VIEWER_FULL_MESSAGE = `You have ${MAX_OPEN_QUESTS} conversations open, which is the most at once. Finish or end one to start another.`;
const STARTS_MESSAGE = `You've started ${STARTS_PER_DAY} conversations in a day, which is the most we allow. Try again tomorrow.`;
export const QUESTIONS_NOT_READY_MESSAGE =
  "One of your own questions needs a change first. See My questions.";

/** The text to save, or a failure its author can read. */
function checked(body: string): string {
  const problem = messageProblem(body);
  if (problem) throw new ActionFailure("invalid_input", problem);
  return cleanMessage(body);
}

const isParticipant = (userId: string) =>
  or(eq(quests.hostId, userId), eq(quests.guestId, userId));

const openQuests = async (tx: Db | Tx, userId: string): Promise<number> => {
  const [row] = await tx
    .select({ n: count() })
    .from(quests)
    .where(and(isParticipant(userId), eq(quests.state, "open")));
  return row?.n ?? 0;
};

/** Whether someone already has as many conversations as allowed. */
export const isFull = async (db: Db, userId: string) =>
  (await openQuests(db, userId)) >= MAX_OPEN_QUESTS;

/**
 * Answer someone's intro question, which starts a quest. Both people's seven
 * questions are copied in and never change after this (D-21, D-46).
 */
export async function startQuest(
  db: Db,
  guestId: string,
  input: { card: string; body: string },
): Promise<{ questId: string }> {
  const body = checked(input.body);
  return db.transaction(async (tx) => {
    const { authorId: hostId } = await findCard(tx, guestId, input.card);
    const [userLo, userHi] = [guestId, hostId].sort() as [string, string];
    // Both rows, always in the same order, so starts that share a person take turns.
    // Not a full "update" lock: see nextCard.
    for (const userId of [userLo, userHi]) {
      const [person] = await tx
        .select({ status: profiles.status })
        .from(profiles)
        .where(eq(profiles.userId, userId))
        .for("no key update");
      // They may have been suspended since the request began.
      if (userId === guestId && person?.status !== "active") {
        throw new ActionFailure("forbidden");
      }
    }
    // Everything is read again now that nothing else can change it.
    const card = await findCard(tx, guestId, input.card);
    const [host] = await tx
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(and(eq(profiles.userId, hostId), canBeShownTo(guestId)));
    if (!host) throw new ActionFailure("conflict", AUTHOR_BUSY_MESSAGE);
    if ((await openQuests(tx, guestId)) >= MAX_OPEN_QUESTS) {
      throw new ActionFailure("conflict", VIEWER_FULL_MESSAGE);
    }
    const [recent] = await tx
      .select({ n: count() })
      .from(quests)
      .where(
        and(
          eq(quests.guestId, guestId),
          gt(quests.startedAt, sql`now() - interval '1 day'`),
        ),
      );
    if ((recent?.n ?? 0) >= STARTS_PER_DAY) {
      throw new ActionFailure("conflict", STARTS_MESSAGE);
    }

    const shownAt = sql`(select c.shown_at from deck_cards c
      where c.viewer_id = ${guestId} and c.deck_date = ${card.deckDate}::date
      and c.position = ${card.position})`;
    const hostSet = await questionsFor(tx, hostId, guestId, shownAt);
    const guestSet = await questionsFor(tx, guestId, hostId);
    if (!hostSet) throw new ActionFailure("conflict", AUTHOR_BUSY_MESSAGE);
    if (!guestSet) {
      throw new ActionFailure("conflict", QUESTIONS_NOT_READY_MESSAGE);
    }
    // The guest answered exactly what was on the card.
    if (hostSet[0]?.id !== card.questionId) {
      throw new ActionFailure("conflict", AUTHOR_BUSY_MESSAGE);
    }

    const [hostAlias, guestAlias] = pickAliases();
    const [quest] = await tx
      .insert(quests)
      .values({
        hostId,
        guestId,
        userLo,
        userHi,
        hostAlias,
        guestAlias,
        answeredCount: 1,
        waitingOn: hostId,
        waitingSince: sql`now()`,
        lastActivityAt: sql`now()`,
      })
      .returning({ id: quests.id });
    if (!quest) throw new Error("Quest insert returned nothing");
    const questId = quest.id;

    await tx.insert(questQuestionSets).values(
      [
        ...hostSet.map((q) => ({ ...q, userId: hostId })),
        ...guestSet.map((q) => ({ ...q, userId: guestId })),
      ].map(({ id, userId, position, text }) => ({
        questId,
        userId,
        position,
        text,
        sourceQuestionId: id,
      })),
    );
    const [first] = await tx
      .insert(ions)
      .values([
        {
          questId,
          ordinal: 1,
          askedBy: hostId,
          questionText: hostSet[0].text,
          answeredAt: sql`now()`,
        },
        {
          questId,
          ordinal: 2,
          askedBy: guestId,
          questionText: guestSet[0]?.text ?? "",
        },
      ])
      .returning({ id: ions.id });
    if (!first) throw new Error("Ion insert returned nothing");
    await tx.insert(messages).values({
      ionId: first.id,
      questId,
      senderId: guestId,
      kind: "answer",
      body,
      deliveredAt: sql`now()`,
    });
    await tx
      .insert(pairHistory)
      .values({ userLo, userHi, firstQuestId: questId });
    await markCard(tx, card, "answered");
    await recordEvent(tx, { name: "quest_started", userId: guestId, questId });
    return { questId };
  });
}

/**
 * Still on screen for its two people. When nothing is shared at the end, the
 * date is set ahead, so it stays readable until then (D-26).
 */
const visible = or(
  isNull(quests.removedFromViewAt),
  // Only then: now() is when a transaction began, so a quest that ended while
  // this one waited for its lock would otherwise look like one of these.
  and(
    eq(quests.state, "closed_no_match"),
    gt(quests.removedFromViewAt, sql`now()`),
  ),
);

/** Locks a quest the person is in and can still see, or "not_found". */
export async function lockQuest(tx: Tx, userId: string, questId: string) {
  const [quest] = await tx
    .select()
    .from(quests)
    .where(and(eq(quests.id, questId), isParticipant(userId), visible))
    .for("update");
  if (!quest) throw new ActionFailure("not_found");
  return quest;
}

/**
 * Answer the question that is waiting for you. That also asks your own next
 * question, until all fourteen are answered.
 */
export async function answerIon(
  db: Db,
  userId: string,
  input: { questId: string; ordinal: number; body: string },
): Promise<void> {
  const body = checked(input.body);
  await db.transaction(async (tx) => {
    const quest = await lockQuest(tx, userId, input.questId);
    const ordinal = quest.answeredCount + 1;
    if (
      quest.state !== "open" ||
      quest.waitingOn !== userId ||
      input.ordinal !== ordinal
    ) {
      throw new ActionFailure("conflict");
    }
    const [ion] = await tx
      .update(ions)
      .set({ answeredAt: sql`now()` })
      .where(and(eq(ions.questId, quest.id), eq(ions.ordinal, ordinal)))
      .returning({ id: ions.id });
    if (!ion) throw new Error("Waiting ion is missing");
    await tx.insert(messages).values({
      ionId: ion.id,
      questId: quest.id,
      senderId: userId,
      kind: "answer",
      body,
      deliveredAt: sql`now()`,
    });

    const finished = ordinal === ION_COUNT;
    if (!finished) {
      // Whoever just answered asks next.
      const next = ordinal + 1;
      const [question] = await tx
        .select({ text: questQuestionSets.text })
        .from(questQuestionSets)
        .where(
          and(
            eq(questQuestionSets.questId, quest.id),
            eq(questQuestionSets.userId, userId),
            eq(questQuestionSets.position, positionOf(next)),
          ),
        );
      if (!question) throw new Error("Locked question is missing");
      await tx.insert(ions).values({
        questId: quest.id,
        ordinal: next,
        askedBy: userId,
        questionText: question.text,
      });
    }
    const other = userId === quest.hostId ? quest.guestId : quest.hostId;
    await tx
      .update(quests)
      .set({
        answeredCount: ordinal,
        lastActivityAt: sql`now()`,
        version: sql`${quests.version} + 1`,
        ...(finished
          ? {
              state: "choosing" as const,
              completedAt: sql`now()`,
              waitingOn: null,
              waitingSince: null,
            }
          : { waitingOn: other, waitingSince: sql`now()` }),
      })
      .where(eq(quests.id, quest.id));
    await recordEvent(tx, {
      name: finished ? "quest_completed" : "ion_answered",
      userId,
      questId: quest.id,
      props: { ordinal },
    });
  });
}

/** Say more about a question that has been answered. Never changes whose move it is. */
export async function replyInIon(
  db: Db,
  userId: string,
  input: { questId: string; ordinal: number; body: string },
): Promise<void> {
  const body = checked(input.body);
  await db.transaction(async (tx) => {
    const quest = await lockQuest(tx, userId, input.questId);
    if (quest.state !== "open" && quest.state !== "choosing") {
      throw new ActionFailure("conflict");
    }
    const [ion] = await tx
      .select({ id: ions.id, answeredAt: ions.answeredAt })
      .from(ions)
      .where(and(eq(ions.questId, quest.id), eq(ions.ordinal, input.ordinal)));
    if (!ion?.answeredAt) throw new ActionFailure("conflict");
    // The same words again straight away are a retry after a lost connection.
    const [last] = await tx
      .select({
        same: sql<boolean>`${messages.senderId} = ${userId} and ${messages.body} = ${body}
          and ${messages.createdAt} > now() - interval '5 minutes'`,
      })
      .from(messages)
      .where(eq(messages.ionId, ion.id))
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(1);
    if (last?.same) return;
    const [recent] = await tx
      .select({ n: count() })
      .from(messages)
      .where(
        and(
          eq(messages.questId, quest.id),
          eq(messages.senderId, userId),
          gt(messages.createdAt, sql`now() - interval '1 hour'`),
        ),
      );
    if ((recent?.n ?? 0) >= REPLIES_PER_HOUR) {
      throw new ActionFailure("rate_limited");
    }
    await tx.insert(messages).values({
      ionId: ion.id,
      questId: quest.id,
      senderId: userId,
      kind: "reply",
      body,
      deliveredAt: sql`now()`,
    });
    await tx
      .update(quests)
      .set({ lastActivityAt: sql`now()` })
      .where(eq(quests.id, quest.id));
    await recordEvent(tx, {
      name: "reply_sent",
      userId,
      questId: quest.id,
      props: { ordinal: input.ordinal },
    });
  });
}

/** What ending looks like in the row: gone for both people at once (D-27). */
const ended = {
  waitingOn: null,
  waitingSince: null,
  nextNudgeAt: null,
  choiceDeadlineAt: null,
  endedAt: sql`now()`,
  removedFromViewAt: sql`now()`,
  safetyPurgeAt: SAFETY_COPY,
};

/** What ends with a quest: unopened choices, and a connection that came of it. */
async function endReveal(tx: Tx, questIds: string[], removedBy: string | null) {
  if (questIds.length === 0) return;
  await tx
    .delete(connectionChoices)
    .where(inArray(connectionChoices.questId, questIds));
  await tx
    .update(connections)
    .set({ status: "removed", removedAt: sql`now()`, removedBy })
    .where(inArray(connections.questId, questIds));
}

/**
 * End a quest for both people. The other person learns only that it ended.
 * A host who ends it before answering anything has passed on the first answer.
 */
export async function endQuest(
  tx: Tx,
  userId: string,
  questId: string,
  reason: "end_kindly" | "report",
): Promise<{ otherId: string; passed: boolean }> {
  const quest = await lockQuest(tx, userId, questId);
  const passed =
    reason === "end_kindly" &&
    quest.hostId === userId &&
    quest.answeredCount === 1;
  await tx
    .update(quests)
    .set({
      ...ended,
      state: passed ? "declined" : "ended",
      endedBy: userId,
      endReason: reason,
    })
    .where(eq(quests.id, quest.id));
  await endReveal(tx, [quest.id], userId);
  await recordEvent(tx, {
    name: "quest_ended",
    userId,
    questId: quest.id,
    props: { reason, passed, answered: quest.answeredCount },
  });
  return {
    otherId: quest.hostId === userId ? quest.guestId : quest.hostId,
    passed,
  };
}

/** End everything someone is in, when their account closes or is suspended. */
export async function endAllQuests(
  tx: Tx,
  userId: string,
  reason: "account_deleted" | "moderation",
): Promise<void> {
  const gone = await tx
    .update(quests)
    .set({ ...ended, state: "ended", endReason: reason })
    .where(and(isParticipant(userId), visible))
    .returning({ id: quests.id });
  await endReveal(
    tx,
    gone.map((q) => q.id),
    null,
  );
}

export type QuestSummary = {
  id: string;
  alias: string;
  answered: number;
  section: "yours" | "choose" | "theirs" | "connected" | "closed";
  unread: number;
  quiet: boolean;
};

/**
 * Someone's conversations, most recent first, and ones the other person ended lately.
 * (Drizzle drops the table from columns in a select list, so the subqueries here
 * and below name the outer table themselves.)
 */
export async function listQuests(
  db: Db,
  userId: string,
): Promise<{
  quests: QuestSummary[];
  ended: { id: string; alias: string }[];
}> {
  const alias = sql<string>`case when ${quests.hostId} = ${userId}
    then ${quests.guestAlias} else ${quests.hostAlias} end`;
  const rows = await db
    .select({
      id: quests.id,
      alias,
      answered: quests.answeredCount,
      state: quests.state,
      waitingOn: quests.waitingOn,
      // Only whether they have chosen themselves: never whether the other has.
      chosen: sql<boolean>`exists (select 1 from connection_choices c
        where c.quest_id = quests.id and c.user_id = ${userId})`,
      quiet: sql<boolean>`${quests.lastActivityAt} < now() - interval '7 days'`,
      unread: sql<number>`(select count(*)::int from messages m
        where m.quest_id = quests.id and m.sender_id <> ${userId} and m.read_at is null)`,
    })
    .from(quests)
    .where(and(isParticipant(userId), visible))
    .orderBy(desc(quests.lastActivityAt));
  const gone = await db
    .select({ id: quests.id, alias })
    .from(quests)
    .where(
      and(
        isParticipant(userId),
        gt(quests.removedFromViewAt, sql`now() - interval '30 days'`),
        lte(quests.removedFromViewAt, sql`now()`),
        ne(quests.state, "closed_no_match"),
        or(isNull(quests.endedBy), ne(quests.endedBy, userId)),
        notReportedBy(userId),
      ),
    )
    .orderBy(desc(quests.removedFromViewAt));
  return {
    quests: rows.map(({ state, waitingOn, chosen, ...q }) => ({
      ...q,
      quiet: q.quiet && state === "open",
      section:
        state === "matched"
          ? "connected"
          : state === "closed_no_match"
            ? "closed"
            : state === "choosing"
              ? chosen
                ? "theirs"
                : "choose"
              : waitingOn === userId
                ? "yours"
                : "theirs",
    })),
    ended: gone,
  };
}

const notReportedBy = (userId: string) =>
  sql`not exists (select 1 from reports r
    where r.quest_id = ${quests.id} and r.reporter_id = ${userId})`;

/**
 * Whether someone can still report a quest that has ended. Ending one must not
 * be a way to avoid being reported.
 */
export async function canReportEnded(
  db: Db,
  userId: string,
  questId: string,
): Promise<boolean> {
  if (!UUID.test(questId)) return false;
  const [quest] = await db
    .select({ id: quests.id })
    .from(quests)
    .where(
      and(
        eq(quests.id, questId),
        isParticipant(userId),
        lte(quests.removedFromViewAt, sql`now()`),
        notReportedBy(userId),
      ),
    );
  return quest !== undefined;
}

export type QuestView = {
  id: string;
  alias: string;
  answered: number;
  /**
   * "choose": this person has yet to choose. "chosen": they have, and the other
   * person may or may not have. "closed": nothing was shared.
   */
  stage: "open" | "choose" | "chosen" | "matched" | "closed";
  /** Set when they both chose something. */
  connectionId: string | null;
  /** The question waiting for this person, if it's their move. */
  myMove: number | null;
  /** True for a host who hasn't answered yet. */
  canPass: boolean;
  /** Only questions asked so far. Later ones must never reach the browser. */
  ions: {
    ordinal: number;
    question: string;
    askedByMe: boolean;
    answer: string | null;
    replies: number;
    unread: number;
  }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** After the choice is settled, people talk elsewhere (D-28). */
export const canReply = (quest: QuestView) =>
  quest.stage !== "matched" && quest.stage !== "closed";

/** A quest the person is in, or null. Says nothing about who the other person is. */
export async function getQuest(
  db: Db,
  userId: string,
  questId: string,
): Promise<QuestView | null> {
  if (!UUID.test(questId)) return null;
  // One statement, so the parts can't disagree while the other person acts.
  const [row] = await db
    .select({
      quest: quests,
      chosen: sql<boolean>`exists (select 1 from connection_choices c
        where c.quest_id = quests.id and c.user_id = ${userId})`,
      connectionId: sql<string | null>`(select c.id from connections c
        where c.quest_id = quests.id and c.status = 'active')`,
    })
    .from(quests)
    .where(and(eq(quests.id, questId), isParticipant(userId), visible));
  if (!row) return null;
  const { quest, chosen, connectionId } = row;
  const isHost = quest.hostId === userId;
  const asked = await db
    .select({
      ordinal: ions.ordinal,
      question: ions.questionText,
      answer: sql<string | null>`(select m.body from messages m
        where m.ion_id = ions.id and m.kind = 'answer')`,
      replies: sql<number>`(select count(*)::int from messages m
        where m.ion_id = ions.id and m.kind = 'reply')`,
      unread: sql<number>`(select count(*)::int from messages m
        where m.ion_id = ions.id and m.sender_id <> ${userId} and m.read_at is null)`,
    })
    .from(ions)
    .where(eq(ions.questId, quest.id))
    .orderBy(asc(ions.ordinal));
  return {
    id: quest.id,
    alias: isHost ? quest.guestAlias : quest.hostAlias,
    answered: quest.answeredCount,
    stage:
      quest.state === "matched"
        ? "matched"
        : quest.state === "closed_no_match"
          ? "closed"
          : quest.state !== "choosing"
            ? "open"
            : chosen
              ? "chosen"
              : "choose",
    connectionId,
    myMove: quest.waitingOn === userId ? quest.answeredCount + 1 : null,
    canPass: isHost && quest.state === "open" && quest.answeredCount === 1,
    ions: asked.map((ion) => ({
      ...ion,
      askedByMe: (askerOf(ion.ordinal) === "host") === isHost,
    })),
  };
}

/** What has been said about one question, oldest first. */
export async function getMessages(
  db: Db,
  userId: string,
  questId: string,
  ordinal: number,
): Promise<{ id: string; mine: boolean; body: string }[]> {
  return db
    .select({
      id: messages.id,
      mine: sql<boolean>`${messages.senderId} = ${userId}`,
      body: messages.body,
    })
    .from(messages)
    .innerJoin(ions, eq(ions.id, messages.ionId))
    .innerJoin(quests, eq(quests.id, messages.questId))
    .where(
      and(
        eq(messages.questId, questId),
        eq(ions.ordinal, ordinal),
        isParticipant(userId),
        visible,
      ),
    )
    .orderBy(asc(messages.createdAt), asc(messages.id));
}

/**
 * What was on someone's screen has been seen: one question's messages up to
 * `upTo`, or with no `upTo`, every answer as far as `ordinal`. Anything that
 * arrived since the page loaded stays new.
 */
export async function markRead(
  db: Db,
  userId: string,
  input: { questId: string; ordinal: number; upTo?: string },
): Promise<void> {
  await db
    .update(messages)
    .set({ readAt: sql`now()` })
    .where(
      and(
        eq(messages.questId, input.questId),
        ne(messages.senderId, userId),
        isNull(messages.readAt),
        input.upTo
          ? sql`${messages.createdAt} <= (select m.created_at from messages m
              where m.id = ${input.upTo} and m.quest_id = ${input.questId})`
          : eq(messages.kind, "answer"),
        sql`${messages.ionId} in (select i.id from ions i join quests q on q.id = i.quest_id
          where q.id = ${input.questId}
          and ${input.upTo ? sql`i.ordinal = ${input.ordinal}` : sql`i.ordinal <= ${input.ordinal}`}
          and ${userId}::uuid in (q.host_id, q.guest_id) 
          and (q.removed_from_view_at is null
            or (q.state = 'closed_no_match' and q.removed_from_view_at > now())))`,
      ),
    );
}

/**
 * Permanently delete sealed copies that are past their date (D-27), with the
 * copy inside any finished report. A quest with an unfinished report stays.
 */
export async function purgeQuests(db: Db): Promise<number> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`update reports set evidence = '{}'::jsonb, details = null
      where status in ('dismissed', 'actioned') and resolved_at < now() - interval '90 days'`);
    const due = await tx
      .select({ id: quests.id })
      .from(quests)
      .where(
        and(
          lt(quests.safetyPurgeAt, sql`now()`),
          sql`not exists (select 1 from reports r where r.quest_id = ${quests.id}
            and r.status in ('open', 'reviewing'))`,
        ),
      )
      .for("update");
    if (due.length === 0) return 0;
    const ids = due.map((q) => q.id);
    await tx.execute(sql`update reports set quest_id = null, evidence = '{}'::jsonb, details = null
      where ${inArray(sql`quest_id`, ids)}`);
    await tx.delete(connections).where(inArray(connections.questId, ids));
    await tx.delete(quests).where(inArray(quests.id, ids));
    return ids.length;
  });
}
