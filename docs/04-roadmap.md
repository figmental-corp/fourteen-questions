# 04 · Development Roadmap

*Status: **Updated with founder decisions 2026-12-11.** Assumes one solo, part-time builder working about 10–20 hours a week (Q5).*

```
Phase 0  Housekeeping                         ~1 week
Phase 1  Concierge pilot (your metro)         ~4–6 weeks  ──┐ in parallel
Phase 2  Foundation build                     ~10–14 weeks ─┘
Phase 3  Cohort beta (your metro)             ~8 weeks
Phase 4  Venue partners & local growth        ongoing
Phase 5  Expansion options                    data-dependent
```

Each phase ends at a **gate**. Don't move past a gate on optimism.

---

## Phase 0: Housekeeping (week 1)

| # | Task | Status |
|---|---|---|
| 0.1 | **Revoke the MongoDB Atlas `localdev` credential and delete the cluster** (leaked in git history) | ✅ 2026-12-31 |
| 0.2 | **Take down or protect the old Vercel deployment** (2024 build with critical CVEs) | ✅ 2027-01-01 |
| 0.3 | Check the Neon project left from Vercel Postgres; delete it or reuse it (reused, D-34) | ✅ 2027-01-01 |
| 0.4 | Move the Vercel project off Node 20 | ✅ 2027-01-01 |
| 0.5 | Tag and branch `legacy-2024` at `75e8ff2` | ✅ 2027-01-01 |
| 0.6 | Founder decisions recorded (05 / 06) | ✅ 2026-12-11 |
| 0.7 | Delete the March 2026 product-team plan | ✅ 2026-12-11 |
| 0.8 | Record the launch metro name (O-1) and list 10–20 candidate venues (cafés, casual restaurants, activities) for later outreach | ☐ |

**Gate 0:** credential revoked and old deployment down.

---

## Phase 1: Concierge pilot in your metro (weeks 2–7)

**Goal:** test the loop, the open-thread format and **whether matches actually meet**, before the app exists. Cost is about $0.

- **Recruit about 40 adults** in your metro using a signup form that collects zip, radius, intent and all 7 questions. Use your own network, local community groups and newcomer groups.
- **Pair people by hand** using mutual radius. Run each quest in a shared doc or email thread per pair, relayed through you so it stays anonymous. Follow the alternating order, allow open replies, and send the nudges yourself.
- **A/B the identity treatment:** half the pairs see a first name and photo from the start; the other half stay anonymous until the reveal. This tests T3–T5.
- **Run the reveal** through a private form, announcing only the overlap. Then hand off contacts plus **2–3 hand-picked local venue suggestions**.
- **Measure:**
  - % of quests reaching 14;
  - days taken;
  - where pairs stall;
  - replies per ion;
  - end reasons;
  - match rate;
  - **meetup rate**;
  - "would you do another quest?"
- **Venue probe:** ask 3–5 local venues: "If we sent you first-meetup pairs, would you offer a coupon? Would you pay per visit or per month?"

**Gate 1:**

| Metric | Proceed | Rethink |
|---|---|---|
| Quests reaching 14 within 30 days | ≥ 35% | < 20%. Change pacing, nudges and the onboarding question quality. The 7 + 7 format itself stays fixed (D-23) |
| Platonic matches that meet within 3 weeks | ≥ 30% | < 10%. The hand-off or meetup step needs work, and that threatens the revenue model |
| "Would do another quest" | ≥ 60% | < 30% |
| Explicit endings vs. going quiet (unfinished quests) | ≥ 50% explicit | < 25% |
| Venues interested | ≥ 2 of 5 open to a coupon trial | 0. Rethink the revenue model before scaling |
| Moderation effort | Sustainable solo | Not sustainable: smaller cohorts or stricter filters |

---

## Phase 2: Foundation build (weeks 2–15, in parallel)

Vertical slices, each deployable to a preview.

### M2.1 Scaffold (2 weeks): exit met 2027-01-01; zip data, PostHog and Sentry still to do

- Next.js 16, TypeScript, Tailwind 4, shadcn, lint, Vitest, Playwright, GitHub Actions CI.
- Neon + Drizzle schema v1 ([03 §4](03-technical-design.md)), the first migration, and the ZCTA centroid seed.
- **Clerk:** sign-in, the webhook syncing users into `profiles`, an `onboarded` flag in metadata, and `proxy.ts` redirects.
- The `action()` wrapper, `domain_events`, PostHog and Sentry.
- **Exit:** sign in on a preview, get redirected to onboarding.

### M2.2 Onboarding & questions (2 weeks): built

- 18+ date-of-birth gate, Clerk phone verification, zip code.
- **All 7 questions:** starter library (about 100 to begin with), the ported quality ladder and built-in advice. The AI coach is deferred (D-36).
- Reveal profile with optional interests, and the photo stored in private Blob.
- **Exit:** a new user completes onboarding. Questions are stored as versioned rows with moderation status.

### M2.3 Moderation core (1–2 weeks)

- L1 PII detectors and L2 classifier with an eval set run in CI.
- ✅ Optional `/admin/review` page for questions, and *My questions* for editing them freely (D-44, D-45).
- Bios in the queue, and the strike ladder.
- Photo moderation.
- **Exit:** eval precision on hard blocks is 95% or better.

### M2.4 Quest engine (3 weeks), the heart of the build

- `quest.ts` state machine.
- Start quest with locked set snapshots. Answer an ion, which creates the next ion. Free-form replies.
- 5-slot cap and the pending-first-reply cap.
- End kindly / Disconnect / Block / Report, each of which removes the quest for both people.
- Quests inbox (*Your move / Their move / Choosing / Quiet / Closed*), quest view and ion thread view.
- Nudges from the sweeper.
- ✅ Built, except the nudges (D-48, D-49).
- **Exit:** two test users complete 14 ions end to end. Locked sets ignore later edits. Every ending path is covered by E2E tests.

### M2.5 Deck (1–2 weeks)

- `discovery_pool`, no distance filter yet (D-39), daily materialized deck, weighted random selection.
- Answer / Save / Hide / Skip / Report on the ported card UI.
- ✅ A working deck is built: 12 cards a day, answer, skip, hide, report (D-47). Save and weighting are left.
- **Exit:** with 30 seeded test users spread across zips, every filter and cap holds.

### M2.6 Reveal & hand-off (2 weeks)

- Add `activity_partner` to `connection_type` (D-37).
- Decide how to tell pairs who live far apart, without giving away where (D-39).
- Sealed choices, the overlap transaction, the reveal ceremony, kind close.
- Contact swap and Connections screen.
- **Venue suggestions** (activity-partner and friend matches, D-37): midpoint, Places API, relevance gate, partner boost and "Partner" labels. There are no partners yet, so it runs on manual seed rows.
- Meetup acceptance, the "Did you meet?" follow-up, and coupon display and redemption logging.
- **Exit:** a full E2E run from signup to quest to match to meetup suggestion to follow-up.

### M2.7 Launch hardening (1–2 weeks)

- Resend email, web push and the PWA manifest. Quiet hours.
- BotID and rate rules. CSP and headers.
- ✅ Photo clean-up (built early): a daily job deletes photo files no profile points at, and finishes deleted accounts that still have a photo key (D-41, D-43).
- ToS, privacy policy and guidelines (including venue-partner disclosure). US-only.
- NCMEC registration and SOP, the TAKE IT DOWN channel, export and delete.
- **Exit:** the safety checklist ([00 §4](00-viability-assessment.md)) is fully green.

**Gate 2:** safety checklist green, the E2E arc passes, Gate 1 results acceptable, and pilot learnings folded into the design (especially nudge cadence and hand-off).

---

## Phase 3: Cohort beta in your metro (about 8 weeks)

- **Season 1:** an invite-only cohort of 100–200 in the metro. Start everyone in the same week for density.
- **Monitor daily:**
  - funnel;
  - quiet-quest rate;
  - moderation queue;
  - deck exhaustion, which tells you whether the radius has enough density.
- **Venue pilots:** 2–3 partner venues with coupons. Track suggestions → acceptances → redemptions.
- **Experiments (behind flags):**
  - nudge cadence;
  - reply-count prompt threshold;
  - simultaneous answering (D-09);
  - default radius.

**Gate 3 (proceed to Phase 4):**

- 35% or more of quests complete.
- 30% or more of platonic matches meet.
- 30% or more of completers start another quest.
- Fewer than 2% of messages need moderation.
- Zero contact-info or scam leaks before the reveal.
- At least one venue sees enough redemptions to want to keep going.

**Pivot signals:**

- **Completion stays under 20%:** the open-thread format may be stalling quests. Test simultaneous answering or stronger nudges. The question count does not change.
- **Matches don't meet:** strengthen the hand-off (e.g. book a time slot directly, or offer group "Fourteen Questions nights" at partner venues).
- **Venues won't pay:** consider event partnerships or community licensing as revenue.

---

## Phase 4: Venue partners & local growth

- **Venue partner portal:**
  - profile, categories and coupons;
  - suggestion, click and redemption stats;
  - billing (Stripe) on the chosen model: per redemption, per suggestion or monthly (O-7).
- **Ranking:** partner boosting is tuned with a relevance gate and fairness caps.
- **Growth:** more neighborhoods and suburbs across the metro, then a second metro. User invites (never shown to the inviter).
- **Product:** question library grows to 300+ using answer-rate data, the coach improves, and an accessibility audit (WCAG 2.2 AA).

## Phase 5: Expansion options

| Option | Prerequisites |
|---|---|
| **Romantic option** (D-02) | Beta complete. Gender-balance data. Stronger verification (selfie liveness, revisit D-13). CCPA SPI risk assessment. Encrypted orientation data. Scam-education interstitial. More moderation capacity |
| **Limit by distance** (D-24, D-39) | Enough people in one metro that a 10-mile limit still fills a deck |
| **Filter by connection type**, e.g. only looking for penpals (D-37) | Enough people nearby that filtering doesn't empty the deck |
| **Hosted meetup nights** at partner venues | Venue demand, and matches that prefer group settings |
| **New metros** | A playbook from metro #1: recruit density first, then venues |
| **Native apps** | PWA retention data; an API over the service layer |
| **Community licensing** (universities, relocation programs) | Private cohorts, org admin |
