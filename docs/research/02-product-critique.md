# Fourteen Questions: Product Critique for the Restart

*Prepared 2026-12-09. Written as a skeptical review. Sources: the founder's `README.md`, `intake.md`, the March 2026 pipeline output in `~/Projects/product-team/projects/fourteen-questions/`, and a quick look at the existing data model in `~/Projects/fourteen-questions/src/server/db/` (last commit Dec 2024).*

---

## TL;DR

- **The concept is more specific and more interesting than anything the pipeline produced.** The pipeline never had the concept. `intake.md` contains only the 12 pain points, with no description of the mechanics. Across every pipeline doc, "anonymous", "romantic", "disconnect" and "hide" appear **zero times**. The pipeline then designed a generic "conversational networking" community product with forums, personas, gamification and AWS infrastructure. Treat the pipeline output as a box of parts. It is not a plan.
- **The strongest version of the idea:** Arthur Aron's "36 questions" closeness procedure, played asynchronously with a stranger, where *the questions you choose to ask become your profile*. That is novel, it has some academic grounding, and it fits a brand.
- **The biggest risks:**
  1. A 14-turn async funnel will leak badly unless turns are time-boxed or cohort-paced.
  2. Text-only anonymous rapport-building is close to the romance and "pig-butchering" scam script, and LLM bots make it worse.
  3. Mixing romantic intent into an anonymous platonic pool breaks the founder's own pain point #4 (men seen as "hitting on" women).
  4. The concept says nothing about geography, so "platonic" and "romantic" connections may be impossible to act on.
- **My recommendation:** relaunch as a **platonic/penpal-first, cohort-paced** product ("fourteen questions in fourteen days") inside one trusted community. Users are anonymous *to each other* but verified *to the platform*. Romantic stays off at launch. Before building more, run a concierge test with about 40 people to check the core loop.

---

## 1. The founder's concept, restated faithfully

### 1.1 Mechanics (from `README.md`)

1. **Sign up with external auth.** Clerk is already wired in. The current schema requires first name, last name, email, phone and an optional image.
2. **Onboarding:** fill out a profile and write **7 questions you would ask a stranger to get to know them.** Only **question #1** is ever shown publicly.
3. **Discovery:** you see the first questions of random strangers. For each one you can **answer**, **save for later**, or **hide forever**.
4. **Exchange:** answering sends your response, with the original question, to the question's author. "This pattern continues": questions alternate between the two users, and **each question becomes a thread** where conversation can happen. It is not a single Q→A. The existing schema reflects this: `quests` (a pair), `ions` (one per question), `messages` (inside each question).
5. **After 14 answered questions** (presumably each person answers the other's 7), each user privately selects any number of connection types: **penpal, platonic, romantic**.
6. **Overlap reveal:** if any types overlap, both users are told *which* ones overlap, and both profiles unlock.
7. **Disconnecting is easy and immediate,** and the platform handles it on the user's behalf.

**Ambiguities the README leaves open** (these feed Section 5): the exact alternation order; whether one author can run many concurrent threads off a single Q1; what happens when there is no overlap; what "profile" contains at unlock; and whether location or gender exist anywhere.

### 1.2 Guiding theories, restated

| # | Theory (founder's words, condensed) | What it actually claims |
|---|---|---|
| T1 | People seek connections that are neither professional nor romantic, and current apps don't serve them | An underserved **platonic/penpal** demand exists |
| T2 | There is a gap in making genuine new connections *outside one's social circle* | Social media and dating apps don't produce **stranger → genuine tie** |
| T3 | A public profile and picture start you from vulnerability, which makes you defensive | **Visibility causes defensiveness** |
| T4 | Privacy will encourage users to be themselves and open up | **Anonymity causes self-disclosure** |
| T5 | People will connect with people they wouldn't normally choose if they get to know them before seeing biographical info | **Delayed reveal widens who you connect with** (the anti-polarization bet) |
| T6 | Making disconnecting as easy as connecting will limit ghosting | **A frictionless exit replaces silent exit** |
| T7 | Platform-handled, immediate disconnects avoid abusive backlash | **Mediated exit prevents retaliation** |

### 1.3 The 12 pain points mapped to concept mechanics

| # | Pain point (`intake.md`) | Mechanic that addresses it | Verdict |
|---|---|---|---|
| 1 | **Isolation**: hard to meet people outside your circle/work | Discovery shows *random strangers'* questions | **Addressed** |
| 2 | **Discovery**: you must know your interests to find people | Random question exposure gives serendipity, not interest search | **Partial.** Serendipity is a reasonable answer, but nothing helps you *find* a new interest or community |
| 3 | **Stigma** of dating framing and "sliding into DMs" | Answering a *published* question is invited contact; multi-type connection, not dating-first | **Addressed.** The romantic option weakens it (see §3.4) |
| 4 | **Ice-breaking** is daunting/adversarial, especially for men seen as hitting on women | The question *is* the icebreaker; anonymity hides gender | **Addressed, with an internal contradiction:** a romantic option inside the same pool re-introduces the suspicion |
| 5 | **Friction**: profile creation, searching, starting chats, getting lost in messages | Answering is one tap from Discovery; threads are structured | **Mixed.** Writing 7 good questions at onboarding is *high* friction, and 14 async exchanges is a long path to value. The concept worsens part of this |
| 6 | **Trust**: scammers and bots | *Nothing in the concept* | **NOT ADDRESSED.** Anonymity plus text-only arguably makes it worse (§3.5) |
| 7 | **Fun**: connecting isn't fun | Answering questions is game-like (implied) | **Implicit only.** No explicit fun mechanic, pacing or payoff moment until #14 |
| 8 | **Privacy/Safety**: others know too much; harassment/stalking risk | Anonymity until mutual overlap; immediate disconnect | **Addressed.** This is the concept's strongest fit |
| 9 | **Rejection**: no polite eject button | Platform-handled immediate disconnect; overlap-only reveal softens romantic rejection | **Addressed** |
| 10 | **Superficiality**: photos before conversation | No photos/bio until after 14 exchanges | **Addressed** |
| 11 | **Polarization** | Random pairing + delayed bio reveal (T5) | **Partial.** Random isn't cross-cutting by design, and nothing helps people *handle* disagreement |
| 12 | **Transition** from knowing to meeting, with rejection managed | Connection-type overlap at #14 | **Partial.** It manages *intent* rejection well, but there is no location concept, so a "platonic" match on another continent can't meet. Nothing helps the actual first meeting |

**Not addressed:** #6 Trust (a real gap, and anonymity makes it harder). **Weakly addressed:** #2, #5 (partly made worse), #7, #11, #12 (geography).

---

## 2. Assessment of the pipeline docs

### 2.1 Root cause of the drift

`intake.md` was titled "Product Intake: Connection Platform" and contained only the problem list. It never described the mechanics. The pipeline log (`pipeline-run.log` line 9: "Generating research subtasks from product concept") worked from that. Every downstream agent filled the vacuum with category defaults: dating-app benchmarks, Reddit/Discord community patterns, and SaaS growth playbooks. A grep across all `*.md` in the folder finds:

- "anonym": 0 hits
- "romantic": 0
- "disconnect": 0
- "hide": 0
- "seven/7 questions": one hit, about *Facebook's* "7 friends in 10 days"
- "pen pal": 2 hits, both treating it as a **complaint** (§2.4)

The pipeline's own process signals are unreliable. For example, `retros/phase2-retro-20260329-2122.md` reports "0/7 accepted … Final result: FAIL" and also "What Failed: Nothing — clean run". The auditor "math errors" in `auditor-caucus-report.md` (lines 27–31) flag a calculation as wrong and then restate the same number as the correction. The Intake Coverage auditor scores Privacy/Safety "Addressed" because the plan mentions **TLS 1.3**, which does nothing about stalking. Do not treat any "Addressed/Approved" verdict in these files as evidence.

### 2.2 Keep (genuinely useful, with caveats)

| Item | Where | Why keep |
|---|---|---|
| The 12 pain points | `intake.md` | The founder's own problem framing. Still the best north star |
| "Scale-ready but MVP-fast; managed services" *principle* | `stakeholder-decisions.md` §2 | Sound principle. The existing Next.js/Vercel/Clerk/Drizzle stack already satisfies it, so drop the AWS specifics |
| Freemium with free core; "monetize without manipulation"; paywalled basics are hated | `stakeholder-decisions.md` §1; `pm-research-brief.md` strategic rec. #3 | Consistent with the concept's trust posture |
| "Lead with the question experience, not profiles" | `pm-research-brief.md` rec. #1 | Exactly the concept |
| "Start narrow: one city, one demographic, one use case"; invite-only/waitlist seeding; seed curated content (Reddit, Product Hunt) | `pm-research-brief.md` rec. #4 and MVP guidance | Correct answer to cold start |
| One-click eject | `phase2-proposals.md` Designer, "Privacy and Safety Tools" (~l.1033–1049) | Matches T6/T7 |
| Human-first moderation assisted by AI; never auto-remove on report volume; rate limiting | `unified-product-plan.md` §7 "Content Moderation Approach", "Rate Limiting" | Right posture for a small anonymous platform |
| Multi-account abuse → device/IP signals; auto-save mid-flow | `devils-advocate-critique.md` §2 | Small, real items |
| Conservative conversion assumption (~1%) | `devils-advocate-critique.md` §1 | Better than the 3–5% used elsewhere |
| Risk ranking: cold start High/Severe; safety Fatal | `auditor-caucus-report.md` Adversarial RISK 4, 5 | Correct prioritization, generic mitigations |
| Basic GDPR export/deletion; ToS/Privacy Policy before launch | `unified-product-plan.md` §7; `sprint-zero-backlog.md` SZ-006 | Necessary hygiene |
| User-complaint *themes* (stolen prompt answers, low-effort profiles, spam swiping, bots) | `user-complaints.md` | Useful as hypotheses. **Verify the quotes.** See below |

**Research hygiene warning:** many Reddit citations in `competitors.md` share a suspicious ID pattern (`…/192f5z9/comment/kh2f5z9`, `…/1b2f5z9/comment/mh2f5z9`, `…/19yf5z9/comment/jh2f5z9`), and the same URL is used for two different quotes. These look fabricated. Claims like "2026 'Your Type' algorithm", Huddle's "Karma system" and specific prices are unverified. Re-check anything before relying on it.

### 2.3 Discard (drifted, wrong, or premature)

| Item | Where | Problem |
|---|---|---|
| Personas "The Thinker / Connector / Explorer" | `unified-product-plan.md` §2; `phase2-proposals.md` PO "Personas" | They describe an intellectual-discussion community, not lonely adults seeking a penpal/friend. The pipeline's own User Researcher calls them "rooted in stereotypes" (`phase2-proposals.md` §3 Persona Validation) |
| "Conversational Networking" category; competitors Facebook/Reddit/Discord/Quora | `phase2-proposals.md` Marketing "Category Positioning"; `unified-product-plan.md` §1 | Wrong category. The real comparables are Slowly (anonymous penpal letters), Bumble For Friends, Timeleft, Hinge prompts, and the *We're Not Really Strangers* card game |
| Community forums, group discussions, `Community_Posts`/`Comments` tables, "join ongoing discussions" | `unified-product-plan.md` §3 item 7, §8 Sprint 3–4; `plan-iteration-3-unknown.md` §3 | One-to-many public discussion is the opposite of 1:1 anonymous intimacy, and it multiplies moderation cost |
| "Meet-Up Suggestions" via Eventbrite | `unified-product-plan.md` §3 item 8 | Integration theater, irrelevant to the core loop |
| NLP "Conversation Starters"; SZ-001 NLP spec as a **critical-path blocker** | `unified-product-plan.md` §3 item 5; `sprint-zero-backlog.md` | The user's own question *is* the conversation starter. Making NLP critical-path is backwards |
| "Diverse Perspectives" algorithm over discussion forums | `unified-product-plan.md` §3 item 7 | Replaces the founder's simpler bet (random strangers + delayed reveal) with a recommender over a forum that shouldn't exist |
| Streaks, celebratory animations, virtual gifts, badges | `unified-product-plan.md` §6; `phase2-proposals.md` l.893–899, 1447, 1539 | Engagement-maximization runs against a slow, sincere product. Streaks punish async pacing |
| Paywalled safety: "Verified-Only Spaces", "Enhanced Privacy", "identity badges" as Premium | `unified-product-plan.md` §5; `phase2-proposals.md` BA Pricing Tiers (l.1375) | Selling safety contradicts pain points #6 and #8. Safety must be free |
| Free tier "2 new connections per week" | `plan-iteration-3-unknown.md` l.123 | Throttles the core loop, which is the exact manipulation users hate (`user-complaints.md` #1, #5) |
| All financial projections: 120k users at month 6, LTV:CAC 4.67, $60k MVP + $100k marketing, $500B "loneliness economy" | `unified-product-plan.md` §5; `phase2-proposals.md` BA §2, §4 | Invented. They are internally inconsistent across docs (10k / 20k / 80k / 120k users at month 6) and the CAC math uses $30 and $3,000 interchangeably |
| DAU/MAU 50% (later 30–35%), K-factor > 1.2, 15-min sessions | `phase2-proposals.md` PO "Success Metrics"; `unified-product-plan.md` §1 | Wrong metrics for a slow async product. The right ones are per-turn continuation, completion and overlap rates (§6) |
| Tech stack: Node/Express on Fargate + ElastiCache + Lambda + Supabase *and* RDS; Auth0/Firebase | `unified-product-plan.md` §4; `plan-iteration-3-unknown.md` §4 | Ignores the working T3 stack (Next.js/tRPC/Drizzle/Clerk/Vercel) and specifies two databases |
| Mandatory app-based MFA, 12-char password rules | `unified-product-plan.md` §7.1 | Contradicts "external auth" (Clerk/OAuth) and pain point #5 |
| Nation-state/hacktivist threat model; Privado ID ZK identity; Signal sealed-sender; "blockchain-like proof of personhood" | `unified-product-plan.md` §7; `phase2-proposals.md` Tech Architect "Privacy and Safety", User Researcher §4 | Wrong threats. The real threats are harassers, scammers, sextortion, bots and minors |
| **COPPA 13+ with parental consent** | `unified-product-plan.md` §7; `plan-iteration-3-conditional.md` l.182–185; `sprint-zero-backlog.md` SZ-005 | **Dangerous framing.** A stranger-matching product with a romantic option must be **18+ only**. Designing parental-consent flows implies minors are welcome |
| Sprint Zero (26 days of documents before code) | `sprint-zero-backlog.md` | Document-first process for a solo restart |
| Auditor reports, retros, quality gates, `clickup-tasks.json` (all phases `"null"`), `pipeline-report.md` | various | Process artifacts with no product content |

### 2.4 Direct contradictions with the founder's concept

1. **Anonymity removed.** Profiles have "name, avatar, and interest tags" up front (`phase2-proposals.md` l.79, 87; `plan-iteration-3-conditional.md` l.204, 244; avatars stored on S3 at l.251). That contradicts T3/T4 and the entire reveal mechanic.
2. **User-written questions replaced** by a curated/platform question set ("user begins with the first question … sees the response from another user", `unified-product-plan.md` §3 item 3). The 7 self-authored questions, the self-expression core, have disappeared.
3. **Discovery's answer/save/hide** is absent everywhere.
4. **Mutual multi-select connection types with overlap reveal** became "System suggests a connection based on responses (simple interest-based matching)" (`unified-product-plan.md` §3 item 4). That moves the consent decision from users to an algorithm.
5. **Penpal treated as a failure mode.** "Pen pal problem: endless texting that never converts to dates" and "Solve the pen-pal problem structurally … questions escalate toward meeting" (`pm-research-brief.md` l.26, Strategic rec. #2). The founder lists penpal as a *legitimate outcome*.
6. **Romantic is never mentioned**, yet the research frame is dating apps (`feature-landscape.md` is titled "Dating App Feature Landscape" and lists geo-location as table stakes). The pipeline neither designed the romantic option nor rejected it.
7. **1:1 strangers became community/groups** (§2.3).
8. **Random strangers became personalized/algorithmic discovery** ("Advanced discovery features leverage user interests and behavior", `unified-product-plan.md` §6), which undermines T5.
9. **Platform-handled immediate disconnect became "Polite Decline"**, where the user sends a predefined message (`unified-product-plan.md` §3 item 6). Close in spirit, but the founder's version is that the *platform* ends it instantly, so there is nothing to reply to.

---

## 3. Viability critique

### 3.1 Core loop and time-to-value

The payoff (overlap reveal) arrives after 14 answered questions, and each one is an async hand-off. Illustrative arithmetic, not data: if each hand-off continues with probability *p*, completion after 13 hand-offs ≈ *p*¹³.

| Per-turn continuation *p* | Pairs reaching #14 |
|---|---|
| 0.95 | ~51% |
| 0.90 | ~25% |
| 0.85 | ~12% |

With a median reply gap of 12–24 h, 14 turns take **1–3 weeks** *if nobody stalls*. Expected drop-off points:

1. **Onboarding:** writing 7 good questions before seeing any value. Expect heavy abandonment. Fix: require 1, defer the rest until the moment they are needed.
2. **First answer to a stranger:** the "what's in it for me" moment (§3.3).
3. **Waiting for the first reply.** If it takes more than 24–48 h, the user may never come back. Notifications matter more than any feature.
4. **Turns 4–8 (the middle slump):** novelty is gone and the reveal is still far off. Nothing marks progress.
5. **Thread inflation:** because each question is a thread, conversations can sprawl and stall inside a single question.
6. **The reveal itself:** no overlap means 14 exchanges evaporate. A romantic/non-romantic mismatch here is the peak resentment moment.

The concept needs (a) per-turn **timeouts that auto-convert silence into a graceful release**, which is the mechanical version of T6, (b) **intermediate rewards** such as partial reveals, and (c) a pace people can predict.

### 3.2 Cold start and liquidity

- **Inventory is not the problem.** Each user contributes a Q1, so even 200 users produce plenty of questions to answer. The problems are **latency and dead supply.** Questions from inactive authors turn answers into a void, so Discovery must show only questions from authors active in the last N days who have open capacity.
- **Fan-in skew.** A clever Q1 may draw 50 answers. The author can't reciprocate them all, so most answerers get silently ignored, which is the ghosting/rejection the product is supposed to remove. **Concurrent-thread caps** and author "accept/release" deadlines are required.
- **Geography decides how hard this is.** Penpal works globally, so a small pool is fine. Platonic and romantic implicitly need proximity, which needs city-level density, the classic dating/friend-app cold start. The README has no location concept at all.
- Async pairing is actually *more* forgiving of a small pool than real-time chat. This favors a penpal-first or cohort launch.

### 3.3 The answerer's asymmetry

The answerer exposes something personal to a stranger who has invested only one sentence. What they get in return:

- **Intrinsic:** answering good questions is enjoyable and self-clarifying (the *We're Not Really Strangers* insight).
- **Reciprocity:** they get to ask *their* question next, but only if the author continues.

The asymmetry is that the author chooses among many answerers and the answerer can't see whether they'll be chosen. Fixes:

- Answering commits the author to **reply-or-release within 48–72 h**.
- Cap the answers a Q1 can receive before it is paused.
- Show the answerer the author's *Q2* once the author accepts, so the reward is a reveal of more of the author's mind.
- Optionally make it **answer-for-answer**: the author answers the answerer's Q1 before seeing the answerer's response.

### 3.4 Romantic mixed with platonic

- **Expectation mismatch.** Someone who wanted romance invests two weeks and gets "overlap: penpal". The overlap mechanic hides the explicit no, but inference is trivial. This is exactly where T7's backlash risk peaks.
- **Gender and orientation are hidden, yet they matter for romance.** Either romance matching ignores compatibility, so the reveal produces impossible pairs, or the platform filters on gender/orientation before matching, which conflicts with "know them before biographical info". It also lets people infer gender from the pool.
- **Gender-ratio skew.** Mixed friend/dating products tend to attract more men seeking romance. If that happens here, women get a pool where platonic-looking answers carry romantic subtext, which recreates pain point #4 and pushes them out. Platonic-seeking men then lose their purpose too.
- **Safety:** romance raises the stakes of every unlock (photos, real names) and the size of the scam incentive.
- **Brand:** "it's not a dating app… but it has romantic" undermines pain point #3 (stigma).

**Conclusion:** romance should be a **separate, explicitly opted-in pool, or held back until later.** It should not be a checkbox at the end of an otherwise platonic flow.

### 3.5 Abuse vectors in anonymous messaging

Anonymous-to-peers messaging has a bad track record. Ask.fm and Sarahah are associated with bullying, Yik Yak shut down in 2017 before relaunching, and in 2024 the FTC acted against NGL over fake messages and marketing to minors. Vectors specific to this design:

| Vector | Why this design is exposed | Mitigation |
|---|---|---|
| Sexual/abusive content in answers or questions | Anonymity encourages "toxic disinhibition" (Suler 2004) | Pre-delivery classifier with hold-for-review; question approval for Q1 |
| **Slow-build romance and investment scams ("pig butchering")** | 14 text exchanges of rapport with no photos is the scam script | Block links, handles, phone numbers and payment terms before reveal; flag money or crypto talk; verification required to unlock |
| **LLM-generated personas / bot farms** | In 2026, text-only is the easiest medium to fake | Phone verification (already in schema), rate limits, behavioral signals, required liveness/selfie check *before unlock* (not shown to peer) |
| Users ghost-writing answers with AI | Undermines authenticity | Norms, light detection, nudges. Accept that some of this will happen |
| Minors | Anonymity plus stranger matching | 18+ only, age assurance at signup |
| Doxxing from content | Answers leak employer, city, events | Gentle in-composer warnings ("this looks like a location/name") |
| Harassment after disconnect | Re-registering to find the person again | Device and phone bans; the disconnected pair can never be re-matched |
| Questions as a vector ("what's your address?", fishing for photos) | Users write their own questions | Review Q1 before publishing; screen later questions with a classifier |

Principle: **anonymous to each other, accountable to the platform.** The founder's schema already collects real name and phone, which is right. The design job is to never leak them to peers before mutual unlock, and to think hard about what "unlock" reveals. A full legal name plus photo is probably too much. Consider a chosen display name and chosen contact method.

### 3.6 Does "first question only" privacy hold?

**It holds for:** discovery-time judgment (no photo, no age, no name), and protection from mass browsing or scraping of identifiable profiles.

**It leaks:**

- The 14 threads themselves reveal city, job, life events and writing style, and stylometry or content can deanonymize someone within a shared community. The niche launch I recommend makes this *worse*.
- The question itself signals age, gender and class. ("What's your go-to move when the kids are finally asleep?")
- Privacy is symmetric, but risk isn't: the person who discloses more is more exposed.
- At unlock, everything is revealed at once.

**Verdict:** this is privacy from *superficial judgment*, not anonymity from a determined counterpart. Market it honestly ("no photos, no names until you both say yes") and don't promise anonymity.

### 3.7 Monetization fit with freemium

- **What not to sell:** connections, concurrency, verification, or safety. Each one recreates the paywall resentment or the throttling users hate. Concurrency in particular rewards spray-and-pray users and makes fan-in worse.
- **What could be sold:**
  - Seasonal/cohort participation, the Timeleft model where people pay for a curated experience.
  - Themed question packs and expansions (the *WNRS* model).
  - A supporter membership.
  - A local in-person mixer after a cohort.
  - B2B/community licensing: universities, employers' remote-team onboarding, relocation programs, newcomer orgs. This is plausibly the best fit; loneliness programs have budgets.
- **The honest problem:** friendship monetizes poorly because it lacks dating's urgency. Romance is where willingness to pay lives, and that pulls the product toward the very romantic tilt that harms it. Decide early whether this is a **social experiment** (the README's own words) or a **business**. The answer changes the MVP.

### 3.8 Steelman: what's genuinely novel and defensible

1. **Aron's closeness procedure, productized.** Alternating, escalating self-disclosure between strangers produces measurable closeness in the lab ("36 Questions", 1997), and cross-group versions have reduced prejudice (Page-Gould et al. 2008). That gives T5 more academic backing than most social apps have.
2. **The question as profile.** What someone chooses to ask is a richer, less superficial signal than what they choose to show. This is new, and hard for Hinge to copy without changing its core product.
3. **Mutual, multi-type intent with overlap-only reveal.** A clean, kind consent mechanic. Bumble splits modes into separate products; this asks *after* knowing the person.
4. **Platform-owned exit.** Ending things is a first-class product action, not a social burden.
5. **A brand with a built-in ritual.** "Fourteen Questions" is a nameable, shareable format: a podcast segment, a card deck, a classroom exercise. Formats travel better than features.
6. **Cheap to run.** Text-only and async keeps infrastructure costs low and suits a solo builder.

---

## 4. Design alternatives worth considering

| Variant | Idea | Pros | Cons / risk | Recommendation |
|---|---|---|---|---|
| **A. Fewer questions / tiered reveal** | Stages: after 4 → reveal first name + region; after 8 → reveal interests or a voice note; after 14 → choose connection type. Or shorten to 3+3 = 6, keeping "14" as the full arc | Intermediate rewards fix the middle slump; earlier exits | Dilutes the "14" brand; earlier reveals reduce T5's effect | **Test.** Tiered reveal keeps 14 and adds payoffs |
| **B. Question library vs user-written** | Hybrid: write Q1 yourself (with help), pick or edit Q2–7 from a curated, *escalating* library, unlocked just in time | Removes onboarding friction; brings in Aron-style escalation; easier moderation | Less self-expression from Q2 onward | **Do it.** Q1 is the self-expression slot |
| **C. Daily-cadence ritual** | One exchange per day; both sides answer that day's question before either sees the other's (simultaneous reveal) | Predictable 14-day arc; habit without streaks; removes who-goes-first asymmetry | Slow for eager users; still needs timeouts | **Do it**, especially combined with D |
| **D. Cohort / seasons** | 30–100 people start the same Monday; each is paired (or rotates 2 partners), daily question, day-14 reveal | Solves latency and liquidity; shared experience; events and marketing moments; monetizable | Needs scheduling; waits between seasons | **Recommended launch shape** |
| **E. Matching on answers, not random** | Pair people based on Q1 answers, values or availability | Better relevance and completion | Undermines T5/polarization; needs data | **Hybrid:** random within a trusted pool, filtered on logistics (timezone, cadence, intent) only |
| **F. Group mode** | Small table of 4–6 anonymous people answering the same questions | Lower pressure; group safety; Timeleft-like | Moderation; dilutes the 1:1 core | **Later**, as a cohort warm-up at most |
| **G. Platonic/penpal-only launch** | Remove romantic at launch | Matches pain points #3 and #4; avoids gender skew and the riskiest scams; global pool works | Less monetization urgency; smaller pull | **Recommended** |
| **H. Niche/community-first** | Launch inside one trusted perimeter: a university, a remote-work community, a newcomers-to-city group, an alumni network, an existing Discord | Liquidity, baseline trust, a partner for distribution and moderation; B2B path | Weaker anonymity inside small groups; "strangers" are less strange | **Recommended.** Pick a community with *diversity of views* to keep T5 testable |
| **I. Answer-for-answer reciprocity** | Author must answer your Q1 before seeing your answer to theirs | Fixes §3.3 asymmetry | Slightly more friction | **Test** |
| **J. Auto-release timeouts** | No reply in 72 h → thread gently closes for both ("This conversation has ended") | Turns ghosting into closure; operationalizes T6 | Can feel cold | **Do it** |

---

## 5. Open questions only the founder can answer (prioritized)

1. **Experiment or business?** The README says "social experiment"; the intake says freemium. What does success look like in 6 months: learning, a community, or revenue? What time and money is available? Solo?
2. **Primary outcome: penpal, platonic friendship, or romance?** If you could keep only one, which one? Is romance core to your vision or a hedge?
3. **Does geography matter?** Should platonic matches be able to meet in person? If yes, launch city-first; if no, penpal-global.
4. **Exact exchange mechanics:** strict alternation or simultaneous answers? Is each question a free-form thread or one answer plus limited replies? How many concurrent pairs per person? What happens to the 49 other people who answered a popular Q1?
5. **What does "anonymous" mean to you?** Anonymous to peers but verified to the platform? What exactly unlocks at overlap: full real name and photo, or something chosen?
6. **What happens with no overlap?** Clean end, a "thank you" note, or the option to stay penpals?
7. **How much moderation can you personally do?** That number caps launch size and dictates the pre-delivery review design.
8. **Is 18+ only acceptable?** It should be.
9. **Is polarization a goal you'll design and measure for, or a hoped-for side effect?** If it's a goal, matching has to deliberately cross differences, which means collecting some sensitive attributes.
10. **Are 7/14 sacred?** Is the number the brand, or adjustable?
11. **Which community could you launch into tomorrow?** The answer may decide the whole go-to-market.
12. **Fate of the March 2026 pipeline work and the 2024 codebase:** is the existing schema (quests/ions/messages) the base to build on? I'd say yes.

---

## 6. Recommended positioning, MVP, and falsifiable hypotheses

### 6.1 Positioning

> **Fourteen Questions: get to know someone before you know who they are.**
> A slow, question-led way to make a new friend or penpal. No photos, no names, no swiping. Fourteen questions over fourteen days, then you both decide.

- **Category:** a friendship and penpal ritual. Not a dating app, not a social network.
- **For:** adults 22+ who want a new friend outside their circle and find "friend apps" awkward. Initially, members of **one partner community**.
- **Against:** Bumble For Friends (profile-first), Slowly (penpal, but no structure or reveal), Timeleft (in person, group, paid).
- **Romance:** not at launch. Revisit as a separate opt-in pool once safety and gender-balance data exist.

### 6.2 MVP scope (built on the existing Next.js/tRPC/Drizzle/Clerk/Vercel code)

**In:**

1. **Signup:**
   - Clerk auth with phone verification and an 18+ attestation (consider age assurance).
   - A private real-name record kept for accountability only.
   - Users choose a display name for after the reveal.
2. **Onboarding (about 3 minutes):**
   - Write your Q1, with examples and a quality check.
   - Pick your intent (penpal / friend).
   - Set timezone.
   - Q2–7 picked or edited from an escalating library, prompted just in time.
3. **Discovery:**
   - Shows Q1 cards only from active authors with open capacity.
   - Answer / save / hide.
   - Answer cap per Q1.
4. **Pair thread, cohort or daily cadence:**
   - One question per day, simultaneous reveal of both answers.
   - Short reply thread per question.
   - Progress shown as 1–14.
5. **Exits:**
   - One-tap disconnect, with no reason required and no message sent.
   - 72 h inactivity auto-release.
   - Report + block, and the pair is never re-matched.
6. **Day 14:** private multi-select (penpal / friend), overlap-only reveal, and unlock of display name plus any contact method the user chose.
7. **Safety:**
   - Pre-delivery screening: block links, handles and phone numbers, flag sexual content and money talk.
   - Human review queue.
   - Rate limits.
8. **Instrumentation:** per-turn continuation, time between turns, end reason (completed / explicit disconnect / timeout / report), overlap rate, and a post-reveal survey.

**Out:** romance, groups/forums, algorithmic matching beyond logistics, gamification/streaks, payments, native apps, NLP starters, AWS migration, MFA mandates.

### 6.3 Falsifiable hypotheses and cheap tests

Run a **concierge pilot first** (about 2 weeks, about $0): recruit 40 people from one community, pair them by hand, and relay anonymized answers daily by email or a simple form, for 14 questions. Then run a thin-build cohort of 100–200 people.

| Theory | Falsifiable hypothesis | Cheap test | Kill/rethink threshold |
|---|---|---|---|
| **Core loop** | ≥35% of started pairs reach question 14 within 21 days | Concierge pilot, then cohort | <20% completion, or a single turn losing >30% |
| **T1** underserved non-romantic demand | Platonic/penpal framing earns ≥60% of the signups that a romantic framing does at equal ad spend | Three landing pages with identical design and different framing, ~$300 of targeted ads plus community posts | Platonic below 40% of romantic |
| **T2** gap outside one's circle | ≥50% of completed pairs say "I would not have met this person otherwise" *and* want to keep talking | Post-reveal survey | Under 30% |
| **T3** visibility causes defensiveness | Self-rated comfort answering is higher without photos | A/B inside the pilot: half the pairs see each other's photo from day 1 | No difference, or photo arm higher |
| **T4** privacy causes openness | Anonymous-arm answers rated ≥20% more self-disclosing by blinded raters (and longer) | Same A/B; 2 raters score disclosure 1–5 | Difference under 10% |
| **T5** delayed reveal widens connections | ≥25% of mutual overlaps are with someone the user says they "wouldn't have picked from a profile", and pairs are more demographically different than under profile-first | Post-reveal question; compare demographic distance between arms | Under 10% |
| **T6** easy exit limits ghosting | With one-tap disconnect + auto-release, ≥50% of non-completed pairs end by explicit disconnect rather than timeout, and ≥70% of users rate the endings "fine/respectful" | Log end reasons; one-question exit survey | Explicit exits under 25%, or endings rated hurtful |
| **T7** mediated exit prevents backlash | <1 harassment report per 100 disconnects; zero re-contact incidents | Report logging; device/phone re-registration checks | Any repeated backlash pattern |
| **Safety baseline** | <2% of messages need moderation; zero scam/off-platform solicitation reaches a user before reveal | Pre-delivery screening logs in the cohort | Moderation load beyond what the founder can staff |
| **Monetization (later)** | ≥10% of completed-cohort users pre-pay $10–20 for the next themed season | Offer a paid "Season 2" at the end of the cohort | Under 3% |

**Decision rule:** if the core loop and T2 pass in the concierge pilot, build the thin cohort product. If completion fails but T4/T5 pass, shorten the arc (Variant A) before abandoning. If T1 fails badly, the idea may be a romance product in disguise, and the founder should decide whether he wants to build that.
