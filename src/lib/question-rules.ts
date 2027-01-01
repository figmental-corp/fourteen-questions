// Rules for the seven questions. Pure: no server-only import, no dependencies.
//
// Every regex here is linear-time on attacker-controlled input: no nested
// quantifiers, and no unanchored "run of characters then something" shapes
// (those are quadratic). Where a run has to be scanned, it is scanned by a loop.
//
// Rules are simple patterns and will miss things. A wrongly blocked ordinary
// question costs more than a miss (misses are reviewed later), so when in doubt
// a pattern is narrowed rather than widened.

export const QUESTION_MIN = 10;
export const QUESTION_MAX = 200;

/** Longest text advice will look at; anything longer is blocked on save anyway. */
const ADVICE_SCAN_LIMIT = QUESTION_MAX * 4;

// ---------------------------------------------------------------------------
// Normalising
// ---------------------------------------------------------------------------

// Invisible characters that can hide a link or pad the length: soft hyphen,
// combining grapheme joiner, Arabic letter mark, zero-width space/non-joiner,
// bidi marks and controls, word joiner and invisible operators, BOM,
// variation selectors other than VS16, and Unicode tag characters.
// (The zero-width joiner is handled separately, because emoji need it.)
const INVISIBLE =
  // biome-ignore lint/suspicious/noMisleadingCharacterClass: VS1-15 are listed on purpose; they are stripped, not combined.
  /[\u00AD\u034F\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFE00-\uFE0E\uFEFF\u{E0000}-\u{E007F}]/gu;

// A zero-width joiner survives only between two emoji (optionally with VS16 or
// a skin-tone modifier on the left); anywhere else it is stripped.
const STRAY_JOINER =
  // biome-ignore lint/suspicious/noMisleadingCharacterClass: VS16 is listed on purpose, as the emoji-presentation mark before a joiner.
  /(?<![\p{Extended_Pictographic}\uFE0F\u{1F3FB}-\u{1F3FF}])\u200D|\u200D(?!\p{Extended_Pictographic})/gu;

// Unpaired UTF-16 surrogates: Postgres cannot store them.
const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

// Whitespace, control characters (including NUL) and letters that render blank.
const SPACE_LIKE = /[\s\p{Cc}ᅟᅠ⠀ㅤﾠ]+/gu;

const CURLY_SINGLE = /[‘’‚‛′ʼ´`]/g; // ’ → '
const CURLY_DOUBLE = /[“”„‟″]/g; // “ → "

/** Trims, collapses whitespace, straightens curly quotes, drops invisible characters. */
export function normalizeQuestion(text: string): string {
  return text
    .replace(LONE_SURROGATE, "")
    .replace(INVISIBLE, "")
    .replace(STRAY_JOINER, "")
    .replace(CURLY_SINGLE, "'")
    .replace(CURLY_DOUBLE, '"')
    .normalize("NFC")
    .replace(SPACE_LIKE, " ")
    .trim();
}

/** Length in code points, which is what Postgres varchar(200) counts. */
function codePointLength(text: string): number {
  let n = 0;
  for (const _ of text) n++;
  return n;
}

/** Lowercased, compatibility-folded (full-width letters, ligatures) text for pattern checks. */
function forMatching(normalized: string): string {
  return normalized.normalize("NFKC").toLowerCase();
}

// ---------------------------------------------------------------------------
// Blocking (never lets a question be saved)
// ---------------------------------------------------------------------------

export type BlockReason =
  | "too_short"
  | "too_long"
  | "link"
  | "contact"
  | "asks_identity";

export const BLOCK_MESSAGES: Record<BlockReason, string> = {
  too_short: `Questions need at least ${QUESTION_MIN} characters. Add a little more.`,
  too_long: `Questions can be at most ${QUESTION_MAX} characters. Try trimming it.`,
  link: "Links aren't allowed in questions. Ask about the thing itself instead.",
  contact:
    "Questions can't include emails, phone numbers or social handles. You can swap those after you both choose to connect.",
  asks_identity:
    "Questions can't ask for details that identify someone. You can swap those after you both choose to connect.",
};

const TLDS =
  "com|net|org|edu|gov|io|co|app|dev|ly|xyz|info|biz|us|uk|ca|au|tv|gg|ai|link|site|online|shop|store|page|live|club|top|ws|cc";

// "https://x.co", "ftp://host", "www.example.org"
const LINK_SCHEME = /(?:https?|ftp):\/\/|\bwww\./;
// "mysite.com", "bit.ly/x": two letters/digits, a dot, a known ending. Needs no
// space around the dot, so "life...what", "e.g." and "U.S." never match.
const LINK_DOMAIN = new RegExp(`(?<=[a-z0-9]{2})\\.(?:${TLDS})(?![a-z0-9])`);

// "me@example.com": an @ between a name character and a domain.
const EMAIL = /(?<=[a-z0-9._%+-])@(?=[a-z0-9-]+\.[a-z]{2})/;
// "add me @somebody": an @ that starts a word and is followed by a name.
const HANDLE = /(?<![a-z0-9._%+-])@[a-z_][a-z0-9_.]+/;

const PLATFORMS =
  "instagram|insta|ig|snapchat|snap|tiktok|facebook|twitter|whatsapp|telegram|discord|kik|linkedin|signal|imessage|venmo";
// "add me on instagram", "text you on whatsapp"
const CONTACT_ON_PLATFORM = new RegExp(
  `\\b(?:add|follow|find|message|dm|text|call|reach|hit)\\s+(?:me|you)\\s+(?:on|at|via|through)\\s+(?:${PLATFORMS})\\b`,
);

/**
 * "212 555 0142", "(212) 555-0142", "2125550142": ten or more digits joined by
 * at most two separator characters at a time. A run made only of four-digit
 * groups ("2010 2011 2012") is a list of years, not a phone number.
 * Scanned by a loop because a regex for this shape is quadratic.
 */
function hasPhoneNumber(text: string): boolean {
  const isSeparator = (c: string) =>
    c === " " || c === "." || c === "-" || c === "(" || c === ")" || c === "+";
  let digits = 0;
  let group = 0;
  let separators = 0;
  let groups: number[] = [];
  const endRun = (): boolean => {
    if (group > 0) groups.push(group);
    const years = groups.length > 1 && groups.every((g) => g === 4);
    const found = digits >= 10 && !years;
    digits = 0;
    group = 0;
    separators = 0;
    groups = [];
    return found;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c >= "0" && c <= "9") {
      digits++;
      group++;
      separators = 0;
    } else if (digits > 0 && isSeparator(c) && ++separators <= 2) {
      if (group > 0) groups.push(group);
      group = 0;
    } else if (digits > 0 || separators > 0) {
      if (endRun()) return true;
    }
  }
  return endRun();
}

const ASKS = `(?:what(?:'s|s| is| are)|whats|tell me|give me|share|send|can i (?:get|have)|may i (?:get|have)|could i (?:get|have))`;
const END = "\\s*[?.!]*$";

// "What is your home address?", "Tell me your address" (not "the best address you've heard")
const ASKS_ADDRESS = new RegExp(
  `\\b${ASKS}\\s+your\\s+(?:[a-z]+\\s+)?address\\b`,
);
// "What street do you live on?"
const ASKS_STREET =
  /\bwhat\s+(?:street|building|apartment)\s+do\s+you\s+live\b/;
// "Where do you live?", "Where exactly do you live?" (only as the whole question)
const ASKS_WHERE_LIVE = new RegExp(
  `\\bwhere\\s+(?:exactly\\s+|precisely\\s+)?do\\s+you\\s+live${END}`,
);
// "Where do you work?", "Where do you go to school?", "Who do you work for?"
const ASKS_WORKPLACE = new RegExp(
  `\\b(?:where\\s+(?:exactly\\s+)?do\\s+you\\s+(?:work|go\\s+to\\s+(?:school|college|university))|who\\s+do\\s+you\\s+work\\s+(?:for|with))${END}`,
);
// "What company do you work for?", "What's your employer?"
const ASKS_EMPLOYER =
  /\bwhat\s+(?:company|firm|business|office)\s+do\s+you\s+work\s+(?:for|at)\b|\byour\s+(?:employer|workplace|place\s+of\s+work)\b/;
// "What's your phone number?", "Can I get your number?" (not "your lucky number")
const ASKS_PHONE =
  /\byour\s+(?:phone|cell|cell\s+phone|mobile|telephone|contact|whatsapp)\s+(?:number|#|digits)\b|\b(?:get|have|got)\s+your\s+number\b/;
// "What's your Instagram?", "your snapchat handle" (not "your Instagram feed")
const ASKS_SOCIAL = new RegExp(
  `\\byour\\s+(?:${PLATFORMS})(?:\\s+(?:handle|account|name|username|profile|id|page))?${END}|\\byour\\s+(?:socials?|username|(?:social\\s+media|instagram|twitter|tiktok)\\s+handle)\\b|\\bwhat(?:'s|s| is)\\s+your\\s+handle\\b`,
);
// "What is your full name?", "your last name", "your legal name"
const ASKS_NAME = new RegExp(
  `\\b${ASKS}\\s+your\\s+(?:full|last|real|legal|sur|family)\\s*name\\b`,
);

const IDENTITY_PATTERNS = [
  ASKS_ADDRESS,
  ASKS_STREET,
  ASKS_WHERE_LIVE,
  ASKS_WORKPLACE,
  ASKS_EMPLOYER,
  ASKS_PHONE,
  ASKS_SOCIAL,
  ASKS_NAME,
];

/** Why this question cannot be saved, or null. Normalises its input first. */
export function blockReason(text: string): BlockReason | null {
  const normalized = normalizeQuestion(text);
  const length = codePointLength(normalized);
  if (length < QUESTION_MIN) return "too_short";
  if (length > QUESTION_MAX) return "too_long";

  const m = forMatching(normalized);
  if (EMAIL.test(m)) return "contact";
  if (LINK_SCHEME.test(m) || LINK_DOMAIN.test(m)) return "link";
  if (HANDLE.test(m) || CONTACT_ON_PLATFORM.test(m) || hasPhoneNumber(m))
    return "contact";
  if (IDENTITY_PATTERNS.some((p) => p.test(m))) return "asks_identity";
  return null;
}

// ---------------------------------------------------------------------------
// Advice (never blocks)
// ---------------------------------------------------------------------------

export type Advice = {
  kind: "closed" | "short" | "not_a_question" | "worn_topic";
  message: string;
  example?: string;
};

const WORN_TOPIC_EXAMPLE = "What small thing makes you unreasonably happy?";

const YES_NO_OPENER =
  /^(?:do|does|did|are|is|am|was|were|have|has|had|would|will|can|could|should)\s+(?:you|u|your)\b/;
// "Can you tell me about...", "Would you describe..." invite a story, not a yes/no.
const INVITATION =
  /^(?:can|could|would|will)\s+you\s+(?:please\s+)?(?:tell|describe|share|explain|walk|talk|show|teach|name|list)\b/;
// A yes/no opener that also asks for more: "Do you remember what...", "...or..."
const OPEN_WORD =
  /\b(?:what|why|how|which|who|whom|whose|where|when|rather|tell|describe|or)\b/;

const QUESTION_OPENER = new RegExp(
  "^(?:" +
    [
      "what",
      "whats",
      "what's",
      "why",
      "how",
      "which",
      "who",
      "whom",
      "whose",
      "where",
      "when",
      "do",
      "does",
      "did",
      "are",
      "is",
      "am",
      "was",
      "were",
      "have",
      "has",
      "had",
      "would",
      "will",
      "can",
      "could",
      "should",
      "if",
      "suppose",
      "tell",
      "describe",
      "share",
      "explain",
      "name",
      "list",
      "imagine",
      "picture",
      "walk",
      "give",
      "finish",
      "complete",
      "talk",
      "write",
      "pick",
      "choose",
      "think",
      "recall",
      "remember",
      "take",
      "teach",
      "show",
      "rank",
      "consider",
      "compare",
      "say",
      "ask",
    ].join("|") +
    ")\\b",
);

// Well-worn small talk. Each catches one phrasing.
const WORN_TOPICS = [
  /\bfavou?rite\s+colou?r\b/, // "What is your favorite color?"
  /\bfavou?rite\s+(?:animal|season|number)\b/, // "What's your favorite animal?"
  /\bwhat(?:'s|s| is)\s+your\s+(?:zodiac\s+)?sign\b/, // "What's your sign?"
  /\bwhat\s+are\s+your\s+hobbies\b/, // "What are your hobbies?"
  /\bwhat\s+do\s+you\s+do\s+for\s+(?:a\s+living|fun|work)\b/, // "What do you do for a living?"
  /\bhow\s+(?:was\s+your\s+day|are\s+you)\b/, // "How was your day?"
];

const WORD = /[\p{L}\p{N}'’-]+/gu;

/** At most one piece of advice, in the order closed, short, not_a_question, worn_topic. */
export function adviceFor(text: string): Advice | null {
  const normalized = normalizeQuestion(text);
  if (normalized.length > ADVICE_SCAN_LIMIT) return null;
  const m = forMatching(normalized);
  const hasQuestionMark = m.includes("?");

  if (YES_NO_OPENER.test(m) && !INVITATION.test(m) && !OPEN_WORD.test(m)) {
    return {
      kind: "closed",
      message:
        'This can be answered with yes or no. Try starting with "What" or "How".',
    };
  }

  const words = m.match(WORD)?.length ?? 0;
  if (words < 5) {
    return {
      kind: "short",
      message:
        "This is quite short. A little more detail gives the other person something to work with.",
    };
  }

  if (!hasQuestionMark && !QUESTION_OPENER.test(m)) {
    return {
      kind: "not_a_question",
      message:
        'This reads like a statement. Try turning it into a question, like "What is..." or "How did...".',
    };
  }

  if (WORN_TOPICS.some((p) => p.test(m))) {
    return {
      kind: "worn_topic",
      message:
        "Lots of people ask this one. A question that invites a story tends to start a better conversation.",
      example: WORN_TOPIC_EXAMPLE,
    };
  }

  return null;
}
