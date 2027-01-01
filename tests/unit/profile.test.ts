import { describe, expect, it } from "vitest";
import {
  cleanLine,
  cleanMultiline,
  INTERESTS,
  profileSchema,
} from "~/lib/profile";

const ok = { firstName: "Sam", city: "Brooklyn" };
const parse = (over: Record<string, unknown>) =>
  profileSchema.safeParse({ ...ok, ...over });
const message = (over: Record<string, unknown>) => {
  const r = parse(over);
  return r.success ? null : r.error.issues[0]?.message;
};

describe("profileSchema names", () => {
  it.each([
    "Jos\u00E9",
    "O'Brien",
    "O\u2019Brien",
    "St. John's",
    "李",
    "Mary-Jane",
  ])("accepts %s as typed", (name) => {
    const r = parse({ firstName: name, city: name });
    expect(r.success && r.data.firstName).toBe(name);
    expect(r.success && r.data.city).toBe(name);
  });

  it("keeps a decomposed name composed", () => {
    const r = parse({ firstName: "Jose\u0301" });
    expect(r.success && r.data.firstName).toBe("Jos\u00E9");
  });

  it("keeps joiners between letters for Persian and Indic names", () => {
    for (const name of ["می\u200Cخواهم", "क्\u200Dष", "ක්\u200Dරි"]) {
      const r = parse({ firstName: name });
      expect(r.success && r.data.firstName).toBe(name);
    }
  });

  it("strips joiners at the edges and invisible or bidi characters", () => {
    expect(cleanLine("\u200DSam\u200C")).toBe("Sam");
    expect(cleanLine("S\u200Ba\u202Em\uFEFF\u00AD")).toBe("Sam");
    expect(cleanLine("a\u200B\u200Cb")).toBe("a\u200Cb");
    expect(cleanLine("a\u200C\u200Db")).toBe("ab");
    expect(cleanLine("Sa\uD800m\u0000")).toBe("Sam");
  });

  it("collapses whitespace in single-line fields", () => {
    expect(cleanLine("  Mary \n\t Jane  ")).toBe("Mary Jane");
  });

  it("requires a letter in first name and town", () => {
    for (const bad of [
      "",
      "   ",
      "\u200B\u200D",
      "\u3164\u2800",
      "'",
      "-- ",
      "\u0301",
      "123",
    ]) {
      expect(message({ firstName: bad })).toBe("Enter your first name.");
      expect(message({ city: bad })).toBe("Enter your town or city.");
    }
    expect(message({ firstName: undefined })).toBe("Enter your first name.");
    expect(message({ city: null })).toBe("Enter your town or city.");
  });
});

describe("profileSchema limits", () => {
  const n = (count: number, ch = "a") => ch.repeat(count);

  it("counts first name, town, bio and pronouns in code points", () => {
    expect(parse({ firstName: n(40) }).success).toBe(true);
    expect(message({ firstName: n(41) })).toBe(
      "Keep your first name to 40 characters.",
    );
    expect(parse({ firstName: `${n(39, "\u{1F600}")}a` }).success).toBe(true);
    expect(message({ firstName: `${n(40, "\u{1F600}")}a` })).toBe(
      "Keep your first name to 40 characters.",
    );
    expect(parse({ city: n(80) }).success).toBe(true);
    expect(message({ city: n(81) })).toBe(
      "Keep your town or city to 80 characters.",
    );
    expect(parse({ bio: n(300) }).success).toBe(true);
    expect(message({ bio: n(301) })).toBe("Keep your bio to 300 characters.");
    expect(parse({ bio: n(300, "\u{1F600}") }).success).toBe(true);
    expect(parse({ pronouns: n(30) }).success).toBe(true);
    expect(message({ pronouns: n(31) })).toBe(
      "Keep pronouns to 30 characters.",
    );
  });

  it("counts the cleaned text, not the raw text", () => {
    expect(parse({ firstName: `  ${n(40)}\u200B  ` }).success).toBe(true);
  });

  it("caps raw input before processing", () => {
    expect(message({ bio: n(5000) })).toBe("Keep your bio to 300 characters.");
    expect(message({ firstName: `${" ".repeat(5000)}a` })).toBe(
      "Keep your first name to 40 characters.",
    );
  });
});

describe("profileSchema optional fields", () => {
  it("turns empty optional text into null", () => {
    const r = parse({ bio: " \u200B ", pronouns: "" });
    expect(r.success && r.data.bio).toBeNull();
    expect(r.success && r.data.pronouns).toBeNull();
    const omitted = parse({});
    expect(omitted.success && omitted.data).toEqual({
      ...ok,
      bio: null,
      pronouns: null,
      interests: [],
    });
    const nulls = parse({ bio: null, pronouns: null });
    expect(nulls.success && nulls.data.bio).toBeNull();
  });

  it("keeps line breaks in the bio, at most two in a row", () => {
    expect(cleanMultiline("a\r\nb\n\n\n\nc\u2028d")).toBe("a\nb\n\nc\nd");
    expect(cleanMultiline("  a  \t b \n   c  ")).toBe("a b\nc");
    expect(cleanMultiline("a\u0000\u200Bb\nc")).toBe("ab\nc");
    const r = parse({ bio: "one\n\n\ntwo" });
    expect(r.success && r.data.bio).toBe("one\n\ntwo");
  });

  it("collapses a newline in pronouns", () => {
    const r = parse({ pronouns: "she\nher" });
    expect(r.success && r.data.pronouns).toBe("she her");
  });
});

describe("profileSchema interests", () => {
  it("stores them in the list's order without repeats", () => {
    const r = parse({
      interests: ["music", "coffee", "music", "making things"],
    });
    expect(r.success && r.data.interests).toEqual([
      "coffee",
      "music",
      "making things",
    ]);
  });

  it("accepts every listed interest", () => {
    const r = parse({ interests: [...INTERESTS] });
    expect(r.success && r.data.interests).toEqual([...INTERESTS]);
  });

  it("rejects values not on the list", () => {
    for (const bad of [
      ["Coffee"],
      ["nope"],
      [""],
      ["coffee", "x"],
      "coffee",
      [1],
    ]) {
      expect(message({ interests: bad })).toBe("Pick interests from the list.");
    }
  });

  it("caps the list length", () => {
    expect(message({ interests: Array(200).fill("coffee") })).toBe(
      "Pick interests from the list.",
    );
  });
});
