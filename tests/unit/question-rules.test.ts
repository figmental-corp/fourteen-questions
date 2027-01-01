import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  adviceFor,
  BLOCK_MESSAGES,
  blockReason,
  normalizeQuestion,
  QUESTION_MAX,
  QUESTION_MIN,
} from "~/lib/question-rules";

const BEST =
  "Books have been a huge influence in my life; what impact have your favorite books had on who you are today?";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

describe("limits", () => {
  it("are 10 and 200", () => {
    expect(QUESTION_MIN).toBe(10);
    expect(QUESTION_MAX).toBe(200);
  });
});

describe("normalizeQuestion", () => {
  it("trims, collapses whitespace and straightens curly quotes", () => {
    expect(normalizeQuestion("  What’s \n your  “best” thing?\t")).toBe(
      'What\'s your "best" thing?',
    );
  });
  it("strips zero-width and bidi characters", () => {
    expect(
      normalizeQuestion("a\u200Bb\u200Cc\u2060d\uFEFFe\u202Ef\u2066g\u00ADh"),
    ).toBe("abcdefgh");
    expect(normalizeQuestion("mysite\u200B.com")).toBe("mysite.com");
  });
  it("keeps zero-width joiners inside emoji and drops stray ones", () => {
    const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
    expect(normalizeQuestion(`a ${family} b`)).toBe(`a ${family} b`);
    expect(normalizeQuestion("a\u200Db \u{1F468}\u200D c")).toBe(
      "ab \u{1F468} c",
    );
  });
  it("turns control characters and blank-rendering letters into spaces", () => {
    expect(normalizeQuestion("a\u0000b\u3164c\u2800d")).toBe("a b c d");
  });
  it("removes lone surrogates so the text is valid for Postgres", () => {
    expect(normalizeQuestion("ab\uD800cd")).toBe("abcd");
  });
  it("composes accents so lengths match what the database counts", () => {
    expect(normalizeQuestion("cafe\u0301")).toBe("caf\u00E9");
  });
});

describe("blockReason length", () => {
  it("blocks 9 characters as too_short and allows 10", () => {
    expect(blockReason("a".repeat(9))).toBe("too_short");
    expect(blockReason("a".repeat(10))).toBeNull();
  });
  it("blocks 201 characters as too_long and allows 200", () => {
    expect(blockReason("a".repeat(201))).toBe("too_long");
    expect(blockReason("a".repeat(200))).toBeNull();
  });
  it("counts emoji as one character each, like varchar", () => {
    expect(blockReason("\u{1F600}".repeat(200))).toBeNull();
    expect(blockReason("\u{1F600}".repeat(201))).toBe("too_long");
    expect(blockReason("\u{1F600}".repeat(9))).toBe("too_short");
  });
  it("counts accented and smart-quoted text correctly", () => {
    expect(blockReason("\u00E9".repeat(200))).toBeNull();
    expect(blockReason("e\u0301".repeat(200))).toBeNull(); // composes to 200
    expect(blockReason("’".repeat(201))).toBe("too_long");
  });
  it("cannot be padded short or long with invisible characters", () => {
    expect(blockReason("abc\u200B\u200B\u200B\u200B\u200B\u200B\u200B")).toBe(
      "too_short",
    );
    expect(blockReason("a".repeat(200) + "\u200B".repeat(50))).toBeNull();
  });
  it("treats a joined emoji as its real code point count", () => {
    const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}"; // 5 code points
    expect(blockReason(family.repeat(40))).toBeNull(); // 200
    expect(blockReason(family.repeat(41))).toBe("too_long"); // 205
  });
});

describe("normalizeQuestion: default-ignorable and format characters (round 1)", () => {
  it.each([
    ["variation selector after a letter", "mysite\uFE0F.com", "mysite.com"],
    ["variation selector in a scheme", "https\uFE0F://x.co", "https://x.co"],
    ["mongolian free variation selector", "a\u180Bb", "ab"],
    ["musical symbol format char", "a\u{1D173}b", "ab"],
    ["arabic number sign", "a\u0600b", "ab"],
    ["variation selector supplement", "a\u{E0100}b", "ab"],
    ["lone variation selector after a digit", "a1\uFE0Fb", "a1b"],
    ["keycap variation selector without a keycap", "#\uFE0F", "#"],
  ])("strips %s", (_n, input, expected) => {
    expect(normalizeQuestion(input)).toBe(expected);
  });
  it.each([
    ["red heart", "\u2764\uFE0F"],
    ["family", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}"],
    ["keycap one", "1\uFE0F\u20E3"],
    ["keycap hash", "#\uFE0F\u20E3"],
    ["couple with heart", "\u{1F468}\u200D\u2764\uFE0F\u200D\u{1F468}"],
    ["skin tone", "\u{1F44D}\u{1F3FD}"],
  ])("keeps %s unchanged", (_n, emoji) => {
    expect(normalizeQuestion(`a ${emoji} b`)).toBe(`a ${emoji} b`);
  });
  it("turns a blank-rendering letter into a space in the saved text", () => {
    expect(normalizeQuestion("mysite\u3164.com")).toBe("mysite .com");
  });
});

describe("blockReason cannot be evaded with invisible characters (round 1)", () => {
  it.each([
    "See https\uFE0F://x.co what do you think?",
    "Have you seen mysite\uFE0F.com yet?",
    "Have you seen mysite\u180B.com yet?",
    "Have you seen mysite\u{1D173}.com yet?",
    "Have you seen mysite\u0600.com yet?",
    "Have you seen mysite\u{E0100}.com yet?",
    "Have you seen mysite\u3164.com yet?",
    "Have you seen mysite\uFFA0.com yet?",
    "Have you seen mysite\u115F.com yet?",
  ])("still sees the link in %j", (q) => {
    expect(blockReason(q)).toBe("link");
  });
  it.each([
    "Will you email me\uFE0F@example.com?",
    "Can you text me at 212\u3164555\u31640142?",
  ])("still sees the contact detail in %j", (q) => {
    expect(blockReason(q)).toBe("contact");
  });
  it("cannot pad the minimum length", () => {
    expect(blockReason("abcdefghi\uFE0F")).toBe("too_short");
    expect(blockReason("abcdefghi\u{E0100}\u0600\u180B")).toBe("too_short");
  });
  it("counts real emoji as the characters they are", () => {
    expect(blockReason("\u2764\uFE0F".repeat(100))).toBeNull(); // 200
    expect(blockReason("\u2764\uFE0F".repeat(101))).toBe("too_long");
    expect(blockReason("#\uFE0F\u20E3".repeat(66))).toBeNull(); // 198
  });
});

describe("blockReason phone numbers, round 1", () => {
  it.each([
    "Can you text me at 2125 5501 4212?",
    "Can you text me at 2125-5501-4212?",
    "Can you text me at 212 - 555 - 0142?",
    "Can you text me at (212) - 555 - 0142?",
    "Can you text me at 212\u2013555\u20130142?",
    "Can you text me at 212\u2212555\u22120142?",
    "Can you text me at 212\u2011555\u20110142?",
    "Can you text me at 212/555/0142?",
    "Can you text me at 212_555_0142?",
    "Can you text me at \u0662\u0661\u0662 \u0665\u0665\u0665 \u0660\u0661\u0664\u0662?",
    "Can you text me at \uFF12\uFF11\uFF12 \uFF15\uFF15\uFF15 \uFF10\uFF11\uFF14\uFF12?",
  ])("blocks %s", (q) => {
    expect(blockReason(q)).toBe("contact");
  });
  it.each([
    "What happened between 2010 2011 and 2012 to you?",
    "Which of 1999 2000 2001 2002 felt like your year?",
    "What changed between 1987, 1988 and 1990 for you?",
    "What would you do with $1,000,000,000 in the bank?",
    "What would you do with 1,000,000,000 dollars today?",
  ])("allows %s", (q) => {
    expect(blockReason(q)).toBeNull();
  });
});

describe("blockReason short link domains, round 1", () => {
  it.each([
    "Have you seen x.com lately, what do you think?",
    "Did you see my post on t.co earlier?",
    "Can you message me on t.me/somebody please?",
    "Can you message me on wa.me/15551234567 please?",
    "Can you message me on fb.me today please?",
    "Can you message me on m.me today please?",
    "Can you message me on jane.me/hello please?",
  ])("blocks %s", (q) => {
    expect(blockReason(q)).toBe("link");
  });
  it.each([
    "What would you change about how I said it... about you.me neither?",
    "Tell me what you think about you.me neither way.",
    "What is the best thing about the U.S. and the U.K. in 1999?",
    "What did you love about box.x in your hometown?",
  ])("allows %s", (q) => {
    expect(blockReason(q)).toBeNull();
  });
});

describe("blockReason links", () => {
  it.each([
    "See https://x.co what do you think?",
    "Have you seen mysite.com yet?",
    "Have you been to www.example.org lately?",
    "What do you think of bit.ly/abc123 as a link?",
    "Have you seen mysite\u200B.com yet?",
    "Have you seen ｍｙｓｉｔｅ.ｃｏｍ yet?",
    "Have you seen MySite.COM yet?",
  ])("blocks %s", (q) => {
    expect(blockReason(q)).toBe("link");
  });
});

describe("blockReason contact details", () => {
  it.each([
    "Can you text me at 212 555 0142?",
    "Can you call me on (212) 555-0142?",
    "Can you call me on +1 212.555.0142?",
    "Can you call me on 2125550142 sometime?",
    "Will you email me@example.com?",
    "Will you add me @somebody on there?",
    "Will you add me on instagram sometime?",
  ])("blocks %s", (q) => {
    expect(blockReason(q)).toBe("contact");
  });
});

describe("blockReason identity questions", () => {
  it.each([
    "What is your home address?",
    "Where do you work?",
    "What's your phone number?",
    "What’s your Instagram?",
    "What is your full name?",
    "Where exactly do you live?",
    "Can I get your number?",
    "What company do you work for?",
    "What's your snapchat handle?",
  ])("blocks %s", (q) => {
    expect(blockReason(q)).toBe("asks_identity");
  });
});

describe("blockReason matches both forms of blank letters and keycaps (round 2)", () => {
  it.each([
    ["identity", "What isㅤyour home address?", "asks_identity"],
    ["identity, work", "Where doㅤyou live?", "asks_identity"],
    ["contact on platform", "Will you add meㅤon instagram sometime?", "contact"],
    ["handle", "Will you add meㅤ@somebody on there?", "contact"],
    ["link with filler before dot", "Have you seen mysiteㅤ.com yet?", "link"],
    [
      "link with filler inside scheme",
      "See httpsㅤ://x.co what do you think?",
      "link",
    ],
    ["braille blank", "What is⠀your home address?", "asks_identity"],
    ["hangul filler", "Where doᅟyou live?", "asks_identity"],
  ])("blocks %s", (_n, q, reason) => {
    expect(blockReason(q)).toBe(reason);
  });
  it("still lets ordinary text with a blank letter through", () => {
    expect(
      blockReason("What did you loveㅤmost about your childhood?"),
    ).toBeNull();
  });
});

describe("blockReason sees through keycap digits (round 2)", () => {
  const keycaps = (digits: string, vs16: boolean) =>
    [...digits].map((d) => `${d}${vs16 ? "️" : ""}⃣`).join("");
  it.each([
    true,
    false,
  ])("blocks a phone number written in keycaps (vs16: %s)", (vs16) => {
    expect(
      blockReason(`Can you text me at ${keycaps("2125550142", vs16)}?`),
    ).toBe("contact");
    expect(
      blockReason(
        `Can you text me at ${keycaps("212", vs16)} ${keycaps("555", vs16)} ${keycaps("0142", vs16)}?`,
      ),
    ).toBe("contact");
  });
  it("keeps the emoji in the saved text", () => {
    const text = `Can you text me at ${keycaps("1", true)} please?`;
    expect(normalizeQuestion(text)).toBe(text);
  });
  it("allows a few keycap digits", () => {
    expect(blockReason("What is your top 3️⃣ favorite things to do?")).toBeNull();
  });
});

describe("blockReason dates are not phone numbers (round 2)", () => {
  it.each([
    "What changed between 1/1/2000 - 12/31/2009 for you?",
    "What happened from 1/1/2000 to 12/31/2009 in your life?",
    "What was different between 01/02/1999 and 03/04/2001 for you?",
    "Which of 1/1/2000 12/31/2009 2/2/2010 mattered most to you?",
  ])("allows %s", (q) => {
    expect(blockReason(q)).toBeNull();
  });
  it.each([
    "Can you text me at 212/555/0142?",
    "Can you text me at 2/12/5550/142 now?",
    "Can you text me at 21/25/5501/42?",
    "Can you text me at 1/1/2000 2125550142?",
  ])("still blocks %s", (q) => {
    expect(blockReason(q)).toBe("contact");
  });
});

describe("blockReason allows ordinary questions", () => {
  it.each([
    "What's the best address you've ever heard in a speech?",
    "What would you tell your 20-year-old self about work?",
    "What did your first job teach you about people?",
    "What made the place you grew up feel like home?",
    BEST,
    "What did you do at 9:30 pm on your last free night?",
    "What changed for you between 2010 and 2020?",
    "What would you do with $4.99 and an hour to spare?",
    "Would you rather read a book and/or watch a film tonight?",
    "What do you love most, e.g. a place, a person or a habit?",
    "What did you learn about life...what surprised you most?",
    "What's the best thing about growing up in the U.S. in the 90s?",
    "What is your favorite lucky number and where did it come from?",
    "What's on your phone that you would never delete?",
    "What is the best thing you found on Instagram this year?",
    "What do you love about your work, paid or not?",
    "What did you want to be when you were 5.5 years old?",
    "Where do you go when you need to think?",
    "What does your name mean to you and your family?",
    "What moment in 1999 do you remember best?",
    "What's the best advice you got from a stranger?!",
    "What do you do at home on a rainy day? Tell me everything.",
    "Where do you live in your daydreams, and what is it like?",
    "What's the story behind your favorite e-mail from a friend?",
    "Tell me about a time you got a 10.0 out of 10 for something.",
    "What \u{1F3D5}\uFE0F trips did you love as a kid \u{1F468}\u200D\u{1F469}\u200D\u{1F467}?",
  ])("allows %s", (q) => {
    expect(blockReason(q)).toBeNull();
  });
});

describe("BLOCK_MESSAGES", () => {
  it("has a message for every reason", () => {
    for (const r of [
      "too_short",
      "too_long",
      "link",
      "contact",
      "asks_identity",
    ] as const) {
      expect(BLOCK_MESSAGES[r].length).toBeGreaterThan(10);
    }
    expect(BLOCK_MESSAGES.asks_identity).toBe(
      "Questions can't ask for details that identify someone. You can swap those after you both choose to connect.",
    );
  });
});

describe("adviceFor", () => {
  it.each([
    "Do you like to read?",
    "Are you a morning person?",
    "Have you traveled much?",
  ])("flags %s as closed", (q) => {
    expect(adviceFor(q)?.kind).toBe("closed");
  });
  it("gives the closed message", () => {
    expect(adviceFor("Do you like to read?")?.message).toBe(
      'This can be answered with yes or no. Try starting with "What" or "How".',
    );
  });
  it("does not call an invitation to tell a story closed", () => {
    expect(
      adviceFor("Can you tell me about a time you felt brave?"),
    ).toBeNull();
  });
  it("flags very short questions", () => {
    expect(adviceFor("What's your job?")?.kind).toBe("short");
  });
  it("accepts a fuller prompt", () => {
    expect(
      adviceFor("Tell me about your favorite teacher and why they mattered."),
    ).toBeNull();
  });
  it("flags statements", () => {
    expect(adviceFor("I like long walks on the beach at night")?.kind).toBe(
      "not_a_question",
    );
  });
  it("flags worn topics and offers an example", () => {
    const a = adviceFor("What is your favorite color and why do you like it?");
    expect(a?.kind).toBe("worn_topic");
    expect(a?.example).toBeTruthy();
  });
  it("accepts the founder's Better and Best examples", () => {
    expect(adviceFor("What is your favorite book and why?")).toBeNull();
    expect(adviceFor(BEST)).toBeNull();
    expect(blockReason(BEST)).toBeNull();
  });
  it("gives at most one, in order", () => {
    expect(adviceFor("Do you like red?")?.kind).toBe("closed");
  });
  it.each([
    "Do you remember what your first car smelled like?",
    "Would you rather live by the sea or in the mountains?",
    "Are you an early bird or a night owl, and why?",
    "Describe the best meal you have ever cooked for someone.",
    "Finish this sentence: the best part of my week is...",
  ])("leaves %s alone", (q) => {
    expect(adviceFor(q)).toBeNull();
  });
});

describe("the question library", () => {
  const rows = parseCsv(
    readFileSync("data/question-library.csv", "utf8"),
  ).slice(1);
  it("has about 100 questions", () => {
    expect(rows.length).toBeGreaterThanOrEqual(100);
  });
  it("still has the idea suggested for a worn topic", () => {
    const advice = adviceFor("What is your favorite color?");
    expect(advice?.kind).toBe("worn_topic");
    // Every question in the file is active; removed ones are deactivated.
    expect(rows.map((r) => r[3])).toContain(advice?.example);
  });
  it.each(
    rows.map((r) => [r[3] ?? ""]),
  )("%s is not blocked and has no advice", (text) => {
    expect(normalizeQuestion(text)).toBe(text);
    expect(blockReason(text)).toBeNull();
    expect(adviceFor(text)).toBeNull();
  });
});

describe("speed on hostile input", () => {
  const big = 100_000;
  const cases: Record<string, string> = {
    letters: "a".repeat(big),
    digits: "1".repeat(big),
    spacedDigits: "1 ".repeat(big / 2),
    dots: "a.".repeat(big / 2),
    dotted: "a.b".repeat(big / 3),
    ats: "a@".repeat(big / 2),
    atRun: `@${"a".repeat(big)}`,
    hyphens: "a-".repeat(big / 2),
    slashes: "/".repeat(big),
    spaces: " ".repeat(big),
    invisible: "a\u200B".repeat(big / 2),
    joiners: "\u{1F468}\u200D".repeat(big / 4),
    apostrophes: "what's ".repeat(big / 7),
    questions: "Do you ".repeat(big / 7),
    mixed: "https://www.a.com ".repeat(big / 18),
    selectors: "a\uFE0F".repeat(big / 2),
    keycaps: "1\uFE0F\u20E3".repeat(big / 3),
    hearts: "\u2764\uFE0F".repeat(big / 2),
    dashes: "1\u2013".repeat(big / 2),
    arabicDigits: "\u0661 ".repeat(big / 2),
    separators: "1 - ".repeat(big / 4),
    shortDomains: "x.com t.me/ ".repeat(big / 12),
    meSlash: "a.me/".repeat(big / 5),
    blanks: "a\u3164.".repeat(big / 3),
    keycapDigits: "1\u20E3".repeat(big / 2),
    dates: "1/1/2000 ".repeat(big / 9),
    blankWords: "what is\u3164your ".repeat(big / 14),
  };
  it.each(Object.entries(cases))("stays fast on %s", (_name, text) => {
    const start = performance.now();
    const n = normalizeQuestion(text);
    blockReason(text);
    blockReason(n);
    adviceFor(text);
    adviceFor(n);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("specific questions that filter for shared interests", () => {
  it.each([
    "What was your favorite D&D campaign?",
    "What was your favorite D&D campaign, and who did you play?",
  ])("accepts %s with no advice", (text) => {
    expect(blockReason(text)).toBeNull();
    expect(adviceFor(text)).toBeNull();
  });
});
