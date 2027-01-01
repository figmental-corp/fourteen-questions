import "server-only";
import { and, asc, eq, isNotNull, ne, type SQL, sql } from "drizzle-orm";
import { todayPacific } from "~/lib/age";
import { MAX_OPEN_QUESTS } from "~/lib/quest";
import { QUESTION_COUNT } from "~/lib/question-rules";
import { ActionFailure } from "~/server/actions/action";
import type { Db, Tx } from "~/server/db";
import {
  deckCards,
  profiles,
  questions,
  viewerMarks,
} from "~/server/db/schema";

/** Cards dealt to one person per day. */
export const CARDS_PER_DAY = 12;
/** New answers a host may have waiting before their card is paused (D-10). */
const MAX_PENDING_FIRST_REPLIES = 2;

/**
 * Everything about `profiles` (the author) that lets this viewer be shown
 * their card. Worked out from live rows each time (D-47), so a card can't
 * outlast the facts it depends on.
 */
export function canBeShownTo(viewerId: string): SQL | undefined {
  const author = profiles.userId;
  return and(
    ne(author, viewerId),
    eq(profiles.status, "active"),
    isNotNull(profiles.onboardedAt),
    sql`coalesce(${profiles.lastActiveAt}, ${profiles.onboardedAt}) > now() - interval '30 days'`,
    // A question sent back for a change would end up in the quest.
    sql`(select count(*) from questions q where q.user_id = ${author}
         and q.is_current and q.mod_status in ('pending', 'approved')) = ${QUESTION_COUNT}`,
    sql`(select count(*) from quests q where q.state = 'open'
         and ${author} in (q.host_id, q.guest_id)) < ${MAX_OPEN_QUESTS}`,
    sql`(select count(*) from quests q where q.state = 'open'
         and q.host_id = ${author} and q.answered_count = 1) < ${MAX_PENDING_FIRST_REPLIES}`,
    sql`not exists (select 1 from pair_history h
         where h.user_lo = least(${author}, ${viewerId}::uuid)
         and h.user_hi = greatest(${author}, ${viewerId}::uuid))`,
    sql`not exists (select 1 from blocks b
         where (b.blocker_id = ${author} and b.blocked_id = ${viewerId}::uuid)
         or (b.blocker_id = ${viewerId}::uuid and b.blocked_id = ${author}))`,
    sql`not exists (select 1 from viewer_marks m where m.kind = 'hide'
         and ((m.viewer_id = ${author} and m.author_id = ${viewerId}::uuid)
         or (m.viewer_id = ${viewerId}::uuid and m.author_id = ${author})))`,
  );
}

/**
 * The seven questions `ownerId` asks `otherId`: the ones they had when they
 * were first shown the other's card, so nobody can tailor theirs to someone
 * they've seen (D-46). If they never were, the ones they had at `otherwise`.
 * A version that was sent back for a change is replaced by the current one.
 * Returns null unless all seven are usable.
 */
export async function questionsFor(
  tx: Tx,
  ownerId: string,
  otherId: string,
  otherwise: SQL = sql`now()`,
): Promise<{ id: string; position: number; text: string }[] | null> {
  // least() ignores a null, which is what someone never shown the other has.
  const asOf = sql`least((select min(c.shown_at) from deck_cards c
    where c.viewer_id = ${ownerId} and c.author_id = ${otherId}), ${otherwise})`;
  // Compared inside Postgres: a JavaScript Date would lose the microseconds.
  const rows = await tx
    .select({
      id: questions.id,
      position: questions.position,
      text: questions.text,
      wasCurrent: sql<boolean>`${questions.createdAt} <= ${asOf}
        and (${questions.supersededAt} is null or ${questions.supersededAt} > ${asOf})`,
    })
    .from(questions)
    .where(
      and(
        eq(questions.userId, ownerId),
        sql`${questions.modStatus} in ('pending', 'approved')`,
      ),
    )
    .orderBy(asc(questions.createdAt));
  const current = await tx
    .select({ id: questions.id })
    .from(questions)
    .where(and(eq(questions.userId, ownerId), eq(questions.isCurrent, true)));
  const isCurrent = new Set(current.map((q) => q.id));

  const chosen = [];
  for (let position = 1; position <= QUESTION_COUNT; position++) {
    const mine = rows.filter((q) => q.position === position);
    const pick =
      mine.find((q) => q.wasCurrent) ?? mine.find((q) => isCurrent.has(q.id));
    if (!pick) return null;
    chosen.push({ id: pick.id, position, text: pick.text });
  }
  return chosen;
}

/** Names a card without saying anything about its author. */
const cardId = (c: { deckDate: string; position: number }) =>
  `${c.deckDate}.${c.position}`;

const CARD_ID = /^(\d{4}-\d{2}-\d{2})\.(\d{1,4})$/;

/** The viewer's own card, or "not_found". Only a card still waiting for a decision counts. */
export async function findCard(tx: Db | Tx, viewerId: string, id: string) {
  const match = CARD_ID.exec(id);
  if (!match) throw new ActionFailure("not_found");
  const [card] = await tx
    .select()
    .from(deckCards)
    .where(
      and(
        eq(deckCards.viewerId, viewerId),
        sql`${deckCards.deckDate}::text = ${match[1]}`,
        eq(deckCards.position, Number(match[2])),
        eq(deckCards.lastAction, "shown"),
        isNotNull(deckCards.shownAt),
      ),
    );
  if (!card) throw new ActionFailure("not_found");
  return card;
}

/** Someone's card for the day, as of now: today's in Pacific time, like ages. */
export const markCard = (
  tx: Db | Tx,
  card: { viewerId: string; deckDate: string; position: number },
  lastAction: "answered" | "hidden" | "skipped" | "reported",
) =>
  tx
    .update(deckCards)
    .set({ lastAction, actedAt: sql`now()` })
    .where(
      and(
        eq(deckCards.viewerId, card.viewerId),
        eq(deckCards.deckDate, card.deckDate),
        eq(deckCards.position, card.position),
      ),
    );

/**
 * The card to show now, or null when there is nobody left today. Deals new
 * cards as people become available, up to the daily limit. The viewer's row is
 * locked, so two tabs see the same card. It is "no key update" because dealing a
 * card takes a key-share lock on its author, who may be opening their own deck:
 * a full "update" lock would make two people wait for each other forever.
 */
export async function nextCard(
  db: Db,
  viewerId: string,
  now = new Date(),
): Promise<{ id: string; text: string } | null> {
  const today = todayPacific(now);
  return db.transaction(async (tx) => {
    await tx
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.userId, viewerId))
      .for("no key update");
    await deal(tx, viewerId, today);

    // Cards already on screen come first, so a reload doesn't change the card.
    const waiting = await tx
      .select({
        authorId: deckCards.authorId,
        deckDate: deckCards.deckDate,
        position: deckCards.position,
        shownAt: deckCards.shownAt,
        text: questions.text,
      })
      .from(deckCards)
      .innerJoin(profiles, eq(profiles.userId, deckCards.authorId))
      .innerJoin(questions, eq(questions.id, deckCards.questionId))
      .where(
        and(
          eq(deckCards.viewerId, viewerId),
          eq(deckCards.deckDate, today),
          eq(deckCards.lastAction, "shown"),
          // Not one sent back after it was dealt, even if its author has fixed it.
          sql`${questions.modStatus} in ('pending', 'approved')`,
          canBeShownTo(viewerId),
        ),
      )
      .orderBy(sql`${deckCards.shownAt} nulls last`, asc(deckCards.position))
      .limit(1);
    const card = waiting[0];
    if (!card) return null;
    if (card.shownAt) return { id: cardId(card), text: card.text };

    // First time on screen: show what the author asks this person right now.
    const [intro] = (await questionsFor(tx, card.authorId, viewerId)) ?? [];
    if (!intro) return null;
    await tx
      .update(deckCards)
      .set({ shownAt: sql`now()`, questionId: intro.id })
      .where(
        and(
          eq(deckCards.viewerId, viewerId),
          eq(deckCards.deckDate, card.deckDate),
          eq(deckCards.position, card.position),
        ),
      );
    return { id: cardId(card), text: intro.text };
  });
}

/** Tops today's deck up to the daily limit, people seen least often first. */
async function deal(tx: Tx, viewerId: string, today: string): Promise<void> {
  const [dealt] = await tx
    .select({
      n: sql<number>`count(*)::int`,
      last: sql<number>`coalesce(max(${deckCards.position}), 0)::int`,
    })
    .from(deckCards)
    .where(
      and(eq(deckCards.viewerId, viewerId), eq(deckCards.deckDate, today)),
    );
  const room = CARDS_PER_DAY - (dealt?.n ?? 0);
  if (room <= 0) return;

  const authors = await tx
    .select({ authorId: profiles.userId, questionId: questions.id })
    .from(profiles)
    .innerJoin(
      questions,
      and(
        eq(questions.userId, profiles.userId),
        eq(questions.isCurrent, true),
        eq(questions.position, 1),
      ),
    )
    .where(
      and(
        canBeShownTo(viewerId),
        sql`not exists (select 1 from deck_cards c where c.viewer_id = ${viewerId}
            and c.author_id = ${profiles.userId} and c.deck_date = ${today}::date)`,
      ),
    )
    .orderBy(
      sql`(select count(*) from deck_cards c where c.viewer_id = ${viewerId}
           and c.author_id = ${profiles.userId})`,
      sql`random()`,
    )
    .limit(room);
  if (authors.length === 0) return;
  const first = (dealt?.last ?? 0) + 1;
  await tx.insert(deckCards).values(
    authors.map((a, i) => ({
      viewerId,
      ...a,
      deckDate: today,
      position: first + i,
    })),
  );
}

/** Not today. The card may come back another day. */
export async function skipCard(
  db: Db,
  viewerId: string,
  id: string,
): Promise<void> {
  await markCard(db, await findCard(db, viewerId, id), "skipped");
}

/** Never show these two people to each other again. */
export async function hideCard(
  db: Db,
  viewerId: string,
  id: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    const card = await findCard(tx, viewerId, id);
    await hideAuthor(tx, viewerId, card);
    await markCard(tx, card, "hidden");
  });
}

export const hideAuthor = (
  tx: Tx,
  viewerId: string,
  card: { authorId: string; questionId: string },
) =>
  tx
    .insert(viewerMarks)
    .values({
      viewerId,
      authorId: card.authorId,
      questionId: card.questionId,
      kind: "hide",
    })
    .onConflictDoNothing();
