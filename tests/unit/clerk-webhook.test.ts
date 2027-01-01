import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createTestDb } from "../helpers/db";
import { memoryPhotoStore } from "../helpers/photo-store";

vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
vi.mock("~/server/db", () => ({ db: () => t.db }));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));
const verifyWebhook = vi.fn();
vi.mock("@clerk/nextjs/webhooks", () => ({ verifyWebhook }));
const store = memoryPhotoStore();
vi.mock("~/server/photo-store", () => ({ photoStore: () => store }));
const { POST } = await import("~/app/api/webhooks/clerk/route");
const { ensureProfile } = await import("~/server/services/onboarding");
const { profiles } = await import("~/server/db/schema");

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(() => t.close());

it("user.deleted fails while the photo can't be deleted, and Clerk's retry finishes", async () => {
  const key = "photos/sam.jpg";
  const { userId } = await ensureProfile(t.db, "clerk_hook");
  await t.db
    .update(profiles)
    .set({ photoBlobKey: key })
    .where(eq(profiles.userId, userId));
  store.files.set(key, Buffer.from("jpeg"));
  verifyWebhook.mockResolvedValue({
    type: "user.deleted",
    data: { id: "clerk_hook" },
  });
  const deliver = () =>
    POST(
      new NextRequest("https://example.com/api/webhooks/clerk", {
        method: "POST",
      }),
    );
  const profile = async () => {
    const [row] = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId));
    return row;
  };

  store.fail.delete = true;
  // Next turns a thrown error into a 500, which makes Clerk retry.
  await expect(deliver()).rejects.toThrow(
    /^Could not finish deleting the photo \(Error\)$/,
  );
  expect(await profile()).toMatchObject({
    status: "deleted",
    photoBlobKey: key,
  });

  store.fail.delete = false;
  expect((await deliver()).status).toBe(200);
  expect((await profile())?.photoBlobKey).toBeNull();
  expect(store.files.size).toBe(0);
});
