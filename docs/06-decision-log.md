# 06 · Decision Log

Lightweight ADRs. Statuses are **Proposed**, **Accepted** (by the founder), or **Superseded**. New entries go at the bottom; never delete an entry.

| ID | Decision | Status | Date | Source |
|---|---|---|---|---|
| D-01 | The service is free to users. Revenue comes from recommending first-meetup venues, with coupons and paid partner placement | **Accepted** | 2026-12-10 | Q1 |
| D-02 | Platonic is the main use case and penpal is available at launch. Romance is an option after the beta, behind a flag | **Accepted** | 2026-12-10 | Q2 |
| D-03 | Rewrite on a fresh scaffold in the same repo; keep a `legacy-2024` branch; port selected UX | **Accepted** | 2026-12-31 | research/01 §7 |
| D-04 | Auth: **Clerk** | **Accepted** | 2026-12-11 | Q15 |
| D-05 | Launch in the founder's own metro area | **Accepted** | 2026-12-10 | Q4 |
| D-06 | Next.js 16 App Router + Server Actions + typed service layer; no tRPC | Proposed | 2026-12-09 | research/04 §5.2 |
| D-07 | Neon Postgres (Vercel Marketplace) + current Drizzle | Proposed | 2026-12-09 | research/01 §1 |
| D-08 | Background jobs: a Vercel Schedules sweeper (nudges, retention) + Vercel Queues (notifications, moderation) | Proposed (revised) | 2026-12-11 | Q12 |
| D-09 | Quests alternate questions; each question opens a free-form ion thread; the UI nudges toward unanswered questions | **Accepted** | 2026-12-11 | Q7, Q8 |
| D-10 | 5 open quests max; the intro question leaves decks when the author is full | **Accepted** | 2026-12-11 | Q12b |
| D-11 | No deadlines or auto-close; nudges plus a one-tap "End kindly" | **Accepted** (supersedes the 72h turn-deadline proposal) | 2026-12-11 | Q12 |
| D-12 | Overlap-only reveal; connection choices are private and never sent to analytics | Proposed | 2026-12-09 | research/04 §1.8 |
| D-13 | Verification: phone only at launch; revisit before romance or if abuse appears | **Accepted** | 2026-12-11 | Q16 |
| D-14 | Pre-delivery moderation (L1 deterministic + L2 LLM via AI Gateway); no Perspective API | Proposed | 2026-12-09 | research/03 §4.6 |
| D-15 | US only, 18+ | **Accepted** | 2026-12-11 | Q3, Q18 |
| D-16 | No fake or seeded activity, ever | Proposed | 2026-12-09 | research/03 |
| D-17 | Safety is never a paid feature; users never pay for slots, peeks or deck priority | Proposed | 2026-12-09 | — |
| D-18 | A concierge pilot (about 40 people) runs before the cohort beta | Proposed | 2026-12-09 | research/02 §6.3 |
| D-19 | North Star = first meetups per completed quest, plus users who return to start a new quest | Proposed (revised) | 2026-12-11 | Q1, Q2 |
| D-20 | `domain_events` in Postgres is the analytics source of truth; PostHog mirror with private props stripped | Proposed | 2026-12-09 | research/04 §7 |
| D-21 | All 7 questions are written at onboarding (library allowed). The set is locked per quest when it starts; edits apply only to future quests | **Accepted** | 2026-12-11 | Q9 |
| D-22 | The March 2026 product-team plan was deleted; `docs/` is the source of truth | **Accepted, done** | 2026-12-11 | Q22 |
| D-23 | 7 + 7 is strictly fixed; drop-off is handled by UX and pacing only | **Accepted** | 2026-12-11 | Q6 |
| D-24 | Discovery requires a mutual radius: each user is within the other's zip-code radius | **Accepted**, paused by D-39 | 2026-12-10 | Q3 |
| D-25 | Reveal requires first name, age, town/city and photo; bio and other fields are optional | **Accepted** | 2026-12-11 | Q10 |
| D-26 | No overlap means a kind close; the transcript is readable for 30 days | **Accepted** | 2026-12-11 | Q11 |
| D-27 | Disconnect, block or report removes the quest for both users; the server keeps a sealed safety copy for 90 days | **Accepted** | 2026-12-11 | Q14 |
| D-28 | No lock-in: after a match, hand off contact info and a meetup suggestion; no in-app chat after the reveal | **Accepted** | 2026-12-10 | Q2 |
| D-29 | Venue suggestions are a mix of nearby spots and partners, with partners labeled. Once partners exist, favor them when interests and location match | **Accepted** | 2026-12-11 | Q19 |
| D-30 | Keep quest/ion naming in code and UI | **Accepted** | 2026-12-11 | Q21 |
| D-31 | Polarization is measured, not designed for | **Accepted** | 2026-12-11 | Q17 |
| D-32 | Next.js Cache Components off for the MVP; nearly every page is per-user and Clerk is simpler without it. Revisit for marketing pages | Proposed | 2026-12-12 | M2.1 |
| D-33 | Biome replaces ESLint and Prettier (`next lint` was removed in Next 16) | Proposed | 2026-12-12 | M2.1 |
| D-34 | One Neon project (`figmental`) is shared across the founder's experiments to stay on the free plan. This app uses its own `fourteen_questions` database in it. Vercel deploys run migrations and refuse any other database name. Preview and production share the database until there are real users, so an unmerged migration reaches production. A preview loads the question library only when it is empty, so an older branch can't undo library edits on the live site | **Accepted** (shared project); Proposed (migrate on deploy) | 2026-12-31 | M2.1 |
| D-35 | Weak questions get advice only, including Q1; nothing blocks except rule-breaking content. Replaces the Q1 quality bar in 02 §7 | **Accepted** | 2027-01-01 | M2.2 |
| D-36 | Question advice comes from built-in checks, the quality ladder and library examples. The AI coach is deferred to keep costs down | **Accepted** | 2027-01-01 | M2.2 |
| D-37 | **Activity partner** joins penpal and platonic as a choice at the reveal. Onboarding doesn't ask, and decks show people whatever they want, because there will be few people at first. Two people may finish with no overlap. Activity-partner and friend matches both get first-meetup place suggestions; penpal-only matches get the contact swap. A connection-type filter is a later option | **Accepted** | 2027-01-01 | M2.2 |
| D-38 | Interests are an optional part of the private profile, not an onboarding step | **Accepted** | 2027-01-01 | M2.2 |
| D-39 | Decks are not limited by distance at first, so they aren't empty while there are few people. Onboarding still asks for a zip, for meeting suggestions and to turn the limit on later without asking again. Costs: some pairs will live too far apart to meet, and fewer meetups means less venue revenue and a weaker meetup metric (D-19) until the limit is on | **Accepted** | 2027-01-01 | M2.2 |
| D-40 | Under-18s confirm their age, are then blocked with the account kept (`status = ineligible`), and the birth date is not stored. Deleting an account erases private details and keeps a tombstone row. Consequence: a blocked person who deletes their Clerk account could register again, so Clerk self-deletion should be off until an in-app deletion flow exists (founder confirmed it is off, 2027-01-01) | Proposed | 2027-01-01 | M2.2 |
| D-41 | Photos are served through a route that checks the viewer, not signed Blob URLs, so access ends the moment it should. If storage fails while a photo is being replaced or an account deleted, a file can be left behind in private storage, unreachable through the app. A daily sweep must remove unreferenced files and finish deleted accounts that still have a photo key before there are real users | Proposed | 2027-01-01 | M2.2 |
| D-42 | Specific questions that name an activity or interest are encouraged, because they quickly filter for people who share it. The guide says so and the library gains a *shared interests* category. There is still no interest matching in decks | **Accepted** | 2027-01-01 | M2.2 |
| D-43 | Photo clean-up runs daily as a private Vercel Schedules function. It deletes files over 24 hours old that no profile points at, and finishes deleted accounts that still have a photo. It refuses to delete when more than 20 files, and more than half of all files, look unused, because that means the database is wrong, not the files | Accepted (agent, reversible) | 2027-01-01 | M2.7 |
| D-44 | A person reviews every question that isn't exact library wording before anyone else may see it (`mod_status = approved`), at `/admin/review`. Reviewers are Clerk users with `role: admin` in public metadata. They see the question, not its author. A question that needs a change goes back with one of five fixed reasons, and the edit is reviewed again. Automatic AI checks come later, when there are too many to read by hand; they need a paid or rate-limited service | Superseded in part by D-45 | 2027-01-01 | M2.3 |
| D-45 | People change their questions freely, with no approval. New and edited questions are in use straight away; the automatic rules (links, contact details, identity questions) still block. `/admin/review` is an optional look afterwards, and only a question sent back for a change is taken out of use until its author edits it. Cost: an unkind question can be seen until someone reports it or a reviewer notices | **Accepted** (edits); Accepted (agent, reversible: first versions too) | 2027-01-01 | M2.3 |
| D-46 | Questions can't be tailored to a person. Both sets lock when a quest starts (D-21), and the answering person's set is the one they had when they were **first shown** the other's card, not when they answer. Otherwise someone could see a question about D&D, rewrite their own to match, and then answer | **Accepted** (intent); mechanism by agent | 2027-01-01 | M2.4 |
| D-47 | The deck is worked out when it is opened, from live data. `discovery_pool` stays unused until there are enough people for that to be slow. Cards someone has been shown least go first, then at random; the responsiveness score and newcomer boost wait for real use. An author counts as active for 30 days, not 7, because early on a 7-day window would leave decks empty | Accepted (agent, reversible) | 2027-01-01 | M2.5 |
| D-48 | The screens offer two ways out of a quest: **End** (called **Pass** before you've first replied) and **Report**. Both remove it for both people and stop the pair meeting again, so a separate Disconnect and Block would do the same thing under other names. The other person always sees the same neutral line, whichever was used. There is no farewell note, because its presence or absence would give the reason away. Saving a card for later is left out for now | Accepted (agent, reversible) | 2027-01-01 | M2.4 |
| D-49 | Messages are delivered as soon as they pass the built-in checks. There is no AI check yet (it needs a paid service), so unkindness is handled by Report. Links and contact details are blocked before the reveal | Accepted (agent, reversible) | 2027-01-01 | M2.4 |
| D-50 | Both people's private choices are deleted the moment the result is worked out, or the quest ends, instead of being kept encrypted. Only what they both chose is kept. Nobody is told whether the other person has chosen yet | Accepted (agent, reversible) | 2027-01-01 | M2.6 |
| D-51 | Photos and bios aren't checked before a match sees them. The photo opens only when tapped, and can be reported; a reviewer can then see it. Automatic photo checks need a paid service and should be in place before a public launch. Known gap: the reviewer sees the current photo, which may have been replaced | Accepted (agent, reversible) | 2027-01-01 | M2.6 |
| D-52 | There is no deadline for choosing while the app can't notify anyone; the 7-day rule waits for notifications. Either person can still end the quest | Accepted (agent, reversible) | 2027-01-01 | M2.6 |
| D-53 | After a match each person writes how they want to be reached, for that match only, in one free line. The town on the profile shows how far apart they are; before the choice, everyone is told only that they may live far apart. Place suggestions come later, because they need a paid places service or partners | Accepted (agent, reversible) | 2027-01-01 | M2.6 |

---

## Template

```
### D-XX · <title>
- Status: Proposed | Accepted | Superseded by D-YY
- Date:
- Context: what forced the decision
- Decision:
- Consequences: what gets easier / harder
- Alternatives considered:
```
