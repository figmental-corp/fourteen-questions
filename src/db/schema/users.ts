import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  varchar,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { questions } from "./questions";
import { quests } from "./quests";

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey().notNull(),
    clerkId: text("clerk_id").notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    firstName: varchar("first_name", { length: 255 }).notNull(),
    lastName: varchar("last_name", { length: 255 }).notNull(),
    phoneNumber: varchar("phone_number", { length: 50 }).notNull(),
    profileImage: text("profile_image"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => {
    return {
      clerkIdIdx: uniqueIndex("clerk_id_idx").on(table.clerkId),
      emailIdx: uniqueIndex("email_idx").on(table.email),
    };
  },
);

export const usersRelations = relations(users, ({ many }) => ({
  questions: many(questions),
  initiatedQuests: many(quests, { relationName: "initiator" }),
  receivedQuests: many(quests, { relationName: "receiver" }),
}));
