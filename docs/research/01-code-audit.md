# Fourteen Questions: Technical Audit

- Repo: `/home/secondkeith/Projects/fourteen-questions` (branch `master`, private GitHub repo `figmental-corp/fourteen-questions`)
- HEAD: `75e8ff2` "Added loading state", 2024-12-26. 104 commits.
- Audit date: 2026-12-09. Node used locally: v22.22.2, npm 10.9.7.
- Nothing tracked was modified. Throwaway build copy and command logs are in this scratchpad folder (`tsc.txt`, `lint.txt`, `build.txt`, `build-nolint.txt`, `build-nochecks.txt`, `outdated.txt`, `audit.json`).

---

## TL;DR

- **This is a clickable UI mock-up sitting on top of a draft schema. It is not a working product.** Every tRPC router except `profile` returns hard-coded mock data. No page writes anything to the database. Profile setup, the one place that has a real mutation (`profile.setProfile`), never calls it.
- **HEAD does not build.** `next build` fails on ESLint errors (9 errors). With lint skipped, it fails on a TypeScript error that the last commit introduced. Skip both and it compiles. The Dec 26 2024 commits were never deployable, so whatever is live on Vercel comes from an earlier commit.
- **The last commit's auth middleware is broken.** It looks up `users.id` using the Clerk user ID, but the Clerk ID is stored in `users.clerk_id`. It also has no exemption for `/auth/profile`. Once the DB is connected, every signed-in user gets an infinite redirect loop on every `/auth/*` page.
- **The dependencies are 2 years stale, and Next 14.2.15 and Clerk 5.6.0 both have critical advisories.** These include a middleware authorization bypass in each, and this app relies on middleware for route protection. `@vercel/postgres` is deprecated. npm audit reports 39 vulnerabilities (3 critical, 24 high).
- **A MongoDB Atlas connection string with a password is in git history** (2021, `.env.local.example`). The repo is private, but the credential should be treated as compromised and revoked.
- **The data model is a sensible start but covers only about a third of the concept.** It has no question ordering, no turn state, no save/hide, no connection types or overlap, no disconnect or block/report, and no profile content to reveal.
- **Verdict: rewrite on a fresh scaffold, and port a few pieces.** Bring over the domain vocabulary (quest/ion), the schema ideas, the profile question-writing UX copy, the discovery card interaction, and a handful of shadcn primitives. About 5–10% of the concept works end to end. Counting UI mock-ups, about 35–40% is visually sketched.

---

## 1. Stack inventory and upgrade path

Installed versions come from `package-lock.json` via `npm ls` / `npm outdated`. "Latest" is the npm registry as of today.

| Area | Installed | Latest | Gap | Upgrade difficulty |
|---|---|---|---|---|
| Next.js (App Router only, no `pages/`) | 14.2.15 | 16.5.1 | 2 majors | **Medium–High.** Next 15 made `cookies()`/`headers()` async (used in `src/app/messages/page.tsx:9` and `src/trpc/server.ts:16`) and moved to React 19. Next 16 renames `middleware.ts` to `proxy.ts`, removes `next lint`, makes Turbopack the default, and needs Node ≥20.9. The app code is small, so the work is mostly mechanical, but it touches every layer. |
| React | 18.3.1 | 19.3.1 | 1 major | Required by Next 15+. shadcn and Radix are fine on 19. Low effort on its own. |
| Clerk `@clerk/nextjs` | 5.6.0 | 7.12.4 | 2 majors | **Medium.** v6 made `auth()` async and changed `auth().protect()` to `await auth.protect()`. The pattern is used in `src/middleware.ts:15,21` and `src/server/api/trpc.ts:29`. v7 is another core bump. `afterSignOutUrl` on `<UserButton>` (`src/app/header.tsx:86`) has been deprecated since v5. **5.6.0 has a critical advisory: "Middleware-based route protection bypass" (<5.7.6).** |
| tRPC | 11.0.0-rc.482 | 11.36.9 (stable) | RC to stable | **Low–Medium.** `unstable_httpBatchStreamLink` is now `httpBatchStreamLink` (`src/trpc/react.tsx:5,50`). tRPC now recommends the new `@trpc/tanstack-react-query` integration over `@trpc/react-query` (the latter is at 11.28.5, lagging). This boilerplate is create-t3-app 7.36.2, and it's quicker to regenerate it than to patch it. |
| TanStack Query | 5.52 | 5.108 | minor | Trivial. |
| Drizzle ORM | 0.30.10 | 0.45.4 | 15 minors (pre-1.0, breaking) | **Medium.** The `drizzle-orm/vercel-postgres` driver (`src/server/db/index.ts:1`) should move to `drizzle-orm/neon-http` or `neon-serverless`. The object-returning table extra-config callback (`(table) => ({...})` in every schema file) is deprecated in favour of the array form. Relational queries got a v2 API. **High advisory: SQL injection via improperly escaped identifiers (<0.45.2).** |
| drizzle-kit | 0.21.4 | 0.31.11 | many | Snapshot format upgrade (`drizzle-kit up`). Only 2 migrations exist, so it's simpler to regenerate from scratch. |
| `@vercel/postgres` | 0.9.0 | 0.10.0 (**deprecated**) | — | npm deprecation message: "If you had an existing Vercel Postgres database, it should have been migrated to Neon as a native Vercel integration." Replace it with `@neondatabase/serverless` (already a transitive dep, 0.9.4) or `postgres`/`pg`. The env var shape (`POSTGRES_*`) also changes to `DATABASE_URL`-style. |
| shadcn/ui | "new-york" style, Tailwind 3 era (Sep–Oct 2024 copy-in) | CLI now targets Tailwind 4 + React 19 | — | The components are copied source, not a dependency. They keep working on TW3, but new `npx shadcn add` output assumes TW4. It's easier to re-add the ~12 components actually used than to migrate 48 files. |
| Tailwind CSS | 3.4.10 | 4.3.5 | 1 major | Medium (config moves to CSS). Optional. |
| Zod | 3.23.8 | 4.6.7 | 1 major | Low. Also has a high advisory (<4.6.6). `@hookform/resolvers` 3.9 to 5+/7 is needed for zod 4. |
| `@t3-oss/env-nextjs` | 0.10.1 | 0.13.11 | minor | Low. High advisory (≤0.12.0). |
| ESLint | 8.57 (eslintrc) | 10.x (flat config only) | 2 majors | Medium. `next lint` is gone in Next 16. Move to flat config with the `eslint` CLI, or switch to Biome. |
| TypeScript | 5.5.4 | 7.0.2 | — | 5.9 is a drop-in. 7 (native) is optional. |
| framer-motion | 11.11 | 15.x (now `motion`) | — | Low. |
| lucide-react | 0.445 | 1.89 | — | Low (some icon renames). |
| Node runtime | Not pinned (no `engines`, no `.nvmrc`) | — | — | Vercel uses the project-level Node setting. If it is still on 20.x (the late-2024 default), it is now deprecated on Vercel and must move to 22/24 before builds are blocked. Add `"engines": {"node": "22.x"}` or `24.x` explicitly. |

**Overall upgrade verdict.** About 1,500 lines of real app code are spread across this stack, so upgrading in place (Next 14→16, React 18→19, Clerk 5→7, Drizzle 0.30→0.45 plus a DB driver swap, tRPC RC→stable, ESLint 8→flat) costs about the same as scaffolding fresh and porting the code. A fresh scaffold also gets rid of the create-t3 template residue.

---

## 2. Data model

### 2.1 Files

- `src/server/db/schema.ts:1-5` is a barrel that re-exports `users.ts`, `questions.ts`, `quests.ts`, `ions.ts`, `messages.ts`.
- Migrations:
  - `drizzle/0000_dry_mandroid.sql` creates the old create-t3 `users` table (serial id, name, image).
  - `drizzle/0001_overrated_stranger.sql` reshapes it and adds the other four tables.
  - Both were generated 2024-10-31 / 2024-11-02 (`drizzle/meta/_journal.json`).

### 2.2 The entities, and what "quest" and "ion" mean

The names are a deliberate split of **quest-ion**. Evidence:

- Commit `89f3fa2`, "First draft of since quest ions page"
- The breadcrumb literally reads "Quest Ions" (`src/app/auth/quests/[questId]/page.tsx:54`, `src/app/auth/ions/[ionId]/page.tsx:64`)
- The route nesting `/auth/quests/[questId]` lists ions, and `/auth/ions/[ionId]` is a thread

| Table | Meaning (inferred from code and mocks) | Key columns |
|---|---|---|
| `users` (`users.ts:12-31`) | Private profile, revealed only on connection. | `id` text PK (app-generated UUID), `clerk_id` (unique), `email` (unique), `first_name`, `last_name`, `phone_number` (all NOT NULL), `profile_image` nullable. |
| `questions` (`questions.ts:6-22`) | One of a user's 7 authored questions. | `id`, `content`, `user_id` → users (cascade). |
| `quests` (`quests.ts:21-45`) | **A pairing between two strangers**: the whole 14-question journey. Starts when A answers B's first question in Discovery (`createQuest` is called from the Discovery "Send" button). | `status` enum `PENDING/ACTIVE/COMPLETED/DECLINED/CANCELLED`, `initiator_id`, `receiver_id`, unique `(initiator_id, receiver_id)`. |
| `ions` (`ions.ts:7-26`) | **One question being exchanged inside a quest.** A quest should hold 14 ions. Each ion is a thread. | `quest_id` → quests (cascade), `question_id` → questions. |
| `messages` (`messages.ts:6-26`) | **Posts within an ion thread.** The first message is the answer, and follow-ups are conversation (`mockMessages` in `src/references/message.ts` shows back-and-forth within one question). | `ion_id` → ions (cascade), `sender_id` → users, `content`. |

There is **no `answers` table**. An answer is just the first message in an ion from the non-author. `src/references/answer.ts` is only a Zod form schema (50–500 chars).

The UI mocks carry extra per-quest and per-ion fields that have **no column** in the schema:

- `unreadCount`, `customLabel`, `answeredQuestions` in `src/references/quest.ts:1-7`
- `type: "new" | "outbound" | "inbound"` in `src/references/ion.ts:3-10`

`outbound`/`inbound` can be derived from `question.user_id`. Unread and custom label cannot.

### 2.3 Can it support the concept's flow?

| Concept requirement | Supported? | Notes |
|---|---|---|
| User has exactly 7 questions | **No** | No position/ordinal column and no constraint. Nothing enforces 7. |
| "Only the first question is shared" | **No** | "First" can't be identified without an ordinal. `created_at` ties are likely when 7 are inserted together. |
| Answer a stranger's Q1 → create pairing | Partial | Quest + ion + message can represent it. Nothing makes it atomic and no procedure implements it. |
| Alternating 14-question state machine (whose turn, which question next, done at 14) | **No (derivable at best)** | No `turn`, `next_question_index`, or per-quest counters. You'd derive state by counting ions per author and joining to an ordinal that doesn't exist. No DB constraint stops a 15th ion, a duplicate question in one quest, or answering out of turn. |
| Uniqueness of a pairing | Partial | `unique(initiator_id, receiver_id)` (`quests.ts:39-42`) is directional. A→B and B→A can both exist. It also blocks ever re-pairing after a CANCELLED/DECLINED quest. |
| Discovery: random stranger Q1, excluding self, already-paired, hidden | **No** | No hide table. Exclusion would need joins that the missing ordinal breaks. "Random" at scale needs a plan (TABLESAMPLE or precomputed feed). |
| Save for later | **No** | No table. |
| Hide forever | **No** | No table. |
| Choose connection types (penpal, platonic, romantic, …) after 14 | **No** | No connection-type enum, no per-user-per-quest selection table. |
| Reveal overlap | **No** | Depends on the above. |
| Access each other's profiles after overlap | **No** | No "connection" entity and no visibility rule. The profile itself is only PII (name, phone, email, photo). There is no bio or other "profile" content worth revealing. |
| Disconnect (easy, immediate) | Weak | `CANCELLED` status could stand in, but there's no who/when, and no post-connection relationship to sever. |
| Block / report | **No** | Nothing. |
| Read state / notifications | **No** | No `last_read_at` per participant. The UI shows unread counts from mocks. |
| Account deletion | **Broken by FKs** | `questions` cascade on user delete, but `ions.question_id`, `quests.*_id` and `messages.sender_id` are `ON DELETE no action`, so deleting any user who has ever interacted fails. |

Other schema issues:

- `updated_at` has `defaultNow()` but no `$onUpdate`, so it is never maintained.
- IDs are `text` with app-side `crypto.randomUUID()`. The `uuid` type would be better.
- Migration `0001` alters the old `serial` id to `text` and leaves a dangling sequence default. It also adds NOT NULL columns without defaults, which only works on an empty table.
- `drizzle.config.ts:10` has `tablesFilter: ["fourteen-questions_*"]`, a leftover from the t3 table-prefix template. No table has that prefix, so `drizzle-kit push`/`pull` will not see the real tables. Only `generate` (snapshot-based) works correctly.
- PII columns (`phone_number`, `last_name`) are NOT NULL, which forces collecting a phone number at signup. That is a product decision baked into the schema.

**Verdict on the model:** the quest → ion → message hierarchy is the right *shape* and worth keeping as an idea. It needs at least these additions:

- `questions.position` (1–7, unique per user)
- Quest turn/progress fields, or a well-defined derivation
- A symmetric pair key
- `discovery_actions` (save/hide)
- `connection_preferences` with a connection-type enum
- `connections` (revealed, disconnected_at)
- `blocks`, `reports`
- Per-participant read markers
- Sane delete semantics (soft-delete users)

---

## 3. Feature completeness

### 3.1 Routes and pages

| Route | File | Concept step | Status |
|---|---|---|---|
| `/` | `src/app/page.tsx` | Landing / signup | **Done (static).** Hero, "how it works", Clerk `SignUpButton`. Metadata still says "Generated by create-t3-app" (`page.tsx:9`, `layout.tsx:14`). |
| Header / footer | `src/app/header.tsx`, `footer.tsx` | Nav | **Partial.** Links point to `#features` and `#about`, which don't exist. **There is no navigation to Discovery, Quests or Profile at all.** Footer Terms/Privacy link to `#`. `isMobile` starts `true`, so desktop gets a layout flash on hydration. |
| Sign-in / sign-up | Clerk modal, `NEXT_PUBLIC_CLERK_*_FORCE_REDIRECT_URL` | External auth | **Done** (Clerk-hosted). |
| `/auth/profile` | `src/app/auth/profile/page.tsx` | Profile + 7 questions | **Stub (UI only).** The form has 7 question textareas, name, phone, email and a picture upload. `onSubmit` does `console.log(values)` and then `router.push("/discovery")` (`page.tsx:95,100`), which is the wrong path (should be `/auth/discovery`) and 404s. `setProfile` is never called. Questions have no server procedure at all. Picture upload has no storage backend. It loads `getProfileOfCurrentUser`, an `onboardedProcedure` that throws `UNAUTHORIZED` for a user without a profile, i.e. every user who reaches onboarding. React Query retries 3 times, so the spinner lasts several seconds, and the fetched profile is never used to prefill (lint: `profile` unused). Default values read `useUser()` on first render, before Clerk has loaded, so fields usually start empty. |
| `/auth/discovery` | `src/app/auth/discovery/page.tsx` | Discovery: answer / save / hide | **Stub with good UX.** Animated card, 50–500 char answer with live counter, and Hide/Save/Send buttons. Data comes from `question.getRandomQuestion`, which picks from 15 hard-coded questions with a 1 s artificial sleep (`routers/question.ts:32-36`). Hide/Save only show a toast. Send calls `quest.createQuest`, which returns `{success:true}` and does nothing. Bug: `questionId` is never bound to the form. The hidden `<input>` at `page.tsx:134-138` is not registered, so the payload always sends `questionId: ""`, and the mock id is a number anyway. |
| `/auth/quests` | `src/app/auth/quests/page.tsx` | List of active pairings | **Stub (mock data).** Shows label, unread badge and n/14 progress. "Edit label" and "Connect" are `console.log` placeholders (`page.tsx:19-27`). |
| `/auth/quests/[questId]` | `src/app/auth/quests/[questId]/page.tsx` | Ions in a quest | **Stub (mock data).** Indexes `mockIons[questId]`. **This file contains the type error that breaks the build** (`page.tsx:38`, `<LoadingComponent />` without props after the last commit changed its signature). |
| `/auth/ions/[ionId]` | `src/app/auth/ions/[ionId]/page.tsx` | Question thread | **Stub (mock data).** Ignores the route param and always fetches `id: 1` (`page.tsx:18-20`). The breadcrumb hard-codes `/auth/quests/1`. Send builds a `newMsg` object and discards it (`page.tsx:30-45`). Auto-scroll sets `scrollTop` on the Radix ScrollArea root, not its viewport, so it doesn't scroll. |
| `/messages` | `src/app/messages/**` (~1,060 lines) | none | **Template.** This is the shadcn/ui "Mail" example copied verbatim: `data.tsx` has William Smith / "Meeting Tomorrow" etc., an account switcher, and resizable panels. Commit `e2e4354` says "One proposed layout for messaging. Not sure about this one." It is **not under `/auth`, so it's public**, and `JSON.parse` of a cookie at `page.tsx:12-17` will 500 on a malformed cookie. Delete it. |
| `/not-found` | `src/app/not-found.tsx` | — | Done. |
| Connection-type selection | — | Post-14 connect | **Missing.** |
| Overlap reveal / profile access | — | Reveal | **Missing.** |
| Disconnect | — | Disconnect | **Missing.** |
| Saved questions list | — | Save for later | **Missing.** |
| Block / report / moderation | — | Safety | **Missing.** |
| Notifications (email/push when it's your turn) | — | Implicit | **Missing.** |
| Settings / account deletion | — | Implicit | **Missing** (Clerk `UserButton` only). |

### 3.2 tRPC routers (`src/server/api/root.ts:12-17`)

| Procedure | Auth | Implementation |
|---|---|---|
| `question.getRandomQuestion` | public | Mock array plus 1 s sleep |
| `quest.createQuest` | public | No-op, returns `{success:true}` |
| `quest.getQuestsByUserId` | public | Mock plus 1 s sleep. Takes no user ID despite the name. |
| `ion.getIonsByQuestId` | public | Mock lookup by number |
| `ion.getIonWithMessages` | public | Always the same mock |
| `profile.getProfileOfCurrentUser` | onboarded | **Real DB.** Inner-joins questions with `limit(1)`, so it returns one question at most and `null` if the user has none. |
| `profile.setProfile` | protected | **Real DB.** Upsert on `clerk_id`. Never called by the UI. |

**Real backend logic: 2 procedures, about 45 lines.**

---

## 4. Code quality, bugs, security

### 4.1 Authentication and route protection

1. **Redirect loop in middleware (HEAD).** `src/middleware.ts:20-27` queries `eq(users.id, auth().userId || "")`, but the Clerk ID is stored in `users.clerk_id`, and `users.id` is a random UUID (`profile.ts:34`). The lookup therefore never matches, and every request to `/auth/*` redirects to `/auth/profile`. That route is itself protected, and `isProfileRoute` (`middleware.ts:11`) is defined but never used. Result: `ERR_TOO_MANY_REDIRECTS` for every signed-in user whenever the DB is reachable. If the DB errors, the `catch` logs and lets the request through, so the "must have a profile" gate fails open.
2. **DB query in Edge middleware on every authed navigation.** This adds a Postgres round-trip per page and bundles Drizzle into the 118 kB middleware. Prefer a Clerk `publicMetadata.onboarded` flag in the session claims, or check in a server layout.
3. **Known middleware bypass CVEs apply.**
   - Next 14.2.15 is in range for *"Authorization Bypass in Next.js Middleware"* (CVE-2025-29927, fixed 14.2.25): an `x-middleware-subrequest` header skips middleware entirely.
   - Clerk 5.6.0 is in range for *"Middleware-based route protection bypass"* (fixed 5.7.6).
   - Page protection here is **only** middleware. tRPC procedures do their own checks, so the data impact today is nil only because the data is mock.
4. `createTRPCContext` calls `auth()` (`trpc.ts:29`). `enforceUserIsAuthed` passes `ctx.auth` through without narrowing, so `ctx.auth.userId` is still `string | null` downstream (hence `as string` at `profile.ts:35`). Prefer passing a narrowed `userId`.
5. `enforceUserIsAuthedAndHasProfile` uses the imported `db` rather than `ctx.db` (`trpc.ts:130`). Minor, but it hurts testability.

### 4.2 Authorization (can user A read user B's data?)

- **Today:** no procedure takes another user's ID, so there's no IDOR. The only real procedures scope to the caller. This is because nothing is built, not because of any design.
- **No authorization layer is designed for what's coming.** The future `getIonWithMessages(id)` must verify the caller is a quest participant. A profile fetch must require a mutual overlapping connection that hasn't been disconnected. Discovery must never leak `user_id`/PII alongside a question. The current mock routers are all `publicProcedure`, so copy-pasting them forward would ship IDORs. Every router should start from an authed base procedure plus an explicit participant check (or Postgres RLS).
- `setProfile` (`profile.ts:19-49`) accepts any `email` from the client rather than using Clerk's verified email. Because `email` is unique, a user can squat someone else's address and block them from onboarding (the conflict on `email_idx` isn't handled and throws a raw 500). `phoneNumber` is only `min(10)`, with no format check. `profileImage` is an arbitrary string, so it's an SSRF/XSS vector if rendered later without validation.

### 4.3 Input validation

- Zod is used on every input that exists. The answer length (50–500) is shared between client and server (`src/references/answer.ts`), which is a good pattern.
- Question length validation (10–200) exists only on the client (`profile/page.tsx:54-61`). No server procedure for questions exists yet.
- No rate limiting, abuse controls or content moderation anywhere. For a stranger-messaging app that is a launch blocker, not a nice-to-have.

### 4.4 Secrets and env handling

- **Leaked credential in git history:** `mongodb+srv://localdev:<password>@fourteenquestions.q5kov.mongodb.net/...` in `.env.local.example`. It was introduced in `7bf97a3` (2021-01-07) and removed in `b2014a3` (2023-02-18). The repo is private, but **rotate or delete that Atlas user and cluster**. If the repo is ever made public, rewrite history (git-filter-repo) or start a fresh repo.
- No secrets in the current tree. `.env*` is git-ignored correctly (`.gitignore:33-34`).
- `.env.example` is stale and contradictory:
  - It refers to PlanetScale/MySQL (`.env.example:14-16`).
  - `POSTGRES_URL` is defined twice.
  - The placeholder `mysql://…` would fail the `.url()` check meant to catch it.
- `src/env.js:9-27` **requires** seven `POSTGRES_*` vars (`HOST`, `USER`, `PASSWORD`, `PRISMA_URL`, etc.) that no code reads. `@vercel/postgres` reads `POSTGRES_URL` straight from `process.env`, bypassing the validated `env` object. When moving to Neon, cut this down to `DATABASE_URL` (+ unpooled URL for migrations).
- `drizzle.config.ts` falls back to `""` when `POSTGRES_URL` is missing rather than failing loudly.
- The build requires all env vars, or `SKIP_ENV_VALIDATION=1`.

### 4.5 General quality

- **Lint:** 9 errors and 12 warnings. They are unused vars/imports, `any`, `||` vs `??`, `let` vs `const`, and redundant `as` casts in `middleware.ts`, `profile.ts`, `trpc.ts`. All were introduced in the final Dec 26 2024 commits.
- **Dead code:**
  - 26 of 48 `src/components/ui/*` files are unused, including accordion, carousel, command, drawer, menubar, sheet, table, toggle-group, etc.
  - Unused deps: `recharts`, `@tanstack/react-table`, `dotenv`, plus most Radix packages that back unused components.
  - `src/references/user.ts` is empty.
  - `clerkClient` is imported but unused (`trpc.ts:13`), as is the `cache` Map (`middleware.ts:7`).
- **Artificial latency:** the t3 timing middleware adds 100–500 ms of random delay in dev (`trpc.ts:89-93`) and logs every call in prod. On top of that, two routers have hard-coded 1 s sleeps.
- `src/app/layout.tsx:25-28` has an inline `<script>` "Firefox FOUC fix". It's a harmless hack, but it is raw inline script in the root layout, so it would need a CSP nonce later.
- `ClerkProvider` wraps `<html>`, which is fine. All `/auth` pages are `"use client"` with client-side tRPC fetches, and none use RSC prefetch/`HydrateClient`, even though the scaffolding exists (`src/trpc/server.ts`).
- **Positives:**
  - Strict TS with `noUncheckedIndexedAccess`.
  - Consistent `~/` alias.
  - Reusable generic `QuestionInput`/`TextInput` field components with a `createEnumFromFormSchema` helper for typed field names.
  - Constants extracted (`MIN/MAX_ANSWER_CHARACTERS`).
  - `aria-live` region on Discovery for screen readers.
  - Mobile-responsive layouts.

---

## 5. Tests, CI, deployment config

- **Tests:** none. No test runner, no test files, no `test` script.
- **CI:** none. No `.github/` directory. Lint and typecheck only run as part of `next build` on Vercel.
- **Vercel config:** no `vercel.json`. One existed in 2023 (with a wrong `outputDirectory: "dist"`) and was removed in `7e1b3ab`. There's no `engines`/`.nvmrc`, so the Node version is whatever the Vercel project is set to. Check it and move off 20.x. Deployment is plain Git integration; README points at the create-t3 Vercel guide.
- **Database migrations:** drizzle-kit scripts exist (`db:generate/migrate/push/studio`), but there's no migration step in the build or deploy, and the `tablesFilter` bug (§2.3) breaks `push`.
- **Vercel Postgres status:** the DB behind `POSTGRES_URL` was a Vercel Postgres store. Those were transitioned to Neon (Vercel Marketplace) in 2025. The owner should check the Vercel dashboard for whether that Neon project still exists or was suspended or deleted on the free tier. Nothing in the repo depends on data in it, since it holds at most test profiles.

---

## 6. Build and typecheck results (actual)

Commands were run against a clean `npm ci` (634 packages, took about 9 min).

| Command | Result |
|---|---|
| `npx tsc --noEmit` | **Fail (exit 2).** 1 error: `src/app/auth/quests/[questId]/page.tsx(38,26): TS2739 Type '{}' is missing the following properties from type '{ isLoading: boolean; children: ReactNode; }'`. It was introduced by HEAD `75e8ff2`, which made `LoadingComponent` take required props. |
| `npm run lint` | **Fail (exit 1).** 9 errors, 12 warnings (see `lint.txt`). |
| `SKIP_ENV_VALIDATION=1 npm run build` | **Fail.** Stops at "Linting and checking validity of types" on the ESLint errors. |
| Build of a scratch copy with `eslint.ignoreDuringBuilds` | **Fail** on the TS2739 type error above. |
| Build of a scratch copy ignoring lint and type errors | **Succeeds.** 8 routes, all dynamic. Shared JS 87 kB. Middleware 118 kB. `/messages` adds 44 kB. |
| `npm audit` | **39 vulnerabilities: 3 critical, 24 high, 11 moderate, 1 low.** Critical: `next` (middleware auth bypass CVE-2025-29927 plus later RCE/DoS advisories up to 15.5.x), `@clerk/nextjs` (middleware protection bypass), `cross-spawn`. High includes `drizzle-orm` (SQL injection in identifiers), `zod`, `@t3-oss/env-nextjs`, `drizzle-kit`, `postcss`, `ws`. Nearly all are fixed only by the major upgrades in §1. |
| `npm outdated` | 74 packages behind; see `outdated.txt`. |

The last three commits (Dec 26 2024: "Protect routes…", "Add profile service", "Added loading state") were never in a buildable state, so they were never deployed. Vercel's last successful deployment is from 2024-11-14 or earlier.

---

## 7. Verdict: salvage vs rewrite

### How much of the concept is implemented

| Concept step | Weight | Done |
|---|---|---|
| External auth | 5% | 100% (Clerk) |
| Profile + 7 questions saved | 15% | ~15% (form UI only; no persistence of questions; profile upsert exists but is unwired) |
| Discovery (random Q1, answer/save/hide) | 20% | ~15% (UI only, mock data) |
| Alternating 14-question threads | 25% | ~10% (UI mocks + table shapes) |
| Connection types + overlap + profile reveal | 15% | 0% (a "Connect" button that logs) |
| Disconnect | 5% | 0% |
| Safety (block/report/moderation), notifications | 15% | 0% |

That is **roughly 5–10% of the concept working**, i.e. persisted and end to end. Counting non-functional UI mock-ups, **about 35–40% is visually sketched**. The hard parts (the turn-based state machine, discovery feed selection, mutual-reveal authorization, safety) have not been started.

### Recommendation: **Rewrite on a fresh, current scaffold, and port selectively.**

Reasons:

- There are about 1,500 lines of real app code. Most of it is presentational and calls mock routers.
- Bringing it current means two Next majors, two Clerk majors, a deprecated DB driver, pre-1.0 Drizzle breaking changes and tRPC RC→stable. That is about the same effort as a new scaffold, and you'd still carry template debris: the shadcn Mail example, 26 unused UI components, create-t3 comments and metadata, the stale `.env.example`, and the `tablesFilter` bug.
- The schema needs redesign anyway (§2.3). Only 2 migrations exist and no real data needs preserving, so start migrations from zero.
- The auth/onboarding gate needs to be redone (§4.1) whatever happens.

### Worth keeping or porting

1. **Domain vocabulary and hierarchy:** Quest (pairing) → Ion (question thread) → Message. It's memorable, and the quest-ion pun is on-brand. Keep the names in the UI if you like them, but consider plainer names in code (`pairing`, `thread`) for future contributors.
2. **Schema ideas:**
   - quest status enum
   - per-question threads with free conversation inside each
   - indexes on FKs
   - `clerk_id` mapping kept separate from the internal user ID
   - Add the missing pieces listed in §2.3.
3. **Profile question-writing UX:** the Bad / Good / Better / Best question-quality ladder (`profile/page.tsx:142-160`), "Final Question" emphasis, and the private-information card ("only shared when you make a connection"). This is real product thinking.
4. **Discovery card interaction:** a single centered question, 50–500 char answer with a live counter, Hide / Save / Send, framer-motion exit direction per action, and an `aria-live` announcement. Port the component and wire it to real data.
5. **Quest list and thread layouts:** the n/14 progress, custom labels, inbound/outbound/new ion styling and the chat-bubble thread are good wireframes for the rebuild.
6. **Landing page copy** (`src/app/page.tsx`): "Ask & Answer → Gradual Reveal → Connect".
7. **Small utilities:** `createEnumFromFormSchema`, the generic RHF field wrappers, and the shared Zod constants pattern in `src/references/answer.ts`.
8. The **README "Guiding theories"** section, which should become the product brief.

### Throw away

`src/app/messages/**`, `src/references/*` mock data (keep the types only as a sketch), unused `components/ui/*`, `drizzle/` migrations, `src/env.js` Postgres var sprawl, `.env.example`, the middleware DB lookup, the t3 timing-delay middleware, and the dependency set as it stands.

### Must do regardless

- Revoke the MongoDB Atlas `localdev` credential from 2021.
- Check what's still deployed on Vercel. The live build is from 2024 with critical Next/Clerk CVEs. Take it down or redeploy patched.
- Confirm the Neon DB's status after the Vercel Postgres transition.
