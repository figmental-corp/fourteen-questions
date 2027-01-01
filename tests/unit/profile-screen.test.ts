import { describe, expect, it } from "vitest";
import {
  createDraftStore,
  draftKey,
  draftToKeep,
  initialDraft,
} from "~/app/onboarding/_lib/drafts";
import { tokenSaysOnboarded } from "~/app/onboarding/done/token";
import {
  bioLength,
  firstProblem,
  fitWithin,
  interestLabel,
  PHOTO_MISSING_MESSAGE,
  profileProblems,
  serverProblems,
  toggleInterest,
} from "~/app/onboarding/profile/logic";
import { BIO_MAX, cleanMultiline } from "~/lib/profile";

const filled = {
  firstName: "Sam",
  city: "Brooklyn",
  bio: "",
  pronouns: "",
  interests: [],
};

describe("profile problems", () => {
  it("finds none when the required fields and the photo are there", () => {
    expect(profileProblems(filled, true)).toEqual({});
    expect(firstProblem({})).toBeNull();
  });

  it("gives each field its own message", () => {
    expect(
      profileProblems(
        {
          ...filled,
          firstName: " ",
          city: "",
          bio: "x".repeat(BIO_MAX + 1),
          pronouns: "x".repeat(31),
        },
        false,
      ),
    ).toEqual({
      firstName: "Enter your first name.",
      city: "Enter your town or city.",
      photo: PHOTO_MISSING_MESSAGE,
      bio: "Keep your bio to 300 characters.",
      pronouns: "Keep pronouns to 30 characters.",
    });
  });

  it("starts with the problem highest on the screen", () => {
    expect(firstProblem({ pronouns: "p", photo: "x", city: "c" })).toBe("city");
    expect(firstProblem({ bio: "b", photo: "x" })).toBe("photo");
    expect(firstProblem({ pronouns: "p", interests: "i" })).toBe("interests");
    expect(firstProblem({ form: "f", bio: "b" })).toBe("bio");
    expect(firstProblem({ form: "f" })).toBe("form");
  });

  it("matches the server's errors to fields, including a single interest", () => {
    expect(
      serverProblems({
        "interests.2": ["Pick interests from the list."],
        city: ["First", "Second"],
        surprise: ["Ignored"],
      }),
    ).toEqual({ interests: "Pick interests from the list.", city: "First" });
    expect(serverProblems(undefined)).toEqual({});
  });
});

describe("bio length", () => {
  it("counts the text as it would be saved", () => {
    expect(bioLength("  a   b  \n\n\n\n c ")).toBe("a b\n\nc".length);
    expect(bioLength("👋")).toBe(1);
  });
});

describe("interests", () => {
  it("capitalizes labels", () => {
    expect(interestLabel("making things")).toBe("Making things");
  });

  it("turns one on and off without touching the others", () => {
    expect(toggleInterest(["food"], "coffee")).toEqual(["food", "coffee"]);
    expect(toggleInterest(["food", "coffee"], "food")).toEqual(["coffee"]);
  });
});

describe("fitWithin", () => {
  it("shrinks the longest side and keeps the shape", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("never enlarges", () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1600, 1600, 1600)).toEqual({ width: 1600, height: 1600 });
  });

  it("keeps at least one pixel on the short side", () => {
    expect(fitWithin(10_000, 1, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe("bio drafts", () => {
  const draft = (text: string) => ({ text, libraryId: null });

  it("has its own key, which tidying treats like the person's questions", () => {
    expect(draftKey("u1", "bio")).toBe("fq:draft:u1:bio");

    const data = new Map<string, string>();
    const store = createDraftStore(() => ({
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
      key: (i) => [...data.keys()][i] ?? null,
      get length() {
        return data.size;
      },
    }));
    store.save(draftKey("u1", "bio"), draft("Mine"));
    store.save(draftKey("u1", 1), draft("My question"));
    store.save(draftKey("u2", "bio"), draft("Theirs"));
    store.tidy("u1");
    expect([...data.keys()]).toEqual([
      draftKey("u1", "bio"),
      draftKey("u1", 1),
    ]);
  });

  it("keeps a change of line breaks, which a question would ignore", () => {
    const changed = draft("One\nTwo");
    expect(draftToKeep(changed, "One Two")).toBeNull();
    expect(draftToKeep(changed, "One Two", cleanMultiline)).toEqual(changed);
    expect(
      draftToKeep(draft("One  Two "), "One Two", cleanMultiline),
    ).toBeNull();
    expect(
      initialDraft(draft("One Two"), changed, "One Two", cleanMultiline),
    ).toBe(changed);
  });
});

describe("tokenSaysOnboarded", () => {
  const token = (claims: unknown) =>
    `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

  it("is true only when the claim is exactly true", () => {
    expect(tokenSaysOnboarded(token({ metadata: { onboarded: true } }))).toBe(
      true,
    );
    expect(tokenSaysOnboarded(token({ metadata: { onboarded: "true" } }))).toBe(
      false,
    );
    expect(tokenSaysOnboarded(token({ metadata: {} }))).toBe(false);
    expect(tokenSaysOnboarded(token({}))).toBe(false);
  });

  it("reads base64url, including text outside ASCII", () => {
    const claims = { metadata: { note: "ÿÿþ>>>???", onboarded: true } };
    expect(token(claims)).toMatch(/[-_]/);
    expect(tokenSaysOnboarded(token(claims))).toBe(true);
  });

  it("is false for a missing or damaged token", () => {
    for (const bad of [null, "", "nonsense", "a.%%%.c", "a.bnVsbA.c"]) {
      expect(tokenSaysOnboarded(bad)).toBe(false);
    }
  });
});
