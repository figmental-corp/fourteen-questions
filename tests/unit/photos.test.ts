import { eq } from "drizzle-orm";
import sharp from "sharp";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { failureMessage } from "~/app/onboarding/_lib/messages";
import { MAX_PHOTO_BYTES } from "~/lib/photo";
import type { Db } from "~/server/db";
import { createTestDb } from "../helpers/db";
import { memoryPhotoStore } from "../helpers/photo-store";

vi.mock("server-only", () => ({}));
// Generating large images is slow on a busy machine.
vi.setConfig({ testTimeout: 30_000 });
const getViewer = vi.fn();
vi.mock("~/server/auth", () => ({ getViewer }));
vi.mock("~/server/db", () => ({ db: () => t.db }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const blob = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn() }));
vi.mock("@vercel/blob", async (original) => ({
  ...(await original<typeof import("@vercel/blob")>()),
  ...blob,
}));

const { BlobNotFoundError } = await import("@vercel/blob");
const { photoStore } = await import("~/server/photo-store");
const { preparePhoto, savePhoto } = await import("~/server/services/photos");
const { submitPhoto } = await import("~/server/actions/onboarding");
const { GET } = await import("~/app/onboarding/photo/route");
const { eraseAccount } = await import("~/server/services/account");
const { ensureProfile } = await import("~/server/services/onboarding");
const { profiles, zcta } = await import("~/server/db/schema");

const UNREADABLE = {
  error: "invalid_input",
  message: "We couldn't read that photo. Try a JPEG, PNG or WebP.",
};
const UNAVAILABLE = {
  error: "unavailable",
  message: "Photo uploads aren't available right now. Please try again later.",
};

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  t = await createTestDb();
  await t.db.insert(zcta).values({ zip: "11216", lat: 40.67, lng: -73.95 });
});
afterAll(() => t.close());

const logged = vi.spyOn(console, "error");
beforeEach(() => {
  logged.mockReset();
  for (const fn of Object.values(blob)) fn.mockReset();
});
afterEach(() => {
  // Whatever went wrong, the key never reaches the logs.
  expect(JSON.stringify(logged.mock.calls)).not.toContain("photos/");
});

const canvas = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#3366cc" } });
const smallJpeg = () => canvas(40, 30).jpeg().toBuffer();

let n = 0;
/** Someone past the age and location steps. */
async function person() {
  const clerkUserId = `clerk_photo_${++n}`;
  const { userId } = await ensureProfile(t.db, clerkUserId);
  await t.db
    .update(profiles)
    .set({ birthDate: "1990-05-05", zip: "11216" })
    .where(eq(profiles.userId, userId));
  return { clerkUserId, userId };
}
async function profileOf(userId: string) {
  const [row] = await t.db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId));
  if (!row) throw new Error("profile not found");
  return row;
}
const keyOf = async (userId: string) => (await profileOf(userId)).photoBlobKey;

/** Adds an IPTC segment, which sharp can read but not write. */
function withIptc(jpeg: Buffer): Buffer {
  const city = Buffer.from("Brooklyn");
  const record = Buffer.concat([
    Buffer.from([0x1c, 0x02, 0x5a, 0, city.length]),
    city,
  ]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(record.length);
  const payload = Buffer.concat([
    Buffer.from("Photoshop 3.0\0"),
    Buffer.from("8BIM"),
    Buffer.from([0x04, 0x04, 0, 0]),
    size,
    record,
    Buffer.alloc(record.length % 2),
  ]);
  const header = Buffer.from([0xff, 0xed, 0, 0]);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([
    jpeg.subarray(0, 2),
    header,
    payload,
    jpeg.subarray(2),
  ]);
}

describe("preparePhoto", () => {
  it.each([
    "jpeg",
    "png",
    "webp",
    "avif",
  ] as const)("turns %s into a JPEG at most 1200 pixels long", async (format) => {
    const out = await preparePhoto(
      await canvas(2400, 1600)
        // Encoding AVIF is slow by default, and isn't what's tested here.
        .toFormat(format, format === "avif" ? { effort: 0 } : {})
        .toBuffer(),
    );
    expect(await sharp(out).metadata()).toMatchObject({
      format: "jpeg",
      width: 1200,
      height: 800,
      space: "srgb",
    });
  });

  it("never enlarges a small photo", async () => {
    const out = await preparePhoto(await smallJpeg());
    expect(await sharp(out).metadata()).toMatchObject({
      width: 40,
      height: 30,
    });
  });

  it("turns a sideways phone photo upright and drops its metadata", async () => {
    // Stored 2000x1000, red on the left. Orientation 6 means "turn clockwise
    // to view", so upright is 1000x2000 with red on top.
    const red = await sharp({
      create: { width: 1000, height: 1000, channels: 3, background: "red" },
    })
      .png()
      .toBuffer();
    const input = withIptc(
      await sharp({
        create: { width: 2000, height: 1000, channels: 3, background: "blue" },
      })
        .composite([{ input: red, left: 0, top: 0 }])
        .withExif({
          IFD3: {
            GPSLatitudeRef: "N",
            GPSLatitude: "40/1 40/1 0/1",
            GPSLongitudeRef: "W",
            GPSLongitude: "73/1 57/1 0/1",
          },
        })
        .withXmp(
          '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>',
        )
        .withMetadata({ orientation: 6 })
        .jpeg()
        .toBuffer(),
    );
    const before = await sharp(input).metadata();
    expect(before.orientation).toBe(6);
    // 0x8825 is the tag that points at the GPS block.
    expect(
      before.exif?.includes(Buffer.from([0x88, 0x25])) ||
        before.exif?.includes(Buffer.from([0x25, 0x88])),
    ).toBe(true);
    expect(before.xmp).toBeDefined();
    expect(before.iptc).toBeDefined();

    const out = await preparePhoto(input);
    const after = await sharp(out).metadata();
    expect(after).toMatchObject({ width: 600, height: 1200 });
    expect(after.orientation).toBeUndefined();
    expect(after.exif).toBeUndefined();
    expect(after.xmp).toBeUndefined();
    expect(after.iptc).toBeUndefined();
    expect(after.icc).toBeUndefined();

    const { data, info } = await sharp(out)
      .raw()
      .toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number) => {
      const i = (y * info.width + x) * info.channels;
      return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0] as const;
    };
    const [topRed, , topBlue] = at(300, 100);
    const [bottomRed, , bottomBlue] = at(300, 1100);
    expect(topRed).toBeGreaterThan(200);
    expect(topBlue).toBeLessThan(50);
    expect(bottomRed).toBeLessThan(50);
    expect(bottomBlue).toBeGreaterThan(200);
  });

  it("puts transparent areas on white", async () => {
    const clear = await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer();
    const { data } = await sharp(await preparePhoto(clear))
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(Math.min(...data)).toBeGreaterThan(250);
  });

  it("uses the first frame of an animated WebP", async () => {
    const frame = (background: string) =>
      sharp({ create: { width: 30, height: 20, channels: 3, background } })
        .png()
        .toBuffer();
    const animated = await sharp([await frame("red"), await frame("blue")], {
      join: { animated: true },
    })
      .webp({ loop: 0, delay: [100, 100] })
      .toBuffer();
    expect((await sharp(animated).metadata()).pages).toBe(2);
    const out = await preparePhoto(animated);
    expect(await sharp(out).metadata()).toMatchObject({
      width: 30,
      height: 20,
    });
    const { dominant } = await sharp(out).stats();
    expect(dominant.r).toBeGreaterThan(200);
    expect(dominant.b).toBeLessThan(50);
  });
});

describe("savePhoto refuses what isn't a photo", () => {
  const cases: [string, () => Promise<Uint8Array> | Uint8Array][] = [
    ["a text file", () => Buffer.from("just some text, named photo.jpg")],
    [
      "an SVG",
      () =>
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><rect width="50" height="50"/></svg>',
        ),
    ],
    ["a GIF", () => canvas(20, 20).gif().toBuffer()],
    ["a TIFF", () => canvas(20, 20).tiff().toBuffer()],
    ["a PDF", () => Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF")],
    ["an empty file", () => new Uint8Array()],
    [
      "a small file over 50 megapixels",
      async () => {
        const big = await canvas(8000, 6300).png().toBuffer();
        expect(big.length).toBeLessThan(MAX_PHOTO_BYTES);
        return big;
      },
    ],
    [
      "a cut-off JPEG",
      async () => {
        const whole = await canvas(800, 800).jpeg().toBuffer();
        return whole.subarray(0, whole.length / 2);
      },
    ],
    [
      "more than 4 MB",
      async () =>
        Buffer.concat([await smallJpeg(), Buffer.alloc(MAX_PHOTO_BYTES)]),
    ],
  ];
  it.each(cases)("%s", async (_name, input) => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    await expect(
      savePhoto(t.db, store, userId, await input()),
    ).rejects.toMatchObject(UNREADABLE);
    expect(store.files.size).toBe(0);
    expect(await keyOf(userId)).toBeNull();
    // An ordinary bad file isn't worth a log line.
    expect(logged).not.toHaveBeenCalled();
  });

  it.each(["png", "avif"] as const)("a cut-off %s", async (format) => {
    const whole = await canvas(800, 800).toFormat(format).toBuffer();
    await expect(
      preparePhoto(whole.subarray(0, whole.length - 60)),
    ).rejects.toMatchObject(UNREADABLE);
    expect(logged).not.toHaveBeenCalled();
  });

  it.each([
    ["a timeout", new Error("timeout: 42% complete"), "Error"],
    ["a broken install", new TypeError("secret detail"), "TypeError"],
  ])("but logs the class of %s", async (_name, error, className) => {
    const input = await smallJpeg();
    const decode = vi
      .spyOn(sharp.prototype, "toBuffer")
      .mockRejectedValueOnce(error);
    await expect(preparePhoto(input)).rejects.toMatchObject(UNREADABLE);
    decode.mockRestore();
    expect(logged.mock.calls).toEqual([[`Photo decode failed (${className})`]]);
  });
});

describe("savePhoto", () => {
  it("stores only the re-encoded photo, under a key that names nobody", async () => {
    const { userId, clerkUserId } = await person();
    const store = memoryPhotoStore();
    const input = await canvas(40, 30).png().toBuffer();
    await savePhoto(t.db, store, userId, input);
    const key = await keyOf(userId);
    expect(key).toMatch(/^photos\/[0-9a-f-]{36}\.jpg$/);
    expect(key).not.toContain(userId);
    expect(key).not.toContain(clerkUserId);
    expect([...store.files.keys()]).toEqual([key]);
    const [file] = store.files.values();
    expect((await sharp(file).metadata()).format).toBe("jpeg");
  });

  it("replaces the photo and deletes the old file", async () => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    await savePhoto(t.db, store, userId, await smallJpeg());
    const first = await keyOf(userId);
    await savePhoto(t.db, store, userId, await smallJpeg());
    const second = await keyOf(userId);
    expect(second).not.toBe(first);
    expect([...store.files.keys()]).toEqual([second]);
  });

  it("leaves one file after two uploads at once", async () => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    const input = await smallJpeg();
    await Promise.all([
      savePhoto(t.db, store, userId, input),
      savePhoto(t.db, store, userId, input),
    ]);
    expect([...store.files.keys()]).toEqual([await keyOf(userId)]);
  });

  it("still succeeds when the old file can't be deleted", async () => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    await savePhoto(t.db, store, userId, await smallJpeg());
    const first = await keyOf(userId);
    store.fail.delete = true;
    await savePhoto(t.db, store, userId, await smallJpeg());
    expect(await keyOf(userId)).not.toBe(first);
    expect(logged).toHaveBeenCalledOnce();
  });

  it("deletes the new file and keeps the old one when the database fails", async () => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    await savePhoto(t.db, store, userId, await smallJpeg());
    const first = await keyOf(userId);
    const broken = Object.create(t.db, {
      transaction: {
        value: () => Promise.reject(new Error("database is down")),
      },
    }) as Db;
    await expect(
      savePhoto(broken, store, userId, await smallJpeg()),
    ).rejects.toThrow("database is down");
    expect([...store.files.keys()]).toEqual([first]);
    expect(await keyOf(userId)).toBe(first);
  });

  const blocked = [
    ["suspended", { status: "suspended" }],
    ["ineligible", { status: "ineligible" }],
    ["deleted", { status: "deleted" }],
    ["without a confirmed age", { birthDate: null }],
    ["without a zip", { zip: null }],
  ] as const;

  it.each(
    blocked,
  )("uploads nothing for an account that is %s", async (_name, change) => {
    const { userId } = await person();
    await t.db.update(profiles).set(change).where(eq(profiles.userId, userId));
    const store = memoryPhotoStore();
    const put = vi.spyOn(store, "put");
    await expect(
      savePhoto(t.db, store, userId, await smallJpeg()),
    ).rejects.toMatchObject({ error: "conflict" });
    expect(put).not.toHaveBeenCalled();
    expect(await keyOf(userId)).toBeNull();
  });

  it.each(
    blocked,
  )("keeps only the old file when the account becomes %s during the upload", async (_name, change) => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    await savePhoto(t.db, store, userId, await smallJpeg());
    const first = await keyOf(userId);
    const changedMidway = {
      ...store,
      put: async (key: string, jpeg: Buffer) => {
        await store.put(key, jpeg);
        await t.db
          .update(profiles)
          .set(change)
          .where(eq(profiles.userId, userId));
      },
    };
    await expect(
      savePhoto(t.db, changedMidway, userId, await smallJpeg()),
    ).rejects.toMatchObject({ error: "conflict" });
    expect([...store.files.keys()]).toEqual([first]);
    expect(await keyOf(userId)).toBe(first);
  });

  it("leaves no file when the account is deleted during the upload", async () => {
    const { userId, clerkUserId } = await person();
    const store = memoryPhotoStore();
    await savePhoto(t.db, store, userId, await smallJpeg());
    const erasedMidway = {
      ...store,
      put: async (key: string, jpeg: Buffer) => {
        await store.put(key, jpeg);
        await eraseAccount(t.db, clerkUserId, store);
      },
    };
    await expect(
      savePhoto(t.db, erasedMidway, userId, await smallJpeg()),
    ).rejects.toMatchObject({ error: "conflict" });
    expect(store.files.size).toBe(0);
    expect(await keyOf(userId)).toBeNull();
  });

  it("says uploads aren't available when storage fails, without the key", async () => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    store.fail.put = true;
    const err = await savePhoto(t.db, store, userId, await smallJpeg()).catch(
      (e) => e,
    );
    expect(err).toMatchObject(UNAVAILABLE);
    expect(err.cause).toBeUndefined();
    expect(await keyOf(userId)).toBeNull();
  });

  it("cleans up when an upload arrived but reported a failure", async () => {
    const { userId } = await person();
    const store = memoryPhotoStore();
    const timesOut = {
      ...store,
      put: async (key: string, jpeg: Buffer) => {
        await store.put(key, jpeg);
        throw new Error("timed out");
      },
    };
    await expect(
      savePhoto(t.db, timesOut, userId, await smallJpeg()),
    ).rejects.toMatchObject(UNAVAILABLE);
    expect(store.files.size).toBe(0);
  });
});

describe("photoStore", () => {
  const key = "photos/a.jpg";

  it("uploads privately under the exact key", async () => {
    await photoStore().put(key, Buffer.from("x"));
    expect(blob.put).toHaveBeenCalledWith(
      key,
      Buffer.from("x"),
      expect.objectContaining({
        access: "private",
        contentType: "image/jpeg",
        addRandomSuffix: false,
      }),
    );
  });

  it("reads privately, with null for a missing file", async () => {
    blob.get.mockResolvedValueOnce({
      statusCode: 200,
      stream: new Blob(["x"]).stream(),
    });
    expect(await new Response(await photoStore().get(key)).text()).toBe("x");
    // Uncached, so a deleted photo can't be served from the CDN.
    expect(blob.get).toHaveBeenCalledWith(
      key,
      expect.objectContaining({ access: "private", useCache: false }),
    );
    blob.get.mockResolvedValueOnce(null);
    expect(await photoStore().get(key)).toBeNull();
  });

  it("has the whole file before returning, so a slow viewer isn't cut off", async () => {
    let source: ReadableStreamDefaultController<Uint8Array> | undefined;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        source = controller;
        controller.enqueue(Buffer.from("half "));
      },
    });
    blob.get.mockResolvedValueOnce({ statusCode: 200, stream });
    let returned = false;
    const getting = photoStore()
      .get(key)
      .then((file) => {
        returned = true;
        return file;
      });
    await new Promise((r) => setTimeout(r, 20));
    expect(returned).toBe(false);
    source?.enqueue(Buffer.from("done"));
    source?.close();
    expect(await new Response(await getting).text()).toBe("half done");
  });

  it("treats deleting a missing file as done, but not other failures", async () => {
    blob.del.mockRejectedValueOnce(new BlobNotFoundError());
    await photoStore().delete(key);
    blob.del.mockRejectedValueOnce(new Error("down"));
    await expect(photoStore().delete(key)).rejects.toThrow("down");
  });
});

describe("submitPhoto", () => {
  async function signIn() {
    const { userId } = await person();
    getViewer.mockResolvedValue(await profileOf(userId));
    return userId;
  }

  it("saves during onboarding, whatever the file claims to be", async () => {
    const userId = await signIn();
    const photo = new File(
      [new Uint8Array(await smallJpeg())],
      "../evil name.svg",
      { type: "image/svg+xml" },
    );
    expect(await submitPhoto({ photo })).toMatchObject({ ok: true });
    const key = await keyOf(userId);
    expect(key).toMatch(/^photos\/[0-9a-f-]{36}\.jpg$/);
    expect(blob.put.mock.calls[0]?.[0]).toBe(key);
  });

  it("refuses someone who hasn't confirmed their age", async () => {
    const userId = await signIn();
    await t.db
      .update(profiles)
      .set({ birthDate: null })
      .where(eq(profiles.userId, userId));
    const photo = new File([new Uint8Array(await smallJpeg())], "a.jpg");
    expect(await submitPhoto({ photo })).toMatchObject({
      ok: false,
      error: "conflict",
    });
    expect(blob.put).not.toHaveBeenCalled();
  });

  it.each([
    ["not a file", "photo.jpg", /choose a photo/i],
    ["empty", new File([], "a.jpg"), /choose a photo/i],
    [
      "too big",
      new File([new Uint8Array(4 * 1024 * 1024 + 1)], "a.jpg"),
      /4 MB/,
    ],
  ])("refuses a photo that is %s", async (_name, photo, message) => {
    await signIn();
    const result = await submitPhoto({ photo: photo as File });
    if (result.ok) throw new Error("expected a refusal");
    expect(result.error).toBe("invalid_input");
    expect(failureMessage(result, "photo")).toMatch(message);
    expect(blob.put).not.toHaveBeenCalled();
  });

  it("returns a friendly message without a Blob store", async () => {
    await signIn();
    blob.put.mockRejectedValue(new Error("No blob credentials found."));
    blob.del.mockRejectedValue(new Error("No blob credentials found."));
    const photo = new File([new Uint8Array(await smallJpeg())], "a.jpg");
    const result = await submitPhoto({ photo });
    expect(result).toEqual({ ok: false, ...UNAVAILABLE });
    if (result.ok) throw new Error("expected a refusal");
    expect(failureMessage(result, "photo")).toBe(UNAVAILABLE.message);
  });
});

describe("GET /onboarding/photo", () => {
  const withPhoto = async () => {
    const { userId } = await person();
    await savePhoto(t.db, memoryPhotoStore(), userId, await smallJpeg());
    return profileOf(userId);
  };

  it("sends owners their photo, uncached", async () => {
    const viewer = await withPhoto();
    getViewer.mockResolvedValue(viewer);
    blob.get.mockResolvedValue({
      statusCode: 200,
      stream: new Blob(["jpeg bytes"]).stream(),
    });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("jpeg bytes");
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(blob.get.mock.calls[0]?.[0]).toBe(viewer.photoBlobKey);
  });

  it("is 404 when signed out, without a photo, or not active", async () => {
    const viewer = await withPhoto();
    for (const v of [
      null,
      { ...viewer, photoBlobKey: null },
      { ...viewer, status: "suspended" },
      { ...viewer, status: "deleted" },
    ]) {
      getViewer.mockResolvedValue(v);
      const res = await GET();
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(blob.get).not.toHaveBeenCalled();
  });

  it("is 404 when the file is missing and 503 when storage fails", async () => {
    getViewer.mockResolvedValue(await withPhoto());
    blob.get.mockResolvedValueOnce(null);
    expect((await GET()).status).toBe(404);
    blob.get.mockRejectedValueOnce(new Error("down: photos/a.jpg"));
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.text()).toBe("");
  });
});
