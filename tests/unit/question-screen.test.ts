import { describe, expect, it } from "vitest";
import {
  createDraftStore,
  draftKey,
  draftToKeep,
} from "~/app/onboarding/questions/[position]/drafts";
import {
  adviceToShow,
  backPath,
  filterLibrary,
  isOwnWriting,
  mixCategories,
  nextPaths,
  parsePosition,
  usedLibraryIds,
} from "~/app/onboarding/questions/[position]/logic";
import {
  blockReason,
  questionLength,
  sameQuestion,
} from "~/lib/question-rules";

const item = (id: string, category: string, depth: number, text: string) => ({
  id,
  category,
  depth,
  text,
});
const LIB = [
  item("a", "craft", 1, "What did you last make by hand?"),
  item("b", "craft", 3, "What work would you do unpaid?"),
  item("c", "values", 1, "What's a rule you always follow?"),
  item("d", "values", 2, "What did you change your mind about?"),
];

describe("parsePosition", () => {
  it("accepts only the exact strings 1 to 7", () => {
    expect(["1", "2", "3", "4", "5", "6", "7"].map(parsePosition)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    for (const bad of [
      "0",
      "8",
      "01",
      "abc",
      "",
      "1.0",
      " 1",
      "1\n",
      "-1",
      "1e0",
      "１",
    ]) {
      expect(parsePosition(bad)).toBeNull();
    }
  });
});

describe("where the buttons go", () => {
  it("goes back one question, or to the zip step from the first", () => {
    expect(backPath(1)).toBe("/onboarding/location");
    expect(backPath(4)).toBe("/onboarding/questions/3");
  });

  it("moves to the next question while some are missing", () => {
    expect(nextPaths(2, [1, 2, 3])).toEqual({
      changed: "/onboarding/questions/3",
      unchanged: "/onboarding/questions/3",
    });
  });

  it("lets onboarding pick the page after question 7", () => {
    expect(nextPaths(7, [1, 2, 3, 4, 5, 6])).toEqual({
      changed: "/onboarding",
      unchanged: "/onboarding",
    });
  });

  it("with all seven saved, finishes after an edit but steps through a review", () => {
    expect(nextPaths(2, [1, 2, 3, 4, 5, 6, 7])).toEqual({
      changed: "/onboarding",
      unchanged: "/onboarding/questions/3",
    });
  });
});

describe("question length", () => {
  it("counts code points of the normalised text, like the server", () => {
    expect(questionLength("  What’s \n\n up?  ")).toBe(10);
    expect(questionLength("😀".repeat(200))).toBe(200);
    expect(blockReason("😀".repeat(200))).toBeNull();
    expect(blockReason("😀".repeat(201))).toBe("too_long");
  });
});

describe("sameQuestion", () => {
  it("ignores only what normalising removes", () => {
    expect(
      sameQuestion(" What’s  new\nwith you? ", "What's new with you?"),
    ).toBe(true);
    expect(sameQuestion("What's new with you", "What's new with you?")).toBe(
      false,
    );
  });
});

describe("adviceToShow", () => {
  it("stays quiet under 10 characters", () => {
    expect(adviceToShow("Do you")).toBeNull();
    expect(adviceToShow("   Do you       ")).toBeNull();
    expect(adviceToShow("Do you like to read?")?.kind).toBe("closed");
  });
});

describe("library", () => {
  it("filters by category and depth, alone or together", () => {
    const ids = (c: string | null, d: number | null) =>
      filterLibrary(LIB, [], c, d).map((q) => q.id);
    expect(ids(null, null)).toEqual(["a", "b", "c", "d"]);
    expect(ids("values", null)).toEqual(["c", "d"]);
    expect(ids(null, 1)).toEqual(["a", "c"]);
    expect(ids("values", 2)).toEqual(["d"]);
    expect(ids("craft", 2)).toEqual([]);
  });

  it("hides used questions, by id or by matching text", () => {
    const used = usedLibraryIds(LIB, [
      { text: "Something I rewrote completely?", libraryId: "a" },
      { text: "what’s a rule you ALWAYS follow", libraryId: null },
    ]);
    expect(used).toEqual(["a", "c"]);
    expect(filterLibrary(LIB, used, null, null).map((q) => q.id)).toEqual([
      "b",
      "d",
    ]);
  });

  it("mixes categories so the first few ideas vary", () => {
    expect(mixCategories(LIB).map((q) => q.id)).toEqual(["a", "c", "b", "d"]);
    expect(mixCategories([])).toEqual([]);
  });

  it("knows the person's own writing from an untouched idea", () => {
    expect(isOwnWriting("", LIB)).toBe(false);
    expect(isOwnWriting("  \n ", LIB)).toBe(false);
    expect(isOwnWriting("What's a rule you always follow?", LIB)).toBe(false);
    expect(isOwnWriting("What's a rule you always follow at work?", LIB)).toBe(
      true,
    );
  });
});

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("drafts", () => {
  it("keys drafts by person and position", () => {
    expect(draftKey("u1", 3)).toBe("fq:draft:u1:3");
    expect(draftKey("u2", 3)).not.toBe(draftKey("u1", 3));
  });

  it("keeps text and library id across stores, and clears both", () => {
    const storage = fakeStorage();
    createDraftStore(() => storage).save("k", { text: "Hi", libraryId: "a" });
    const later = createDraftStore(() => storage);
    expect(later.load("k")).toEqual({ text: "Hi", libraryId: "a" });
    later.clear("k");
    expect(later.load("k")).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("ignores damaged drafts", () => {
    const storage = fakeStorage();
    const store = createDraftStore(() => storage);
    for (const bad of ["{", "null", "3", '"x"', "{}", '{"text":5}']) {
      storage.data.set("k", bad);
      expect(store.load("k")).toBeNull();
    }
    storage.data.set("k", '{"text":"Hi","libraryId":7}');
    expect(store.load("k")).toEqual({ text: "Hi", libraryId: null });
  });

  it("holds drafts in memory when storage is blocked", () => {
    const store = createDraftStore(() => {
      throw new Error("SecurityError");
    });
    expect(store.load("k")).toBeNull();
    store.save("k", { text: "Hi", libraryId: null });
    expect(store.load("k")).toEqual({ text: "Hi", libraryId: null });
    store.clear("k");
    expect(store.load("k")).toBeNull();
  });

  it("prefers the newest text when storage fills up, then recovers", () => {
    const storage = fakeStorage();
    let full = false;
    const store = createDraftStore(() => ({
      ...storage,
      setItem: (k: string, v: string) => {
        if (full) throw new Error("QuotaExceededError");
        storage.setItem(k, v);
      },
    }));
    store.save("k", { text: "one", libraryId: null });
    full = true;
    store.save("k", { text: "two", libraryId: null });
    expect(store.load("k")?.text).toBe("two");
    full = false;
    store.save("k", { text: "three", libraryId: null });
    expect(store.load("k")?.text).toBe("three");
  });

  it("drops a draft that is blank or matches the saved text", () => {
    const draft = (text: string) => ({ text, libraryId: null });
    expect(draftToKeep(draft("  "), "")).toBeNull();
    expect(draftToKeep(draft("  "), "Saved question?")).toBeNull();
    expect(
      draftToKeep(draft(" Saved  question? "), "Saved question?"),
    ).toBeNull();
    expect(draftToKeep(draft("New"), "Saved question?")).toEqual(draft("New"));
  });
});
