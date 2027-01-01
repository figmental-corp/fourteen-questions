# Onboarding Part 2 (Seven Questions) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After age and zip, a person writes their seven questions, one per screen, with a guide, a library of ideas and gentle advice, and can stop and resume.

**Architecture:** Pure rules in `src/lib/question-rules.ts` run in the browser for advice and on the server for blocking. `saveQuestion` adds a new version of a position and supersedes the old one. The library ships as a CSV with fixed ids, loaded on deploy next to the zip data.

**Tech Stack:** As part 1. No new runtime dependencies, no AI calls (D-36).

**Spec:** `docs/superpowers/specs/2027-01-01-onboarding-design.md` (Part 2, Flow, Rules that apply throughout)

## Global Constraints

- Everything in part 1's Global Constraints still applies.
- Question text is 10–200 characters after trimming.
- Advice never blocks (D-35). Only the listed block rules stop a save.
- Question text never appears in events, logs, URLs or error messages.
- Questions are saved with `mod_status = 'pending'`. Nothing in this part approves them.
- All seven are required. `onboardedAt` and Clerk's `onboarded` are still not set.
- No migration in this part.

## Review Focus

1. Smart quotes, emoji and accents in a question: counted and saved correctly, and "What’s" is treated like "What's". (Task 1)
2. Ordinary questions that look like a blocked one, such as "What's the best address you've ever heard in a speech?" or "What would you tell your 20-year-old self about work?": allowed. (Task 1)
3. Saving the same question from two tabs: one current row per position, no error page. (Task 3)
4. Opening question 5 when question 3 is missing: sent to 3. (Task 3, Task 4)
5. Going back and saving without changing anything: no extra version. (Task 3)

## Files

| File | Responsibility |
|---|---|
| `src/lib/question-rules.ts` | Length, block rules, advice. Pure |
| `data/question-library.csv`, `scripts/load-library.mjs` | The library and its loader |
| `src/server/services/questions.ts` | Save, list, library reads |
| `src/server/services/onboarding.ts` | Progress now includes questions |
| `src/server/actions/onboarding.ts` | Adds `submitQuestion` |
| `src/app/onboarding/questions/[position]/*` | The screen and its parts |

---

### Task 1: Question rules

**Files:** Create `src/lib/question-rules.ts`; Test `tests/unit/question-rules.test.ts`

**Interfaces — Produces:**
- `QUESTION_MIN = 10`, `QUESTION_MAX = 200`
- `normalizeQuestion(text: string): string` — trims, collapses whitespace, straightens curly quotes
- `type BlockReason = "too_short" | "too_long" | "link" | "contact" | "asks_identity"`
- `blockReason(text: string): BlockReason | null`, `BLOCK_MESSAGES: Record<BlockReason, string>`
- `type Advice = { kind: "closed" | "short" | "not_a_question" | "worn_topic"; message: string; example?: string }`
- `adviceFor(text: string): Advice | null` — at most one, in the order of the `kind` list

- [ ] **Step 1: Write the failing tests**

| Input | Expected |
|---|---|
| `"Do you like to read?"`, `"Are you a morning person?"`, `"Have you traveled much?"` | advice `closed` |
| `"Can you tell me about a time you felt brave?"` | no `closed` advice |
| `"What's your job?"` | `short` |
| `"Tell me about your favorite teacher and why they mattered."` | no advice |
| `"I like long walks on the beach at night"` | `not_a_question` |
| `"What is your favorite color and why do you like it?"` | `worn_topic`, with an `example` |
| `"What is your favorite book and why?"` | no advice (it is the founder's "Better" example) |
| the founder's "Best" example | no advice, not blocked |
| `"See https://x.co what do you think?"`, `"Have you seen mysite.com yet?"` | `link` |
| `"Can you text me at 212 555 0142?"`, `"Will you email me@example.com?"`, `"Will you add me @somebody on there?"` | `contact` |
| `"What is your home address?"`, `"Where do you work?"`, `"What's your phone number?"`, `"What's your Instagram?"`, `"What is your full name?"`, `"Where exactly do you live?"` | `asks_identity` |
| both Review Focus 2 examples, `"What did your first job teach you about people?"`, `"What made the place you grew up feel like home?"` | not blocked |
| 9 characters / 201 characters | `too_short` / `too_long` |
| every library question | not blocked, no advice |

- [ ] **Step 2:** Run → FAIL. Implement with small, named patterns; each has a one-line comment giving an example it catches.
- [ ] **Step 3:** Messages say what to do, e.g. `closed`: "This can be answered with yes or no. Try starting with \"What\" or \"How\"." `asks_identity`: "Questions can't ask for details that identify someone. You can swap those after you both choose to connect."
- [ ] **Step 4:** Run → PASS. **Commit** `feat: question rules and advice`

### Task 2: Library and loader

**Files:** Create `data/question-library.csv` (drafted, supplied), `scripts/load-library.mjs`; Modify `scripts/migrate-deploy.mjs`; Test `tests/unit/library.test.ts`

**Interfaces — Produces:**
- CSV columns `id,category,depth,text` with a header. Ids are fixed UUIDs, never reused, so edits keep their identity
- `readLibrary(): { id: string; category: string; depth: number; text: string }[]`
- `loadLibrary(query): Promise<number>` → rows in the file. Upserts by id; rows no longer in the file become `active = false`, never deleted

- [ ] **Step 1: Write the failing tests.** Ids unique; texts unique ignoring case; categories are exactly playful, curiosity, values, memory, imagination, craft; depths 1–3; at least 3 questions for every category and depth; every text 10–200 characters. Loading twice leaves the same rows; editing one text updates it in place; dropping one makes it inactive; putting it back makes it active.
- [ ] **Step 2:** Run → FAIL. Implement, call it in `migrate-deploy.mjs` after the zip data, log only the count.
- [ ] **Step 3:** Run → PASS. Repeat the disposable-Postgres check. **Commit** `feat: starter question library`

### Task 3: Saving questions

**Files:** Create `src/server/services/questions.ts`; Modify `src/server/services/onboarding.ts`, `src/server/actions/onboarding.ts`; Test `tests/unit/questions.test.ts`, `tests/unit/onboarding.test.ts`

**Interfaces — Produces:**
- `currentQuestions(db, userId): Promise<{ position: number; text: string; libraryId: string | null }[]>` ordered by position
- `libraryQuestions(db): Promise<{ id; category; depth; text }[]>` — active only
- `saveQuestion(db, userId, { position, text, libraryId? }): Promise<void>`
- `OnboardingStep` gains `"questions"` between `"location"` and `"done"`
- `getProgress(db, viewer): Promise<{ step: OnboardingStep; question: number | null }>` — `question` is the first missing position
- Action `submitQuestion({ position, text, libraryId })`

- [ ] **Step 1: Write the failing tests**

| Test | Assertion |
|---|---|
| first save | one current row, `pending`, source `custom`, event props exactly `{ step: "question", position: 1 }` |
| from the library, unchanged | source `library`, `libraryId` set |
| from the library, edited | source `custom`, `libraryId` kept |
| unknown or inactive `libraryId` | saved as `custom` with no `libraryId` |
| changed text | new current row; old row `isCurrent = false` with `supersededAt` |
| same text again | no new row, no new event |
| two saves at once | exactly one current row for that position |
| blocked text | `ActionFailure("invalid_input", BLOCK_MESSAGES[...])`, nothing saved |
| repeat of another position, ignoring case and final punctuation | `invalid_input`: "You've already used this question. Try a different one." |
| position 3 while 2 is missing | `conflict` |
| position 0 or 8 | `invalid_input` |
| no zip yet, or status not active | `conflict` |
| `getProgress` | no zip → `location`; questions 1, 2, 4 saved → `questions`, 3; seven saved → `done`, null |

- [ ] **Step 2:** Run → FAIL. Implement in one transaction that first locks the profile row (`FOR UPDATE`), so simultaneous saves take turns.
- [ ] **Step 3:** Run → PASS. **Commit** `feat: save versioned questions`

### Task 4: The question screen

**Files:** Create `src/app/onboarding/questions/[position]/page.tsx` and its client components; Modify the guard, the done page, `README.md` if scripts change

- [ ] **Step 1: Page.** `/onboarding/questions/1`–`7`; anything else is a 404. A later question than the first missing one redirects to that one. Earlier ones open with the saved text.
- [ ] **Step 2: Screen,** following the spec's sketch: "Question 3 of 7" with progress dots, prompt "What would you ask someone to really get to know them?", text box, live counter, one piece of advice, guide, library, Back, and "Save & next".
  - Question 1 adds: "This is the only question people see before they answer, so make it one you'd love to read answers to."
  - Question 7 is headed "Your final question" and adds: "This is the last thing you'll ask. It's a good place for something that matters to you."
- [ ] **Step 3: Guide.** The founder's Bad / Good / Better / Best examples from `legacy-2024:src/app/auth/profile/page.tsx`, with only spelling and spacing fixed. Open on question 1, collapsed afterwards.
- [ ] **Step 4: Library.** Filter by category and by depth, labeled Light, Medium and Deep. Choosing one fills the box. If the box already holds their own writing, ask before replacing it. Hide questions they've used.
- [ ] **Step 5: Drafts.** Unsaved text is kept in `localStorage` under `fq:draft:<userId>:<position>`, restored on return and cleared after saving. Everything still works if storage is unavailable.
- [ ] **Step 6: Advice** appears 600 ms after typing stops, in an `aria-live="polite"` region. Block messages use `role="alert"`.
- [ ] **Step 7: Done page.** "Your seven questions are saved. Next is your private profile. We're still building that part, so check back soon." with a link to review the questions.
- [ ] **Step 8:** Lint, typecheck, tests, build. **Commit** `feat: seven questions onboarding screen`
