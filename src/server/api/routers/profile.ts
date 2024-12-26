import { createTRPCRouter, onboardedProcedure, protectedProcedure } from "~/server/api/trpc";
import { z } from "zod";
import { questions, users } from "~/server/db/schema";
import { eq } from "drizzle-orm";

export const profileRouter = createTRPCRouter({
  getProfileOfCurrentUser: onboardedProcedure.query(async ({ ctx }) => {

    let profile = await ctx.db
      .select()
      .from(users)
      .where(eq(users.id, ctx.userId))
      .innerJoin(questions, eq(users.id, questions.userId))
      .limit(1);

    return profile[0] ?? null;
  }),

  setProfile: protectedProcedure
    .input(
      z.object({
        email: z.string().email(),
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        phoneNumber: z.string().min(10),
        profileImage: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updatedUser = await ctx.db
        .insert(users)
        .values({
          ...input,
          id: crypto.randomUUID() as string,
          clerkId: ctx.auth.userId as string,
          updatedAt: new Date() as Date,
          createdAt: new Date() as Date,
        })
        .onConflictDoUpdate({
          target: [users.clerkId],
          set: {
            ...input,
            updatedAt: new Date(),
          },
        })
        .returning();

      return updatedUser[0];
    }),
});
