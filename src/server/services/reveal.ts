import "server-only";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { ageOn, todayPacific } from "~/lib/age";
import { cleanLine } from "~/lib/profile";
import {
  CONNECTION_TYPE_KEYS,
  CONTACT_MAX,
  type ConnectionType,
} from "~/lib/reveal";
import { ActionFailure } from "~/server/actions/action";
import type { Db } from "~/server/db";
import {
  connectionChoices,
  connections,
  profiles,
  quests,
} from "~/server/db/schema";
import { recordEvent } from "./analytics";
import { lockQuest } from "./quests";

/** How long two people can still read a quest when nothing was shared (D-26). */
const READABLE = sql`now() + interval '30 days'`;
const SAFETY_COPY = sql`now() + interval '90 days'`;

/**
 * Seal one person's private answer to "how would you like to keep in touch?".
 * An empty list means not at all. It can't be changed. The second answer
 * settles the quest: only what both chose is kept, and both answers are deleted
 * (D-12, D-50). Nothing here tells the caller what the other person chose, or
 * that they have chosen.
 */
export async function sealChoices(
  db: Db,
  userId: string,
  input: { questId: string; choices: ConnectionType[] },
): Promise<void> {
  await db.transaction(async (tx) => {
    const quest = await lockQuest(tx, userId, input.questId);
    if (quest.state !== "choosing") throw new ActionFailure("conflict");
    const [sealed] = await tx
      .insert(connectionChoices)
      .values({
        questId: quest.id,
        userId,
        choices: CONNECTION_TYPE_KEYS.filter((t) => input.choices.includes(t)),
        offered: [...CONNECTION_TYPE_KEYS],
      })
      .onConflictDoNothing()
      .returning({ questId: connectionChoices.questId });
    // Sent twice. The first one stands.
    if (!sealed) return;
    await recordEvent(tx, {
      name: "choice_sealed",
      userId,
      questId: quest.id,
    });

    const both = await tx
      .select({ choices: connectionChoices.choices })
      .from(connectionChoices)
      .where(eq(connectionChoices.questId, quest.id));
    if (both.length < 2) return;
    const shared = CONNECTION_TYPE_KEYS.filter((t) =>
      both.every((person) => person.choices.includes(t)),
    );
    await tx
      .delete(connectionChoices)
      .where(eq(connectionChoices.questId, quest.id));
    if (shared.length > 0) {
      await tx.insert(connections).values({
        questId: quest.id,
        userLo: quest.userLo,
        userHi: quest.userHi,
        types: shared,
      });
    }
    await tx
      .update(quests)
      .set(
        shared.length > 0
          ? { state: "matched", lastActivityAt: sql`now()` }
          : {
              state: "closed_no_match",
              lastActivityAt: sql`now()`,
              endedAt: sql`now()`,
              removedFromViewAt: READABLE,
              safetyPurgeAt: SAFETY_COPY,
            },
      )
      .where(eq(quests.id, quest.id));
    await recordEvent(tx, {
      name: shared.length > 0 ? "quest_matched" : "quest_closed_no_match",
      questId: quest.id,
    });
  });
}

const isMine = (userId: string) =>
  and(
    eq(connections.status, "active"),
    or(eq(connections.userLo, userId), eq(connections.userHi, userId)),
  );

/** The other person's profile, joined to a connection. */
const other = (userId: string) =>
  and(
    eq(
      profiles.userId,
      sql`case when ${connections.userLo} = ${userId}
        then ${connections.userHi} else ${connections.userLo} end`,
    ),
    eq(profiles.status, "active"),
  );

export async function listConnections(
  db: Db,
  userId: string,
): Promise<{ id: string; firstName: string; types: string[] }[]> {
  const rows = await db
    .select({
      id: connections.id,
      firstName: profiles.firstName,
      types: connections.types,
    })
    .from(connections)
    .innerJoin(profiles, other(userId))
    .where(isMine(userId))
    .orderBy(desc(connections.createdAt));
  return rows.map((c) => ({ ...c, firstName: c.firstName ?? "" }));
}

export type ConnectionView = {
  id: string;
  questId: string;
  types: string[];
  person: {
    firstName: string;
    /** Worked out here: the birth date itself never leaves the server. */
    age: number | null;
    city: string | null;
    pronouns: string | null;
    bio: string | null;
    interests: string[];
    hasPhoto: boolean;
  };
  theirContact: string | null;
  myContact: string | null;
};

/** Someone this person is connected to, or null. */
export async function getConnection(
  db: Db,
  userId: string,
  id: string,
): Promise<ConnectionView | null> {
  const [row] = await db
    .select({ connection: connections, person: profiles })
    .from(connections)
    .innerJoin(profiles, other(userId))
    .where(and(eq(connections.id, id), isMine(userId)));
  if (!row) return null;
  const { connection, person } = row;
  const isLo = connection.userLo === userId;
  return {
    id: connection.id,
    questId: connection.questId,
    types: connection.types,
    person: {
      firstName: person.firstName ?? "",
      age: person.birthDate ? ageOn(person.birthDate, todayPacific()) : null,
      city: person.city,
      pronouns: person.pronouns,
      bio: person.bio,
      interests: person.interests,
      hasPhoto: person.photoBlobKey !== null,
    },
    theirContact: isLo ? connection.contactHi : connection.contactLo,
    myContact: isLo ? connection.contactLo : connection.contactHi,
  };
}

/** The photo of someone this person is connected to. Checked on every request. */
export async function connectionPhotoKey(
  db: Db,
  userId: string,
  id: string,
): Promise<string | null> {
  const [row] = await db
    .select({ key: profiles.photoBlobKey })
    .from(connections)
    .innerJoin(profiles, other(userId))
    .where(and(eq(connections.id, id), isMine(userId)));
  return row?.key ?? null;
}

/** Share, change or (when blank) take back how someone can be reached. */
export async function saveContact(
  db: Db,
  userId: string,
  input: { connectionId: string; contact: string },
): Promise<void> {
  const contact = cleanLine(input.contact) || null;
  if (contact && [...contact].length > CONTACT_MAX) {
    throw new ActionFailure(
      "invalid_input",
      `Keep it to ${CONTACT_MAX} characters.`,
    );
  }
  await db.transaction(async (tx) => {
    const [connection] = await tx
      .select({ userLo: connections.userLo, questId: connections.questId })
      .from(connections)
      .where(and(eq(connections.id, input.connectionId), isMine(userId)))
      .for("update");
    if (!connection) throw new ActionFailure("not_found");
    await tx
      .update(connections)
      .set(
        connection.userLo === userId
          ? { contactLo: contact }
          : { contactHi: contact },
      )
      .where(eq(connections.id, input.connectionId));
    await recordEvent(tx, {
      name: contact ? "contact_shared" : "contact_removed",
      userId,
      questId: connection.questId,
    });
  });
}
