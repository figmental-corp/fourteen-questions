# 00 · Viability Assessment

*2026-12-09. Synthesized from the four research reports in [research/](research/).*

## Verdict at a glance

| Dimension | Grade | One-line verdict |
|---|---|---|
| **Concept** | **B+** | Differentiated, grounded in research, and sitting in real white space. It needs a narrower first target (platonic/penpal) and an honest answer to "experiment or business?" |
| **Market** | **B− for demand, C for monetization** | Loneliness and friendship demand is well documented. The money in friendship is in paid IRL events, and the closest digital comparable (Slowly) is loved but earns little. |
| **Original design** | **C+** | The core loop is right but underspecified. There are no rules for turns, timeouts, concurrency, flooding, the reveal, safety or geography. Romance in the same pool is a structural risk. |
| **Safety / legal readiness** | **F (today) → achievable** | Nothing exists. Anonymous stranger messaging is the riskiest consumer product shape. A credible minimum bar is well defined and affordable (see §4). |
| **Implementation** | **D** | Clickable mock-up. HEAD doesn't build. Critical CVEs. The schema covers about a third of the concept. **Rewrite and port the pieces.** |

> **Update 2026-12-11: founder decisions applied.** This assessment was written before the founder answered the open questions. The decisions ([05](05-open-questions.md), [06](06-decision-log.md)) changed several recommendations below:
>
> - **Business model.** The service is free; revenue comes from suggesting first-meetup venues (coupons, paid partner placement). This improves the monetization outlook: revenue now depends on people meeting in person, which is the product's goal anyway. It also adds a new dependency: matches have to actually meet.
> - **Geography.** US only, launching in the founder's metro, with matching based on zip code and travel radius.
> - **Conversation.** Open, free-form threads with nudges replace the "structured letter" and the hard turn deadlines. There is no auto-close. 7 + 7 is fixed.
> - **Questions.** All 7 are written at onboarding and locked for each quest when it starts.
> - **Hand-off.** No lock-in: after a match there is no in-app chat. People swap contact info and get a meetup suggestion.
> - **Verification.** Phone only, not phone plus liveness. **This lowers the safety bar in §4 item 2.** It is an accepted risk; revisit before romance launches or if scams or bots appear.
> - **Auth.** Clerk.
> - **Exits.** Ending a quest removes it for both people. The server keeps a sealed safety copy.
>
> Where this doc conflicts with docs 01–04, **docs 01–04 win**.

**Overall:** Worth pursuing **as a focused, testable product**. Validate the core loop with people before investing in a full build. The concept is stronger than either previous attempt to execute it: the 2024 code and the 2026 AI pipeline plan.

---

## 1. Concept viability

### What's genuinely strong

1. **It productizes the closeness research behind Aron's "36 Questions".** Alternating, escalating self-disclosure between strangers produces measurable closeness in the lab. Cross-group versions have reduced prejudice (Page-Gould et al. 2008). Few social apps have this much academic grounding.
2. **The question becomes the profile.** What you choose to ask a stranger says more about you than your photos. This is new, and incumbents can't easily copy it without changing their core product.
3. **Mutual, multi-intent choice with overlap-only reveal.** It is kind consent: nobody sees a "no", and the awkward "are we on a date?" question disappears. 222's data suggests the line between friendship and romance is blurry for many users, so this is a real need.
4. **A finite arc** (14 answers, then decide). It directly targets the "texting forever" and ghosting complaints that open-ended chat apps produce.
5. **The platform owns the exit.** Ending a conversation is a product action, not a social burden. That addresses the founder's backlash theory head-on.
6. **"Fourteen Questions" is a nameable, shareable format.** The name could also work as a card deck, a podcast segment or a classroom exercise. Formats spread further than features do.
7. **It is cheap to run.** Text-only and async suits a solo builder.

### What threatens it

| Risk | Severity | Why | Mitigation (adopted in these docs) |
|---|---|---|---|
| **Long funnel** | High | 14 async hand-offs. At 90% continuation per turn, only about 25% of pairs reach the end. At 85%, about 12%. | Turn deadlines with graceful auto-close, reminders, cohort pacing, a visible 1–14 progress indicator, and smaller payoffs along the way (an experiment). |
| **Popular questions get flooded** | High | A great Q1 draws 50 answers. The author can't reply to all of them, and the rest of the answerers are silently ignored, which is exactly the ghosting the product wants to prevent. | Inbound cap (2 pending), slot cap (5), and an impression budget. The card leaves the deck the moment the author is full. |
| **Scams & LLM personas** | High | 14 text-only rapport exchanges with no photos follow the romance-scam script exactly. Thoughtful written answers are the easiest thing for an LLM to fake. | Verified to the platform (phone + liveness), anonymous to peers. Contact info and links are blocked before the reveal. Every turn goes through LLM moderation. Bot and paste heuristics. |
| **Romance in the platonic pool** | High | Gender-ratio skew, the "men seen as hitting on women" problem (founder pain point #4) returning, sensitive orientation data (GDPR Art. 9 / CCPA SPI), and higher scam incentive. | **Platonic and penpal only at launch.** The schema supports romance behind a flag, as a separate opt-in pool later. |
| **Cold start / liquidity** | Medium | Supply of questions is not the problem; *latency* and *dead supply* are. Geography makes platonic meetups hard. | Launch in cohorts inside one community, show only active authors with open capacity, and make penpal the global default. |
| **Monetization** | Medium–High (for a business) | Slowly: 7.4M+ installs, about $20K/month (third-party estimate). Friendship lacks the urgency of dating. | Decide experiment vs. business first. Candidates: paid seasons or cohorts, themed question packs, supporter membership, B2B licensing (universities, relocation, remote teams), IRL meetup partnerships. **Never sell safety, slots or peeks.** |
| **Anonymity leaks** | Medium | 14 threads reveal city, job and writing style. In a niche community, people will recognize each other. | Market it as "no photos, no names until you both say yes", not as anonymity. Warn the writer when an answer contains identifying details. |
| **Incumbents copy it** | Medium | Hinge already does question-first, with AI on top. | The finite arc, the overlap-only reveal and the platonic focus are harder for a dating incumbent to adopt. Build a community and brand around the ritual. |

### Pain-point coverage (founder's 12)

**Addressed well:** #1 Isolation, #3 Stigma, #4 Ice-breaking (if romance is off), #8 Privacy, #9 Rejection, #10 Superficiality.

**Partial:**

- #2 Discovery: serendipity, but no interest exploration.
- #5 Friction: writing 7 questions plus 14 turns *adds* friction. Mitigated by the question library, writing only Q1 up front, and the AI coach.
- #7 Fun: no explicit mechanic.
- #11 Polarization: random pairing is not designed to cross differences.
- #12 Transition: no geography; "Want to meet?" is added post-match.

**Not addressed by the original concept:** **#6 Trust (scammers and bots).** Anonymity makes it harder. These docs close the gap with platform verification and moderation.

---

## 2. Market position (summary of research/03)

- **White space:** depth-first, async, finite-arc matching for **friendship and penpals across age and geography**, with intent-overlap reveal. Nobody combines Slowly's anonymity with structured reciprocal questions, a finite arc and a multi-intent reveal. Cross-age friendship is a strong niche: only 22% of adults have a close friend 15+ years apart (AARP 2025).
- **Crowded:**
  - Blind and voice-first *dating*.
  - Group and event friendship: BFF, Timeleft, 222, Pie, Meetup.
  - Prompts in dating: owned by Hinge.
  - AI companions.
- **Instructive failures:**
  - **Omegle:** shut down after a product-liability suit got around Section 230.
  - **NGL:** paid $5M to the FTC over fake messages and minors. **Never seed fake activity.**
  - **IRL:** about 95% of its users were bots.
  - **Bumble's Geneva:** zero revenue, then shut down.
  - **Thursday:** dropped its app and moved to events.
- **Possible B2B2C angle:** a pre-filter for IRL companies. Timeleft-style dinners suffer from awkward mismatches. "We've already exchanged 14 answers" is a plausible partnership pitch.

---

## 3. Design assessment

The founder's README defines the loop but not the rules. Every gap below is resolved in [02-experience-design.md](02-experience-design.md):

| Gap | Resolution |
|---|---|
| Turn order undefined | Strict alternation: the guest answers H1, then each turn answers the previous question and asks the next. Each side gets 7 turns. |
| No timeout or ghosting rule | 72-hour turn deadline, reminders, one extension each, and auto-close with neutral copy. Leaving explicitly is free; only silence lowers reliability. |
| Unlimited concurrency | 5 slots per person, a "reply first" gate, and a cap on inbound invites. |
| Free chat inside threads | Structured "letter" turns before the reveal (answer + optional aside + next question). Free messaging only after a match. |
| What unlocks at reveal | The user chooses per-field visibility. Defaults: display name, bio, city and photo (optional). |
| No safety model | "Anonymous to each other, accountable to the platform". Pre-delivery moderation. |
| Romance in the same pool | Off at launch. Later, offered only when both people are eligible. |
| No geography | Optional city; penpal is location-free. "Want to meet?" only for platonic connections. |
| 7 user-written questions up front | Q1 is required at onboarding. Q2–7 can come from a curated, escalating library and are prompted when they are needed. |

---

## 4. Safety & legal minimum bar (must exist before any public user)

From [research/03 §6](research/03-market-safety.md). This is a launch gate, not a backlog:

1. **18+ only, US-only at launch.** Geo-block the UK, EU and AU until there is a compliance budget for each.
2. **Phone OTP before the first message** (founder decision D-13: phone only). The research recommended adding a liveness or selfie age-estimation check (about $0.10 per user). Deferred as an accepted risk. Must be revisited before romance launches.
3. **Q1 is moderated before it goes live. Every turn is classified by an LLM before delivery.** OpenAI's free moderation endpoint works as a first pass. **Don't use Perspective API** (shuts down 2026-12-31).
4. **Before the reveal, block phone numbers, handles, emails and links**, including disguised ones. Text only; no images until the reveal.
5. **One-tap disconnect, block and report** everywhere. Reports capture evidence. The other person is never told which action was taken.
6. **Legal operations:**
   - **NCMEC CyberTipline** registration and a standard operating procedure (REPORT Act, 1-year preservation).
   - A **TAKE IT DOWN** channel with a 48-hour removal deadline.
   - Terms of service, privacy policy and community guidelines.
   - A **CCPA sensitive-data risk assessment** if romance or any orientation-adjacent data is ever collected.
7. **Connection-type choices never go to third-party analytics.**
8. **A named person owns trust and safety, with a review-time target** (P0 child safety under 1 hour, other reports under 24 hours). The founder's own moderation capacity caps cohort size.
9. **No fake users or seeded activity, ever.** Don't report unverified signups as users.

---

## 5. Implementation assessment (summary of research/01)

- **State:**
  - 2 of 7 tRPC procedures touch the database, and the UI never calls the one that writes.
  - The Discovery, Quests and thread pages run on mock data.
  - `/messages` is the shadcn Mail example, copied verbatim and publicly reachable.
  - Connect, reveal, disconnect and safety are missing.
- **Build:**
  - `tsc` fails (1 error from the last commit) and lint fails (9 errors), so `next build` fails.
  - The Dec 2024 commits were never deployed. The live Vercel deployment, if it still exists, is from 2024-11 or earlier and carries critical Next.js and Clerk middleware-bypass CVEs.
- **Security:**
  - The middleware has a redirect-loop bug (it looks up `users.id` instead of `clerk_id`).
  - `setProfile` trusts a client-supplied email.
  - **A MongoDB Atlas credential is in git history** (`7bf97a3`, 2021).
- **Stack age:** Next 14→16, Clerk 5→7, tRPC RC→stable, Drizzle 0.30→0.45, and `@vercel/postgres` is deprecated. Upgrading in place costs about the same as a fresh scaffold.
- **Worth porting:**
  - The quest → ion → message hierarchy, as a concept.
  - The Bad/Good/Better/Best question-writing ladder.
  - The Discovery card interaction (character counter, Hide/Save/Send, motion, `aria-live`).
  - The n/14 progress and thread layouts.
  - The landing copy.
  - The README's "Guiding theories".

---

## 6. Recommendation

1. **Do Phase 0 hygiene this week:**
   - Revoke the Atlas credential.
   - Take down or patch the old Vercel deployment.
   - Check the Neon database left over from Vercel Postgres.
   - Archive the old code on a `legacy-2024` branch.
2. **Answer the top five open questions** in [05-open-questions.md](05-open-questions.md), especially experiment vs. business and the primary outcome.
3. **Run a concierge pilot** (about 40 people, about 2–3 weeks, about $0) to test completion rate and the founder's theories *before* the build is finished. Build in parallel because the build is cheap, but let pilot data change the design.
4. **Rebuild from scratch** on Next.js 16 + Server Actions + Neon + Drizzle (see [03-technical-design.md](03-technical-design.md)), platonic/penpal only, behind an invite-only cohort.
5. **Run a cohort beta inside one trusted community** with the full safety minimum. Kill or pivot on the thresholds in [04-roadmap.md](04-roadmap.md).
