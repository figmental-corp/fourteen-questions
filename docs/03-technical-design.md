# 03 · Technical Design

*Status: **Proposed, updated with founder decisions 2026-12-11.** Background reading: legacy code audit in [research/01-code-audit.md](research/01-code-audit.md), original from-scratch proposal in [research/04-design-proposal.md](research/04-design-proposal.md). That proposal predates the founder's decisions on Clerk, quest/ion naming, open threads, no deadlines, no post-reveal chat, and venues. **This doc wins.***

## 1. Approach: fresh scaffold, selective port (D-03)

Upgrading the 2024 code in place would mean two Next majors, two Clerk majors, a deprecated DB driver, pre-1.0 Drizzle breaks and moving tRPC from RC to stable. That costs about the same as a fresh scaffold, and the fresh scaffold drops the template debris.

1. Tag `75e8ff2` as `legacy-2024` and keep a `legacy-2024` branch.
2. Scaffold Next.js 16 on `master` in the same repo.
3. Port deliberately:

| Port | From |
|---|---|
| Discovery card UX (counter, Hide/Save/Send, motion, `aria-live`) | `src/app/auth/discovery/page.tsx` |
| Question-quality ladder, private-info card copy, 7-question form | `src/app/auth/profile/page.tsx` |
| RHF field wrappers, `createEnumFromFormSchema` | `src/app/auth/profile/_components/*`, `src/lib/` |
| Shared Zod constants pattern | `src/references/answer.ts` |
| Quest list (n/14, labels), quest → ion → thread layouts | `src/app/auth/quests/*`, `src/app/auth/ions/*` |
| Landing copy | `src/app/page.tsx` |
| **Domain names quest / ion / message** (D-30) | schema |

**Don't port:**

- `/messages` (shadcn Mail template)
- the mock data
- the 26 unused UI components
- the `env.js` sprawl
- the middleware DB lookup
- the t3 timing middleware
- the old migrations

## 2. Stack

| Concern | Choice | Notes |
|---|---|---|
| Runtime | Node.js 24 LTS (pin `engines`) | Node 20 is deprecated on Vercel |
| Framework | **Next.js 16 App Router**: RSC reads, Server Actions writes, `proxy.ts` | No tRPC (D-06). Add it or REST over the service layer if a native app ever comes. |
| Service layer | `server/services/*`, framework-agnostic, zod inputs | Unit-testable core |
| Database | **Neon Postgres** via Vercel Marketplace (D-07) | Shared Neon project, own `fourteen_questions` database (D-34). Move to a branch per preview before real users |
| ORM | **Drizzle (current)**, `neon-serverless` driver | Partial indexes, CHECKs, transactions |
| Auth | **Clerk (current major)** (D-04) | Hosted UI, bot protection, phone verification. Mirror users into `profiles` via the `user.created` / `user.deleted` webhook, keyed by `clerk_user_id`. Onboarding also creates the profile if the webhook hasn't arrived yet. A deleted account is wiped of private details and kept as a tombstone row. Store `onboarded` in `publicMetadata` so `proxy.ts` redirects without a DB call (fixes the legacy redirect-loop bug). |
| Verification | **Clerk phone verification** (SMS OTP) (D-13) | Required before the first answer. Strip VoIP numbers if Clerk/Twilio allows. |
| Geo | **US zip → centroid lat/lng table** (public Census ZCTA data, `data/zcta.csv`, loaded on each deploy by `scripts/load-zcta.mjs`) | Distances via the haversine formula in SQL, or PostGIS/`earthdistance` on Neon. No geocoding API needed for users. |
| Venues | **Places API** (Google Places or Foursquare, O-6) for non-partner suggestions, cached; **`venues` table** for partners | Midpoint + interest category search |
| Email | Resend + React Email | |
| Push | Web Push (VAPID) via queue consumer | PWA |
| Jobs | **Vercel Schedules sweeper** (every 15 min: nudges, choice timeouts, retention, meetup follow-ups) + **Vercel Queues** (moderation, notifications, analytics mirror) (D-08) | No per-turn timers needed now that there are no deadlines |
| AI | AI SDK 7 + **Vercel AI Gateway**: moderation classifier. The question coach is deferred (D-36) | Provider fallback, budgets |
| First-pass moderation | OpenAI moderation endpoint (free) + LLM structured classifier | Not Perspective API (shuts down 2026-12-31) |
| Bot defense | Clerk bot protection + Vercel BotID + Firewall rate rules | |
| Analytics | `domain_events` (truth) + PostHog mirror (private props stripped) | |
| Errors | Sentry + `@vercel/otel` | |
| UI | Tailwind 4 + shadcn/ui (re-added on demand) + Motion | |
| Images | **Vercel Blob (private)** for reveal photos, sent through a route that checks the viewer | Served only to matched connections |
| Tests | Vitest + Playwright | |
| Lint | Biome, or ESLint flat config | `next lint` was removed |

## 3. Code layout

```
src/
  app/(marketing)/               landing, guidelines, privacy, terms
  app/(app)/deck/
  app/(app)/quests/              inbox
  app/(app)/quests/[questId]/    the 14 ions
  app/(app)/quests/[questId]/ions/[ionId]/   thread
  app/(app)/connections/         revealed matches, hand-off, meetup suggestions
  app/(app)/you/                 questions, reveal profile, location, settings
  app/admin/review/              role-gated moderation queue
  app/api/webhooks/clerk/        user sync
  app/api/webhooks/resend/
  app/api/push/subscribe/
  app/api/jobs/sweeper/          Vercel Schedules target (private)
  proxy.ts                       Clerk: signed-out → sign-in; not onboarded → /onboarding
  server/db/schema/*.ts
  server/services/  quest.ts (pure state machine) · deck.ts · questions.ts · geo.ts
                    moderation.ts · reveal.ts · venues.ts · safety.ts · notify.ts · analytics.ts
  server/actions/*.ts            thin: auth → authz → zod → rate limit → service
  server/jobs/                   sweeper, queue consumers
  lib/pii/                       shared client+server detectors
  lib/ai/                        prompts, schemas, eval fixtures
  data/zcta.csv                  loaded on each deploy by scripts/load-zcta.mjs
  data/question-library.csv      loaded on each deploy by scripts/load-library.mjs (previews: only if empty)
```

### Rules

- `quest.ts` exposes pure transitions `(state, event) → { next, effects[] }`, with exhaustive unit tests.
- Every Server Action re-authenticates, authorizes, validates and rate-limits. **`proxy.ts` is never the authorization layer.**

## 4. Data model

Conventions:

- `uuid` v7 keys and `timestamptz` timestamps.
- Unordered pairs are stored as `(user_lo, user_hi)` with `CHECK (user_lo < user_hi)`.
- Deleted users: private details (birth date, zip, coordinates, name, questions) are erased and the row stays as a tombstone (`status = deleted`, `deleted_at`).

```ts
// ── enums ──────────────────────────────────────────────────────────────
connection_type  { penpal, platonic, romantic }          // romantic flag-gated (D-02)
quest_state      { open, choosing, matched, closed_no_match, declined, ended, removed }
end_reason       { end_kindly, disconnect, block, report, moderation, account_deleted }
mod_status       { pending, approved, needs_edit, held, rejected }
question_source  { custom, library, ai_assisted }

// ── people ─────────────────────────────────────────────────────────────
profiles {
  user_id uuid PK, clerk_user_id text UNIQUE NOT NULL
  status (active|suspended|banned|deleted|ineligible), birth_date date      -- 18+ checked in app; null until confirmed, never stored for under-18s
  phone_verified_at timestamptz                                      -- required before first answer
  zip char(5) → zcta.zip, radius_miles smallint NOT NULL DEFAULT 10 CHECK (2..50)
  lat, lng real                                                      -- copied from zcta centroid
  open_to connection_type[] NOT NULL DEFAULT '{penpal,platonic}'
  interests text[] DEFAULT '{}'                                      -- venue relevance (O-8)
  -- reveal profile (D-25): required at onboarding, shown only to matches
  first_name varchar(40), city varchar(80), photo_blob_key text   -- null until the profile step
  bio varchar(300), pronouns varchar(30), contact_methods jsonb      -- [{kind, value}]
  responsiveness real NOT NULL DEFAULT 1.0, strikes smallint DEFAULT 0, trust_level smallint DEFAULT 0
  last_active_at, onboarded_at, created_at, deleted_at
  INDEX (status, last_active_at)
}
zcta { zip char(5) PK, lat real, lng real, city text, state char(2) }  -- static seed

// ── questions (all 7 at onboarding, D-21) ─────────────────────────────
question_library { id, text varchar(200), category, depth smallint, active bool, answer_rate real }
questions {
  id uuid PK, user_id → profiles, position smallint CHECK (1..7), text varchar(200)
  source question_source, library_id NULL, mod_status, quality_score real
  is_current bool NOT NULL DEFAULT true, created_at, superseded_at
  UNIQUE (user_id, position) WHERE is_current
}

// ── discovery ─────────────────────────────────────────────────────────
discovery_pool { author_id PK, q1_id, eligible bool, open_slots smallint, pending_first_replies smallint,
                 impressions_7d int, responsiveness real, lat, lng, radius_miles, last_active_at }
deck_cards     { viewer_id, author_id, question_id, deck_date, position, last_action, shown_at, acted_at
                 PK (viewer_id, deck_date, position), UNIQUE (viewer_id, deck_date, author_id) }
viewer_marks   { viewer_id, author_id, kind ('save'|'hide'), question_id, created_at, expires_at
                 PK (viewer_id, author_id, kind) }
pair_history   { user_lo, user_hi, first_quest_id, created_at  PK (user_lo, user_hi) }
blocks         { blocker_id, blocked_id, created_at, source  PK (blocker_id, blocked_id) }

// ── quests (D-09, D-11, D-21, D-30) ───────────────────────────────────
quests {
  id uuid PK, host_id, guest_id, user_lo, user_hi, host_alias, guest_alias
  state quest_state NOT NULL DEFAULT 'open'
  answered_count smallint NOT NULL DEFAULT 0 CHECK (0..14)
  waiting_on uuid NULL               -- who owes the next answer (drives "Your move" + nudges)
  waiting_since timestamptz NULL     -- for the nudge cadence
  next_nudge_at timestamptz NULL     -- swept
  choice_deadline_at timestamptz NULL-- 7d after reaching 14 (missing choice = none)
  started_at, last_activity_at, completed_at, ended_at, ended_by, end_reason
  removed_from_view_at timestamptz   -- D-27: hidden for both immediately on end/block/report
  safety_purge_at timestamptz        -- +90d (extended while a report is open)
  version int NOT NULL DEFAULT 0
  CHECK (host_id <> guest_id), UNIQUE (user_lo, user_hi)
  INDEX (waiting_on) WHERE state='open'
  INDEX (next_nudge_at) WHERE next_nudge_at IS NOT NULL
  INDEX (host_id, state), INDEX (guest_id, state)
}
quest_question_sets {                -- D-21: both full sets snapshotted at quest start (locked)
  quest_id → quests, user_id, position smallint CHECK (1..7), text varchar(200), source_question_id
  PK (quest_id, user_id, position)
}
ions {                               -- the 14 question threads; created as each is asked
  id uuid PK, quest_id → quests, ordinal smallint CHECK (1..14)   -- H1=1, G1=2, H2=3, …
  asked_by uuid, question_text varchar(200)                       -- copied from quest_question_sets
  asked_at, answered_at NULL
  UNIQUE (quest_id, ordinal)
}
messages {                           -- answers and free-form replies inside an ion
  id uuid PK, ion_id → ions, quest_id, sender_id
  kind ('answer'|'reply'), body text CHECK (char_length(body) <= 2000)
  mod_status mod_status NOT NULL DEFAULT 'pending'
  created_at, delivered_at, read_at
  UNIQUE (ion_id) WHERE kind = 'answer'                  -- exactly one answer per ion
  INDEX (ion_id, created_at), INDEX (quest_id, created_at)
}
drafts {                             -- quest composer only; onboarding question drafts live only on the device
  user_id, scope_key, payload jsonb, updated_at, expires_at
  PK (user_id, scope_key)
}

// ── reveal & hand-off ─────────────────────────────────────────────────
connection_choices { quest_id, user_id, choices connection_type[], offered connection_type[], sealed_at
                     PK (quest_id, user_id) }        -- PRIVATE; column-encrypted
connections { id, quest_id UNIQUE, user_lo, user_hi, types connection_type[] CHECK (cardinality>0)
              status ('active'|'removed'), created_at, removed_at, removed_by }
meetups {                            -- the revenue event
  id, connection_id, venue_ref (venue_id | place_id), suggested_at, accepted_by_lo bool, accepted_by_hi bool
  met_reported_lo bool NULL, met_reported_hi bool NULL, coupon_id NULL, redeemed_at NULL
}
venues   { id, name, place_id, lat, lng, categories text[], is_partner bool, partner_status,
           boost_weight real DEFAULT 1.0, created_at }
coupons  { id, venue_id, title, terms, code, starts_at, ends_at, max_redemptions, active bool }
venue_impressions { id, venue_id|place_id, connection_id, position, is_partner, shown_at, clicked_at }

// ── safety, notifications, analytics ──────────────────────────────────
moderation_checks, reports (evidence jsonb), enforcement_actions, rate_limit_buckets,
push_subscriptions, notification_prefs, notification_outbox (dedupe_key UNIQUE),
domain_events (append-only), surveys
```

### Legacy mapping

| Legacy | New |
|---|---|
| `users` | Clerk user + `profiles` (last name and phone column dropped; Clerk holds the phone) |
| `questions` | `questions`, now with `position`, versioning and moderation |
| `quests` | `quests`, now with a symmetric pair, state and a nudge model |
| `ions` | `ions`, now with ordinals and locked question text |
| `messages` | `messages`, now with an answer/reply kind and moderation |

## 5. Critical flows

### 5.1 Start a quest (Guest answers Host's Q1)

As built: the two `profiles` rows are locked instead of `discovery_pool` (D-47), and messages are delivered as soon as they pass the built-in checks (D-49).

1. Lock both users' `discovery_pool` rows in a consistent order with `FOR UPDATE`.
2. Re-check the conditions:
   - the Guest is phone-verified and has a free slot;
   - the Host is eligible, has a free slot, and is under the pending-first-reply cap;
   - mutual radius still holds (off for now, D-39);
   - no pair history, blocks or hides exist.
3. If any check fails, save the draft and return `author_busy`.
4. Insert:
   - the `quests` row;
   - **both full question sets into `quest_question_sets`** (this is the lock, D-21). The Guest's set is the one they had when the Host's card was **first shown** to them, found from `questions.created_at` and `superseded_at` (D-46). A version sent back for a change is replaced by the newest usable one;
   - `ions` ordinals 1 (H1) and 2 (G1);
   - the answer `message` on ion 1 (pending moderation);
   - the `pair_history` row.
5. Update both pool counters. The Host's card leaves the deck when they are full.
6. After moderation approves the answer: deliver it, set `waiting_on = host`, `waiting_since = now()`, set `next_nudge_at`, notify the Host, and write a domain event.

### 5.2 Answer an ion

1. Lock the quest row.
2. Assert all of:
   - the caller is a participant;
   - the quest is `open`;
   - the ion has no answer;
   - the ion was asked *of* the caller (`asked_by ≠ caller`).
3. Insert the answer message (pending).
4. When it is approved:
   - Set `answered_at` and `answered_count++`.
   - If `answered_count < 14`, create the next ion from the caller's locked set, with ordinal = `answered_count + 1`, and set `waiting_on = other`.
   - If `answered_count = 14`, set `state = choosing`, `choice_deadline_at = now() + 7 days`, `waiting_on = NULL`.
5. Reset the nudge fields and notify.

### 5.3 Reply in an ion

Any participant can reply in any **answered** ion while the quest is `open` or `choosing`. Replies are moderated, rate-limited, update `last_activity_at`, and **do not** change `waiting_on`.

The UI shows the "Loving the conversation? Ion N is waiting" prompt when `replies_since_last_answer` crosses a threshold. This is computed in the query, not stored.

### 5.4 Sweeper (every 15 min, idempotent)

Built so far: a daily private job, `quest-purge`, which hard-deletes ended quests past `safety_purge_at`.

- **Nudges:** pick quests where `next_nudge_at <= now()`. Send the day-2 or day-5 nudge (with End kindly), or mark the quest *Quiet* at day 7+. Advance `next_nudge_at` and lower `responsiveness` for long waits. **There is no auto-close** (D-11).
- **Choice timeouts:** resolve `choosing` past `choice_deadline_at` (a missing choice counts as none).
- **Meetup follow-ups:** send "Did you meet?" about 3 days after a meetup is accepted, or 7 days after a match.
- **Retention:**
  - `closed_no_match` stops being user-visible after 30 days (D-26).
  - Rows past `safety_purge_at` are hard-deleted, unless a report is open.
- **Housekeeping:** prune rate-limit buckets and roll impression counters.

### 5.5 Reveal & hand-off

When the second choice is sealed, run in one transaction:

1. Compute `overlap = A ∩ B ∩ eligible(A,B)`. Romantic is eligible only if the flag is on and both people opted in.
2. If the overlap is non-empty, create the `connections` row and set the quest to `matched`.
3. If it is empty, set the quest to `closed_no_match`.

The choices themselves never leave this function, which deletes them at the end (D-50).

The reveal profile is shown only to an active connection. The photo is sent through a route that checks the viewer, never by a Blob URL.

### 5.6 Venue suggestions (D-29)

1. `midpoint = mean(lat, lng)` of the two zip centroids. The search radius is about the smaller of the two `radius_miles`, capped at 10.
2. Candidates come from partner `venues` within that radius, plus Places API results (cached per zip pair and category for 24 hours).
3. **Relevance gate:** the candidate's categories overlap the pair's shared interests (or a sensible default such as coffee or casual food), it is open, and it is within the distance limit.
4. **Rank:** `relevance × (is_partner ? boost_weight : 1)`. Partners never jump the relevance gate. Show 3–5, labeled **Partner** where applicable, with any active coupon.
5. **Log** impressions, clicks, acceptances, reported meetups and redemptions. This is the venue partners' reporting data.

## 6. Moderation

```
send → L0 zod/length → L1 deterministic (PII: phone incl. obfuscated, email, URL, @handles,
       platform keywords, address patterns, scam phrases) → L2 OpenAI moderation + LLM classifier
       (AI Gateway, structured output; context = question + recent messages)
     → allow | soft_block (inline edit, e.g. "contact info unlocks if you both connect")
       | hold (human queue) | block (+ strike) | crisis (resources + priority review)
```

- **Before the reveal:** contact details, PII requests and pushes to move off-platform are soft-blocked.
- **After the reveal:** there is no in-app messaging, so moderation covers only questions, answers, replies and reveal-profile fields (bio, photo).
- **Photos:** run on upload with an image moderation model and CSAM hash matching. They are visible only to matches.
- **Volume:** open threads mean more messages to screen than the original proposal assumed. The pipeline keeps L1 free and L2 cheap and small. Budget alerts are set in the AI Gateway.
- **Strike ladder:** warn → 7-day suspension → ban. Threats, child safety and scams lead to an immediate ban.
- **Bot and scam heuristics:**
  - near-identical answers across quests;
  - very fast long answers;
  - paste-heavy composition;
  - pushes to move off-platform;
  - many quests started right after verification.

## 7. Security & privacy

- **Authorization:**
  - Quest, ion and message access requires being a participant, and `removed_from_view_at` being null, or still ahead for `closed_no_match` (readable for 30 days, D-26). Use `visible` in `quests.ts`.
  - Profile access requires an active connection.
  - Deck responses carry an opaque card token and the Q1 text only. **They never include the author's ID, distance or zip.**
- **Location privacy:**
  - Zip codes are never shown before the reveal; after it, only the city.
  - Distance is used only for filtering, and the deck order is randomized, so position can't be used to triangulate someone.
  - Very small radii are disallowed (minimum 2 mi) to limit inference.
- **Self-reported reveal data (D-13):**
  - The reveal UI says age and photo are self-reported.
  - Phone verification is the only verification.
  - Re-evaluate selfie liveness checks before romance launches or if impersonation reports appear.
- **Sensitive data:**
  - `connection_choices` rows are deleted once the result is known (D-50), and never logged or sent to analytics.
  - Before romance launches: a CCPA SPI risk assessment and gender/orientation field protection.
- **Removal (D-27):**
  - Ending, blocking or reporting sets `removed_from_view_at` immediately for both people.
  - A sealed copy is kept until `safety_purge_at` (90 days, extended for open reports and for NCMEC preservation duties).
- **Rate limits:**

  | Action | Limit |
  |---|---|
  | Quests started | 5/day |
  | Answers | 30/hour |
  | Replies | 60/hour per quest |
  | Question edits | 30/day |
  | Coach calls (deferred, D-36) | 60/day |
  | Reports | 10/day |

- **Secrets:**
  - `vercel env`, with env vars validated at boot.
  - **Rotate the legacy Atlas credential.**
  - Rewrite git history before any public release.
- **Headers:** CSP with nonces, HSTS, `frame-ancestors 'none'`.

## 8. Environment

```
DATABASE_URL, DATABASE_URL_UNPOOLED                       # Neon
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, CLERK_WEBHOOK_SIGNING_SECRET
RESEND_API_KEY, EMAIL_FROM
VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY
AI_GATEWAY_API_KEY (or Vercel OIDC), OPENAI_API_KEY       # moderation endpoint
PLACES_API_KEY                                            # Google Places or Foursquare
BLOB_STORE_ID (OIDC on Vercel) or BLOB_READ_WRITE_TOKEN   # private Blob
POSTHOG_KEY, POSTHOG_HOST, SENTRY_DSN
```

## 9. Quality, CI & deployment

- **CI (GitHub Actions):**
  - typecheck, lint, Vitest;
  - Drizzle migration check;
  - AI eval set (on changes to `lib/ai/**`);
  - Playwright smoke test against the Vercel preview with a Neon branch DB.
- **Test priorities:**
  1. Quest state machine and ion ordering, including that locked sets ignore later edits.
  2. Slot and pending-cap races under parallel transactions.
  3. Mutual-radius filter correctness.
  4. Authorization for every action, including access after removal.
  5. PII detector fixtures.
  6. Choices never leak from the overlap function.
  7. Venue ranking never puts an irrelevant partner above a relevant non-partner.
- **Migrations:** `drizzle-kit generate` → review → `migrate` in a deploy step.
- **Deploy:** Vercel Git integration, per-PR previews, manual promotion during the beta.

## 10. Cost sketch (beta, about 200 users)

| Item | Estimate |
|---|---|
| Vercel Pro | $20/mo |
| Neon | $0–19/mo |
| Clerk | Free tier covers the beta (check the current MAU allowance) |
| SMS verification | About $0.05–0.10 per user, via Clerk's SMS pricing |
| Places API | Free credit and low volume (cached) |
| LLM moderation | A few dollars a month with a small model |
| Resend, PostHog, Sentry | Free tiers |
| **Total** | **About $50–100/mo** |
