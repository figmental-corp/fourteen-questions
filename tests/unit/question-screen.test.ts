import { describe, expect, it } from "vitest";
import {
  createDraftStore,
  draftKey,
  draftToKeep,
  initialDraft,
  replacesSaved,
} from "~/app/onboarding/_lib/drafts";
import {
  adviceToShow,
  backPath,
  filterLibrary,
  isOwnWriting,
  mixCategories,
  nextPath,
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

  it("goes to the next question, then lets onboarding pick after the last", () => {
    expect([1, 2, 6].map(nextPath)).toEqual([
      "/onboarding/questions/2",
      "/onboarding/questions/3",
      "/onboarding/questions/7",
    ]);
    expect(nextPath(7)).toBe("/onboarding");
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
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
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
    later.clear("k", { text: "Hi", libraryId: "a" });
    expect(later.load("k")).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("ignores damaged drafts", () => {
    const storage = fakeStorage();
    const store = createDraftStore(() => storage);
    const savedAt = Date.now();
    for (const bad of [
      "{",
      "null",
      "3",
      '"x"',
      "{}",
      JSON.stringify({ text: 5, savedAt }),
      JSON.stringify({ text: "No time" }),
      JSON.stringify({ text: "Bad time", savedAt: "today" }),
    ]) {
      storage.data.set("k", bad);
      expect(store.load("k")).toBeNull();
    }
    storage.data.set(
      "k",
      JSON.stringify({ text: "Hi", libraryId: 7, savedAt }),
    );
    expect(store.load("k")).toEqual({ text: "Hi", libraryId: null });
  });

  it("holds drafts in memory when storage is blocked", () => {
    const store = createDraftStore(() => {
      throw new Error("SecurityError");
    });
    expect(store.load("k")).toBeNull();
    store.save("k", { text: "Hi", libraryId: null });
    expect(store.load("k")).toEqual({ text: "Hi", libraryId: null });
    store.clear("k", { text: "Hi", libraryId: null });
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

  it("clears only the draft it is given, so another tab's newer text stays", () => {
    const storage = fakeStorage();
    const tabA = createDraftStore(() => storage);
    const tabB = createDraftStore(() => storage);
    const first = { text: "First version", libraryId: null };
    const newer = { text: "Newer from tab B", libraryId: null };

    tabA.save("k", first);
    expect(tabB.load("k")).toEqual(first);
    tabB.save("k", newer);
    tabA.clear("k", first);
    expect(tabB.load("k")).toEqual(newer);
    expect(tabA.load("k")).toEqual(newer);

    tabB.clear("k", newer);
    expect(tabA.load("k")).toBeNull();
  });

  it("leaves another tab's draft when this tab never had one", () => {
    const storage = fakeStorage();
    const tabA = createDraftStore(() => storage);
    const tabB = createDraftStore(() => storage);
    expect(tabA.load("k")).toBeNull();
    tabB.save("k", { text: "From tab B", libraryId: null });
    tabA.clear("k", { text: "Saved question?", libraryId: null });
    expect(tabB.load("k")?.text).toBe("From tab B");
  });

  it("clearing text held in memory also clears the older copy it replaced", () => {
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
    store.save("k", { text: "three", libraryId: null });
    store.clear("k", { text: "three", libraryId: null });
    expect(store.load("k")).toBeNull();
  });

  describe("tidying up", () => {
    const DAY = 24 * 60 * 60 * 1000;
    const draft = { text: "Hi", libraryId: null };

    it("ignores drafts older than 30 days, and removes them", () => {
      const storage = fakeStorage();
      let now = Date.parse("2027-01-01T20:00:00Z");
      const store = createDraftStore(
        () => storage,
        () => now,
      );
      const [old, recent] = [draftKey("u1", 1), draftKey("u1", 2)];
      store.save(old, draft);
      now += DAY;
      store.save(recent, draft);
      now += 29 * DAY;
      store.tidy("u1");
      expect(store.load(old)).toEqual(draft);

      now += 1;
      expect(store.load(old)).toBeNull();
      store.tidy("u1");
      expect([...storage.data.keys()]).toEqual([recent]);
      expect(store.load(recent)).toEqual(draft);
    });

    it("removes other people's drafts and ones it can't read, nothing else", () => {
      const storage = fakeStorage();
      const store = createDraftStore(() => storage);
      for (const key of [
        draftKey("u2", 1),
        draftKey("u2", 2),
        draftKey("u1", 1),
        draftKey("u10", 1),
      ]) {
        store.save(key, draft);
      }
      storage.data.set(draftKey("u1", 2), '{"text":"No time"}');
      storage.data.set("theme", "dark");
      store.tidy("u1");
      expect([...storage.data.keys()]).toEqual([draftKey("u1", 1), "theme"]);
    });

    it("also forgets other people's drafts held in memory", () => {
      const store = createDraftStore(() => {
        throw new Error("SecurityError");
      });
      store.save(draftKey("u1", 1), draft);
      store.save(draftKey("u2", 1), draft);
      store.tidy("u1");
      expect(store.load(draftKey("u1", 1))).toEqual(draft);
      expect(store.load(draftKey("u2", 1))).toBeNull();
    });
  });

  it("forgets everything about one quest or card, and nothing else", () => {
    const held = new Map<string, string>();
    const storage = {
      getItem: (k: string) => held.get(k) ?? null,
      setItem: (k: string, v: string) => void held.set(k, v),
      removeItem: (k: string) => void held.delete(k),
      key: (i: number) => [...held.keys()][i] ?? null,
      get length() {
        return held.size;
      },
    };
    const store = createDraftStore(() => storage);
    const slots = ["answer:q1:2", "reply:q1:1", "reply:q2:1", "card:d.1", 1];
    for (const slot of [...slots, "card:d.12"]) {
      store.save(draftKey("me", slot), { text: "hi", libraryId: null });
    }
    store.forget("me", "q1");
    store.forget("me", "d.1");
    expect([...held.keys()]).toEqual(
      ["reply:q2:1", 1, "card:d.12"].map((slot) => draftKey("me", slot)),
    );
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

  describe("what the box starts with", () => {
    const saved = { text: "Saved question?", libraryId: "a" };
    const empty = { text: "", libraryId: null };
    const stored = { text: "Stored draft", libraryId: "b" };

    it("uses a stored draft when nothing was typed yet", () => {
      expect(initialDraft(saved, stored, saved.text)).toEqual(stored);
      expect(initialDraft(empty, stored, "")).toEqual(stored);
      expect(initialDraft(empty, stored, "  ")).toEqual(stored);
    });

    it("lets text typed before hydration win over a stored draft", () => {
      expect(initialDraft(empty, stored, "Just typed")).toEqual({
        text: "Just typed",
        libraryId: null,
      });
      expect(initialDraft(saved, null, "Saved question, edited?")).toEqual({
        text: "Saved question, edited?",
        libraryId: "a",
      });
    });

    it("knows when a stored draft took the place of saved text", () => {
      const shown = (from: typeof saved | typeof empty, typed = from.text) =>
        replacesSaved(from, stored, initialDraft(from, stored, typed));
      expect(shown(saved)).toBe(true);
      expect(shown(empty)).toBe(false);
      expect(shown(saved, "Just typed")).toBe(false);
      expect(replacesSaved(saved, null, saved)).toBe(false);
      const same = { ...stored, text: "Saved  question?" };
      expect(
        replacesSaved(saved, same, initialDraft(saved, same, saved.text)),
      ).toBe(false);
    });

    it("falls back to the saved text", () => {
      expect(initialDraft(saved, null, saved.text)).toEqual(saved);
      expect(
        initialDraft(saved, { text: " ", libraryId: null }, saved.text),
      ).toEqual(saved);
      expect(
        initialDraft(
          saved,
          { ...stored, text: "Saved  question?" },
          saved.text,
        ),
      ).toEqual(saved);
    });
  });
});
