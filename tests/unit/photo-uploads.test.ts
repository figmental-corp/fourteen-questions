import { describe, expect, it, vi } from "vitest";
import {
  createPhotoUploads,
  IDLE,
} from "~/app/onboarding/profile/photo-uploads";
import { PHOTO_TOO_BIG_MESSAGE, PHOTO_UNREADABLE_MESSAGE } from "~/lib/photo";

type Result = { ok: true; data: undefined } | { ok: false; error: "conflict" };
const OK: Result = { ok: true, data: undefined };

const photo = (name: string) => new File([name], name);

/** Uploads that finish only when the test says so, in the order sent. */
function setup(shrink = async (file: File): Promise<File | null> => file) {
  const sent: {
    name: string;
    finish: (result: Result) => void;
    fail: () => void;
  }[] = [];
  const uploads = createPhotoUploads({
    shrink,
    submit: ({ photo }) =>
      new Promise((resolve, reject) => {
        sent.push({
          name: photo.name,
          finish: resolve,
          fail: () => reject(new Error("offline")),
        });
      }),
  });
  const open = (userId = "u1") => {
    const onChange = vi.fn();
    return { onChange, close: uploads.subscribe(userId, onChange) };
  };
  const sentCount = (n: number) =>
    vi.waitFor(() => expect(sent).toHaveLength(n));
  return { uploads, sent, open, sentCount };
}

describe("photo uploads", () => {
  it("shows the photo being sent, then keeps showing it once saved", async () => {
    const { uploads, sent, open, sentCount } = setup();
    const { onChange } = open();
    const a = photo("a");
    const done = uploads.choose("u1", a);
    expect(uploads.get("u1").uploading).toBe(true);
    await sentCount(1);
    expect(uploads.get("u1").file).toBe(a);
    sent[0].finish(OK);
    await done;
    expect(uploads.get("u1")).toEqual({
      uploading: false,
      saved: true,
      file: a,
      outcome: { kind: "saved" },
    });
    expect(onChange).toHaveBeenCalled();
  });

  it("keeps an upload going when the form goes away, for the next form to show", async () => {
    const { uploads, sent, open, sentCount } = setup();
    const first = open();
    const a = photo("a");
    const done = uploads.choose("u1", a);
    await sentCount(1);
    first.close();
    const second = open();
    expect(uploads.get("u1")).toMatchObject({ uploading: true, file: a });
    sent[0].finish(OK);
    await done;
    expect(second.onChange).toHaveBeenCalled();
    expect(uploads.get("u1")).toMatchObject({
      uploading: false,
      saved: true,
      file: a,
    });
  });

  it("never sends two at once, so the last one sent is the one saved", async () => {
    const { uploads, sent, open, sentCount } = setup();
    const first = open();
    const done = uploads.choose("u1", photo("a"));
    await sentCount(1);
    first.close();
    open();
    await uploads.choose("u1", photo("b"));
    expect(sent.map((s) => s.name)).toEqual(["a"]);
    sent[0].finish(OK);
    await done;

    const again = uploads.choose("u1", photo("c"));
    await sentCount(2);
    sent[1].finish(OK);
    await again;
    expect(sent.map((s) => s.name)).toEqual(["a", "c"]);
    expect(uploads.get("u1").file?.name).toBe("c");
  });

  it("is busy while still shrinking, before anything is sent", async () => {
    let shrunk = (_: File | null) => {};
    const shrink = vi.fn(
      () =>
        new Promise<File | null>((resolve) => {
          shrunk = resolve;
        }),
    );
    const { uploads, open } = setup(shrink);
    open();
    const done = uploads.choose("u1", photo("a"));
    await uploads.choose("u1", photo("b"));
    expect(shrink).toHaveBeenCalledTimes(1);
    shrunk(null);
    await done;
    expect(uploads.get("u1").uploading).toBe(false);
  });

  it("remembers a save that finished while no form was open, but not the picture", async () => {
    const { uploads, sent, open, sentCount } = setup();
    const { close } = open();
    const done = uploads.choose("u1", photo("a"));
    await sentCount(1);
    close();
    sent[0].finish(OK);
    await done;
    expect(uploads.get("u1")).toMatchObject({ saved: true, file: null });
  });

  it("shows a failure that happened while away once, to the next form", async () => {
    const { uploads, sent, open, sentCount } = setup();
    open().close();
    const done = uploads.choose("u1", photo("a"));
    await sentCount(1);
    sent[0].fail();
    await done;
    const { close } = open();
    expect(uploads.get("u1").outcome).toMatchObject({ kind: "error" });
    close();
    expect(uploads.get("u1")).toBe(IDLE);
  });

  it("drops the picture when the last form goes away", async () => {
    const { uploads, sent, open, sentCount } = setup();
    const [one, two] = [open(), open()];
    const done = uploads.choose("u1", photo("a"));
    await sentCount(1);
    sent[0].finish(OK);
    await done;
    one.close();
    expect(uploads.get("u1").file).not.toBeNull();
    two.close();
    expect(uploads.get("u1")).toEqual({ ...IDLE, saved: true });
  });

  it("goes back to the last saved photo when a replacement fails", async () => {
    const { uploads, sent, open, sentCount } = setup();
    open();
    const a = photo("a");
    const first = uploads.choose("u1", a);
    await sentCount(1);
    sent[0].finish(OK);
    await first;
    const second = uploads.choose("u1", photo("b"));
    await sentCount(2);
    expect(uploads.get("u1").file?.name).toBe("b");
    sent[1].fail();
    await second;
    expect(uploads.get("u1")).toMatchObject({
      uploading: false,
      saved: true,
      file: a,
      outcome: { kind: "error" },
    });
  });

  it("keeps two people in the same tab apart", async () => {
    const { uploads, sent, open, sentCount } = setup();
    open("u1");
    const theirs = open("u2");
    const first = uploads.choose("u1", photo("a"));
    await sentCount(1);
    expect(uploads.get("u2")).toBe(IDLE);
    const second = uploads.choose("u2", photo("b"));
    await sentCount(2);
    theirs.onChange.mockClear();
    sent[0].finish(OK);
    await first;
    expect(uploads.get("u2")).toMatchObject({ uploading: true, saved: false });
    expect(theirs.onChange).not.toHaveBeenCalled();
    sent[1].finish({ ok: false, error: "conflict" });
    await second;
    expect(uploads.get("u2")).toMatchObject({
      saved: false,
      outcome: { kind: "step-missing" },
    });
  });

  it("sends nothing it can't read or that is too big", async () => {
    const unreadable = setup(async () => null);
    unreadable.open();
    await unreadable.uploads.choose("u1", photo("a"));
    expect(unreadable.uploads.get("u1").outcome).toEqual({
      kind: "error",
      message: PHOTO_UNREADABLE_MESSAGE,
    });
    const big = setup(
      async () => new File([new Uint8Array(4 * 1024 * 1024 + 1)], "big"),
    );
    big.open();
    await big.uploads.choose("u1", photo("a"));
    expect(big.uploads.get("u1").outcome).toEqual({
      kind: "error",
      message: PHOTO_TOO_BIG_MESSAGE,
    });
    expect([...unreadable.sent, ...big.sent]).toEqual([]);
  });
});
