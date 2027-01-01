# Onboarding Part 1 (Age & Zip) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new user confirms they are 18+, gives a zip code, and can stop and resume; under-18s are blocked; deleted accounts are wiped.

**Architecture:** Each step is its own page under `/onboarding`. Pages call one guard that loads the viewer and redirects to the first incomplete step, worked out from saved data. Writes go through `action()` into `src/server/services/onboarding.ts`. Zip coordinates ship as a CSV in the repo, loaded during deploy after migrations.

**Tech Stack:** Next.js 16.5 App Router, React 19, Clerk 7, Drizzle on Neon, zod 4, Vitest 5, PGlite (new dev dependency: in-process Postgres for tests, no Docker in CI).

**Spec:** `docs/superpowers/specs/2027-01-01-onboarding-design.md` (Flow, Part 1, Deleting an account, Rules that apply throughout)

## Global Constraints

- Read the matching guide in `node_modules/next/dist/docs/app/` before writing Next.js code.
- Every Server Action goes through `action()` with `{ allowNotOnboarded: true }`.
- Birth date, zip and coordinates never appear in events, logs, URLs or error messages.
- Age is 18+, calculated on the server from the calendar date in `America/Los_Angeles`.
- An under-18 birth date is never stored.
- `onboardedAt` and Clerk's `onboarded` are not set in this part.
- The migration only adds `ineligible` to `account_status`. Nothing in the same migration may use the new value (Postgres forbids it in one transaction).
- Before each commit: `npm run lint && npm run typecheck && npm test`.

## Review Focus

1. Pasting `11216-1234` or ` 11216 `: accepted as `11216`. (Task 3)
2. Impossible or absurd dates (`2001-02-30`, next year, 1850): a field error, never an age. (Task 1, Task 3)
3. Double-tapping "Yes, that's right", or confirming in two tabs: one saved birth date; the second attempt can't change it. (Task 3)
4. A blocked user calling the save actions directly, or opening `/onboarding/location`: refused, sent to the closed page. (Task 3, Task 5)
5. Clerk sending `user.deleted` twice, or for someone with no profile: succeeds quietly. (Task 4)

## Files

| File | Responsibility |
|---|---|
| `src/lib/age.ts` | Pure date and age rules, shared by browser and server |
| `src/lib/site.ts` | `SUPPORT_EMAIL` |
| `src/server/services/onboarding.ts` | Create profile, save steps, next step |
| `src/server/services/account.ts` | Wipe a deleted account |
| `src/server/actions/onboarding.ts` | The two Server Actions |
| `src/app/onboarding/_lib/guard.ts` | `requireStep()` for pages |
| `src/app/onboarding/{page,age/*,location/*,done/*,closed/*}` | Screens |
| `data/zcta.csv`, `scripts/build-zcta.py`, `scripts/load-zcta.mjs` | Zip data, how it was made, how it loads |
| `tests/helpers/db.ts` | PGlite database with the real migrations applied |

---

### Task 1: Age rules

**Files:** Create `src/lib/age.ts`; Test `tests/unit/age.test.ts`

**Interfaces — Produces:**
- `MIN_AGE = 18`
- `todayPacific(now?: Date): string` → `YYYY-MM-DD`
- `ageOn(birthDate: string, today: string): number`
- `isPlausibleBirthDate(birthDate: string, today: string): boolean` — a real calendar date, not in the future, age ≤ 120

- [ ] **Step 1: Write the failing tests**

```ts
// ageOn
expect(ageOn("2009-01-01", "2027-01-01")).toBe(18); // birthday today
expect(ageOn("2009-01-02", "2027-01-01")).toBe(17); // birthday tomorrow
expect(ageOn("2008-02-29", "2026-02-28")).toBe(17); // leap day turns on Mar 1
expect(ageOn("2008-02-29", "2026-03-01")).toBe(18);
// todayPacific: 07:59Z on Jan 1 is still Dec 31 in Los Angeles
expect(todayPacific(new Date("2027-01-01T07:59:00Z"))).toBe("2026-12-31");
expect(todayPacific(new Date("2027-01-01T08:00:00Z"))).toBe("2027-01-01");
// isPlausibleBirthDate, today = "2027-01-01"
// true: "1990-06-15", "2008-02-29"; false: "2001-02-30", "2027-01-02", "1850-01-01", "", "06/15/1990"
```

- [ ] **Step 2:** `npx vitest run tests/unit/age.test.ts` → FAIL, module not found
- [ ] **Step 3: Implement.** Compare date strings by parts; don't build local-time `Date` objects. `todayPacific` uses `Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" })`.
- [ ] **Step 4:** Same command → PASS
- [ ] **Step 5: Commit** `feat: age rules for the 18+ check`

### Task 2: Zip data and its loader

**Files:** Create `data/zcta.csv`, `scripts/build-zcta.py`, `scripts/load-zcta.mjs`, `tests/helpers/db.ts`; Modify `scripts/migrate-deploy.mjs`, `package.json`; Test `tests/unit/zcta.test.ts`

**Interfaces — Produces:**
- `data/zcta.csv`: `zip,lat,lng`, no header, 4 decimal places, 33,791 rows from the Census 2025 ZCTA gazetteer (`GEOID`, `INTPTLAT`, `INTPTLONG`; the source is pipe-delimited)
- `readZcta(): { zip: string; lat: number; lng: number }[]`
- `loadZcta(query: (sql: string, params: unknown[]) => Promise<{ rows: any[] }>): Promise<number>` → rows written, `0` if the table already has the same count
- `createTestDb(): Promise<{ db: Db; query; close(): Promise<void> }>` — PGlite with `drizzle/` migrations applied, same `snake_case` casing as the app

- [ ] **Step 1:** `npm i -D @electric-sql/pglite`. Write `build-zcta.py` (input zip path, output csv path) and generate the CSV.
- [ ] **Step 2: Write the failing tests**

```ts
const rows = readZcta();
expect(rows).toHaveLength(33791);
expect(rows.every((r) => /^\d{5}$/.test(r.zip))).toBe(true);
expect(rows.find((r) => r.zip === "11216")).toEqual({ zip: "11216", lat: 40.6808, lng: -73.9492 });
expect(rows[0].zip).toBe("00601"); // leading zeros survive
// against createTestDb()
expect(await loadZcta(query)).toBe(33791);
expect(await loadZcta(query)).toBe(0); // safe to re-run
```

- [ ] **Step 3:** Run → FAIL. Implement: one `INSERT … SELECT FROM unnest($1::text[], $2::real[], $3::real[]) ON CONFLICT (zip) DO UPDATE`. Never delete rows; profiles reference them.
- [ ] **Step 4:** In `migrate-deploy.mjs`, call `loadZcta` after `migrate()`, inside the existing lock, and log the count.
- [ ] **Step 5:** Run → PASS. Repeat the disposable-Postgres check of `npm run db:migrate:deploy`, twice: 33,791 then 0.
- [ ] **Step 6: Commit** `feat: load US zip coordinates on deploy`

### Task 3: Onboarding service and actions

**Files:** Modify `src/server/db/schema/enums.ts` (add `"ineligible"` after `"deleted"`), generate `drizzle/0001_*.sql`; Create `src/server/services/onboarding.ts`, `src/server/actions/onboarding.ts`; Modify `src/app/api/webhooks/clerk/route.ts`; Test `tests/unit/onboarding.test.ts`

**Interfaces:**
- Consumes: Task 1 functions, `createTestDb`, `recordEvent`, `ActionFailure`
- Produces:
  - `type OnboardingStep = "age" | "location" | "done"`
  - `nextStep(p: Pick<Viewer, "birthDate" | "zip">): OnboardingStep`
  - `ensureProfile(db: Db, clerkUserId: string): Promise<Viewer>` — inserts or returns the existing row; records `signup_completed` only when it inserts, in the same transaction
  - `saveBirthDate(db: Db, userId: string, birthDate: string, now?: Date): Promise<"eligible" | "ineligible">`
  - `saveZip(db: Db, userId: string, zip: string): Promise<void>`
  - Actions `submitBirthDate({ birthDate })` and `submitZip({ zip })`

- [ ] **Step 1: Write the failing tests**

| Test | Assertion |
|---|---|
| `nextStep` | no birth date → `age`; birth date only → `location`; both → `done` |
| `ensureProfile` called twice at once | same `userId`, one row, one `signup_completed` event |
| `saveBirthDate` adult | `"eligible"`, date stored, event `onboarding_step_completed` with props exactly `{ step: "age" }` |
| `saveBirthDate` under 18 | `"ineligible"`, `status = "ineligible"`, `birthDate` null, event `onboarding_ineligible` with props `{}` |
| `saveBirthDate` a second time | throws `ActionFailure("conflict")`, first date unchanged |
| `saveBirthDate` when already ineligible | throws `ActionFailure("conflict")`, status unchanged |
| `saveBirthDate("2001-02-30")` | throws `ActionFailure("invalid_input")`, nothing stored |
| `saveZip("11216")` | zip, lat and lng copied from `zcta`; event props `{ step: "location" }` |
| `saveZip("00000")` | throws `ActionFailure("invalid_input", "We don't recognize that zip. Try the one where you live, or a neighbor's.")` |
| `saveZip` before a birth date is saved | throws `ActionFailure("conflict")` |
| exported `zipSchema` | `"11216-1234"` and `" 11216 "` → `"11216"`; `"1121"`, `"abcde"` fail |

- [ ] **Step 2:** Run → FAIL. `npm run db:generate`; confirm the SQL is a single `ALTER TYPE … ADD VALUE`.
- [ ] **Step 3: Implement.** Writes use one conditional `UPDATE … WHERE status = 'active' AND birth_date IS NULL` and check the returned row, so simultaneous attempts can't both win. Extend `ActionError` only if needed; `invalid_input` exists. The actions file starts with `"use server"` and exports only async functions, so `zipSchema` lives in the service.
- [ ] **Step 4:** Switch the webhook's `user.created` branch to `ensureProfile`. Keep the metadata stamp as it is.
- [ ] **Step 5:** Run → PASS. **Commit** `feat: save birth date and zip during onboarding`

### Task 4: Wipe deleted accounts

**Files:** Create `src/server/services/account.ts`; Modify `src/app/api/webhooks/clerk/route.ts`; Test `tests/unit/account.test.ts`

**Interfaces — Produces:** `eraseAccount(db: Db, clerkUserId: string): Promise<void>`

- [ ] **Step 1: Write the failing tests.** Seed a full profile and two questions, erase, then assert: `status = "deleted"`; `deletedAt` set; null `birthDate`, `zip`, `lat`, `lng`, `firstName`, `city`, `bio`, `pronouns`; `contactMethods` and `interests` equal `[]`; no questions left. Erasing again keeps the original `deletedAt`. Erasing an unknown id resolves. Another user's data is unchanged.
- [ ] **Step 2:** Run → FAIL. Implement in one transaction. `photoBlobKey` is left alone until part 3 deletes the file, with a comment saying so.
- [ ] **Step 3:** Use it in the webhook's `user.deleted` branch. Run → PASS. **Commit** `feat: erase private details when an account is deleted`

### Task 5: Screens

**Files:** Create everything under `src/app/onboarding/` listed above, and `src/lib/site.ts`; Modify `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/(app)/deck/page.tsx`, `tests/e2e/smoke.spec.ts`, `README.md`

**Interfaces — Consumes:** `submitBirthDate`, `submitZip`, `nextStep`, `ensureProfile`, `ageOn`, `todayPacific`
**Produces:** `requireStep(step: OnboardingStep): Promise<Viewer>` — no session → sign-in; creates the profile if the webhook hasn't arrived; `status !== "active"` → `/onboarding/closed`; a step past the first incomplete one → that step; otherwise the viewer

- [ ] **Step 1: Guard and redirects.** `/onboarding` redirects to `/onboarding/<nextStep>`. Every page calls `requireStep` itself; don't put the check in a layout, because layouts don't re-run on navigation. `/onboarding/closed` sends active users back to `/onboarding`.
- [ ] **Step 2: Age page.** A native date input. "Continue" shows "You're 34, is that right?" with **Yes, that's right** and **Change it**; only Yes saves. Buttons are disabled while saving. Under 18 goes to the closed page. If already saved, show "You've confirmed you're 18 or older" and Continue, without the date.
- [ ] **Step 3: Location page.** One text field, `inputMode="numeric"`, `autoComplete="postal-code"`, prefilled if saved. Help text: "We never show your zip to anyone. We use it to suggest places to meet when you and a match live close enough."
- [ ] **Step 4: Done and closed pages.**
  - Done: "That's everything for now. Next you'll write your seven questions. We're still building that part, so check back soon."
  - Closed, for `ineligible`: "Fourteen Questions is for people 18 and older, so we can't open an account for you right now. If you entered the wrong date, email us at {SUPPORT_EMAIL}." For any other inactive status: "This account isn't available. Questions? Email {SUPPORT_EMAIL}."
- [ ] **Step 5: Accessibility.** Each field has a visible label; errors use `role="alert"` and `aria-describedby`; focus moves to the confirm question when it appears.
- [ ] **Step 6: Copy.** Remove "near you" and "nearby" promises from the landing page, site description and deck placeholder. The choice line becomes "penpals, activity partners or friends", and place suggestions are "when you live close enough".
- [ ] **Step 7: Check.** Add an e2e test that `/onboarding/location` requires sign-in. Run lint, typecheck, tests and a build with dummy keys. **Commit** `feat: age and zip onboarding screens`

### Task 6: Verify on the preview

- [ ] **Step 1:** With the founder's OK, push and open the pull request. Wait for green checks, and confirm the deploy log or a working zip save shows the data loaded.
- [ ] **Step 2:** With Clerk test accounts, check: full run; close the browser after age and resume at location; `11216-1234`; unknown zip; under-18 attempt, then returning and trying `/onboarding/location`; opening `/onboarding/done` too early; keyboard only; phone width.
- [ ] **Step 3:** Ask the founder to delete a test account in Clerk. A webhook "success" proves nothing, because the old production handler also returns 200. Check the row itself: birth date and zip are null and status is `deleted`. Also confirm which deployment the Clerk webhook endpoint targets (preview or production). Update the roadmap.
