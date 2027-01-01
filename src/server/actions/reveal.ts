"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { PROFILE_RAW_MAX } from "~/lib/profile";
import { CONNECTION_TYPE_KEYS } from "~/lib/reveal";
import { db } from "~/server/db";
import { saveContact, sealChoices } from "~/server/services/reveal";
import { action } from "./action";

export const submitChoices = action(
  z.object({
    questId: z.uuid(),
    choices: z
      .array(z.enum(CONNECTION_TYPE_KEYS))
      .max(CONNECTION_TYPE_KEYS.length),
  }),
  async ({ viewer, input }) => {
    await sealChoices(db(), viewer.userId, input);
    refresh();
  },
);

export const submitContact = action(
  z.object({
    connectionId: z.uuid(),
    contact: z.string().max(PROFILE_RAW_MAX, "That's too long."),
  }),
  async ({ viewer, input }) => {
    await saveContact(db(), viewer.userId, input);
    refresh();
  },
);
