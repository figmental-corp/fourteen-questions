import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import {
  type Ion,
  type IonWithMessages,
  mockIons,
  mockIonWithMessages,
} from "~/references/ion";
import { z } from "zod";

export const ionRouter = createTRPCRouter({
  getIonsByQuestId: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx: _ctx, input: input }): Promise<Ion[]> => {
      // TODO: Implement quest retrieval by ID
      const ion = mockIons[input.id];
      if (ion === undefined) throw new Error("Ion not found");

      return ion;
    }),
  getIonWithMessages: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx: _ctx, input: _input }): Promise<IonWithMessages> => {
      // TODO: Implement message retrieval by ion ID

      return mockIonWithMessages;
    }),
});
