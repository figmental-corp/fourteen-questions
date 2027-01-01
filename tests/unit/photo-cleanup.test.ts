import { eq } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createTestDb } from "../helpers/db";
import { memoryPhotoStore } from "../helpers/photo-store";

vi.mock("server-only", () => ({}));
// Erasing an account ends its quests, which pulls in action.ts and the real database.
vi.mock("~/server/auth", () => ({ getViewer: vi.fn() }));
const { profiles } = await import("~/server/db/schema");
const { cleanUpPhotos } = await import("~/server/services/photo-cleanup");

const NOW = new Date("2027-01-10T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000);

const t = await createTestDb();
afterAll(() => t.close());

let store: ReturnType<typeof memoryPhotoStore>;
let errors: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  await t.db.delete(profiles);
  store = memoryPhotoStore();
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => errors.mockRestore());

const file = (key: string, hours = 48) => {
  store.files.set(key, Buffer.from("jpeg"));
  store.uploadedAt.set(key, hoursAgo(hours));
};
const person = (
  clerkUserId: string,
  photoBlobKey: string | null,
  status: "active" | "suspended" | "deleted" = "active",
) => t.db.insert(profiles).values({ clerkUserId, photoBlobKey, status });
const run = () => cleanUpPhotos(t.db, store, NOW);

describe("cleanUpPhotos", () => {
  it("deletes only old files nobody uses, across pages", async () => {
    for (const k of ["a", "b", "c", "d", "e"]) file(`photos/${k}.jpg`);
    await person("one", "photos/a.jpg");
    await person("two", "photos/d.jpg", "suspended");
    expect(await run()).toEqual({
      accountsFinished: 0,
      filesDeleted: 3,
      failed: 0,
    });
    expect([...store.files.keys()]).toEqual(["photos/a.jpg", "photos/d.jpg"]);
  });

  it("leaves a file from the last day alone", async () => {
    file("photos/uploading.jpg", 23);
    file("photos/old.jpg", 25);
    await run();
    expect([...store.files.keys()]).toEqual(["photos/uploading.jpg"]);
  });

  it("finishes a deleted account that still has its photo", async () => {
    file("photos/gone.jpg", 1);
    await person("gone", "photos/gone.jpg", "deleted");
    expect(await run()).toMatchObject({ accountsFinished: 1, failed: 0 });
    expect(store.files.size).toBe(0);
    const [row] = await t.db
      .select()
      .from(profiles)
      .where(eq(profiles.clerkUserId, "gone"));
    expect(row?.photoBlobKey).toBeNull();
  });

  it("counts failures, keeps going, and finishes on the next run", async () => {
    file("photos/gone.jpg");
    file("photos/unused.jpg");
    await person("gone", "photos/gone.jpg", "deleted");
    store.fail.delete = true;
    expect(await run()).toEqual({
      accountsFinished: 0,
      filesDeleted: 0,
      failed: 2,
    });
    expect(errors.mock.calls.flat().join()).not.toMatch(/gone|unused/);
    store.fail.delete = false;
    expect(await run()).toEqual({
      accountsFinished: 1,
      filesDeleted: 1,
      failed: 0,
    });
    expect(store.files.size).toBe(0);
  });

  it("deletes nothing when most photos look unused, as with a wrong database", async () => {
    for (let i = 0; i < 21; i++) file(`photos/${i}.jpg`);
    await expect(run()).rejects.toThrow("21 of 21");
    expect(store.files.size).toBe(21);
  });

  it("still clears many unused files when most photos are in use", async () => {
    for (let i = 0; i < 60; i++) {
      file(`photos/${i}.jpg`);
      if (i >= 25) await person(`p${i}`, `photos/${i}.jpg`);
    }
    expect((await run()).filesDeleted).toBe(25);
    expect(store.files.size).toBe(35);
  });

  it("deletes nothing when the files can't be listed", async () => {
    file("photos/unused.jpg");
    store.fail.list = true;
    await expect(run()).rejects.toThrow();
    expect(store.files.size).toBe(1);
  });

  it("has nothing to do on an empty store", async () => {
    expect(await run()).toEqual({
      accountsFinished: 0,
      filesDeleted: 0,
      failed: 0,
    });
  });
});
