import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { ions } from "./ions";

export const questStatusEnum = pgEnum("quest_status", [
  "PENDING",
  "ACTIVE",
  "COMPLETED",
  "DECLINED",
  "CANCELLED",
]);

export const quests = pgTable(
  "quests",
  {
    id: text("id").primaryKey().notNull(),
    status: questStatusEnum("status").default("PENDING").notNull(),
    initiatorId: text("initiator_id")
      .notNull()
      .references(() => users.id),
    receiverId: text("receiver_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => {
    return {
      initiatorIdIdx: index("initiator_id_idx").on(table.initiatorId),
      receiverIdIdx: index("receiver_id_idx").on(table.receiverId),
      uniqueQuestIdx: uniqueIndex("unique_quest_idx").on(
        table.initiatorId,
        table.receiverId,
      ),
    };
  },
);

export const questsRelations = relations(quests, ({ one, many }) => ({
  initiator: one(users, {
    fields: [quests.initiatorId],
    references: [users.id],
    relationName: "initiator",
  }),
  receiver: one(users, {
    fields: [quests.receiverId],
    references: [users.id],
    relationName: "receiver",
  }),
  ions: many(ions),
}));
