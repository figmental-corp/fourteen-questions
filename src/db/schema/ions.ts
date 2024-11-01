import { relations } from "drizzle-orm";
import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { quests } from "./quests";
import { questions } from "./questions";
import { messages } from "./messages";

export const ions = pgTable(
  "ions",
  {
    id: text("id").primaryKey().notNull(),
    questId: text("quest_id")
      .notNull()
      .references(() => quests.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => {
    return {
      questIdIdx: index("quest_id_idx").on(table.questId),
      questionIdIdx: index("question_id_idx").on(table.questionId),
    };
  },
);

export const ionsRelations = relations(ions, ({ one, many }) => ({
  quest: one(quests, {
    fields: [ions.questId],
    references: [quests.id],
  }),
  question: one(questions, {
    fields: [ions.questionId],
    references: [questions.id],
  }),
  messages: many(messages),
}));
