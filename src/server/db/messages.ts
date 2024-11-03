import { relations } from "drizzle-orm";
import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";
import { ions } from "./ions";
import { users } from "./users";

export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey().notNull(),
    content: text("content").notNull(),
    ionId: text("ion_id")
      .notNull()
      .references(() => ions.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => {
    return {
      ionIdIdx: index("ion_id_idx").on(table.ionId),
      senderIdIdx: index("sender_id_idx").on(table.senderId),
    };
  },
);

export const messagesRelations = relations(messages, ({ one }) => ({
  ion: one(ions, {
    fields: [messages.ionId],
    references: [ions.id],
  }),
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
  }),
}));
