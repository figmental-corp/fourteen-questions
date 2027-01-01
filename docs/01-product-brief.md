# 01 · Product Brief

*Status: **Founder-reviewed 2026-12-11**. Decisions are referenced as D-xx ([06-decision-log.md](06-decision-log.md)).*

## 1. Vision

> **Fourteen Questions: get to know someone before you know who they are.**
>
> Trade fourteen questions with someone nearby: no photos, no names, no swiping. If you both want to, meet up, and we'll suggest the place.

The product turns a known closeness ritual (alternating, escalating self-disclosure) into a format. **The questions you commit to asking are your profile.** Once two people connect, the app hands them off to each other and to a first meetup. **No lock-in.** People come back because building a new connection was a great experience.

## 2. Problem

Adults find it hard to make genuine connections outside their existing circle. Every existing option has a problem:

- **Dating apps** treat every connection as romantic and judge people on photos first.
- **Professional networks** are transactional.
- **Social media** is broadcast, not connection.
- **Friend apps** copy the dating-app profile grid.

Messaging a stranger out of the blue is stigmatized, especially for men approaching women platonically. When a connection doesn't work, there is no graceful exit, so people ghost.

## 3. Business model (D-01)

- **Free for users. Always.**
- **Revenue comes from the first meetup.** When two people match, the app suggests places near both of them to meet: a café, a restaurant, an activity. Local businesses can **pay to be suggested** and can attach **coupons**.
- **Phases:**
  - **Before partners exist:** suggestions come from a places API, so users get value from day one.
  - **With partners:** partners are boosted *within* the set of relevant suggestions (interest and location fit). They are always labeled **Partner**.
- **Why it fits:**
  - Revenue lines up with the product's goal, which is two people meeting in person.
  - It needs no paywall and no engagement-maximizing tricks.
  - It matches research finding that the money in friendship is in in-person experiences ([research/03](research/03-market-safety.md)).
- **Risks:**
  - **Revenue depends on reaching 14 questions and then actually meeting.** Every funnel leak cuts revenue.
  - Venues need proof of foot traffic, so coupon-redemption tracking matters.
  - A single metro limits the market until expansion.
- **Possible later additions:** event partnerships (venues hosting "Fourteen Questions" meetups), and licensing to communities, universities or relocation programs.

## 4. Guiding theories → falsifiable hypotheses

| # | Theory | Hypothesis | Measured by | Rethink if |
|---|---|---|---|---|
| Loop | The 14-question arc is completable | ≥35% of started quests reach 14 within 30 days | Funnel | < 20% |
| Meet | Completed quests lead to meetups | ≥30% of platonic matches report meeting within 3 weeks | "Did you meet?" follow-up | < 10% |
| T1 | Non-professional, non-romantic connection is underserved | Platonic framing attracts signups at ≥60% of the rate a romantic framing does | Landing-page test | < 40% |
| T2 | There is a gap outside one's circle | ≥50% of matched users say "I wouldn't have met them otherwise" | Post-reveal survey | < 30% |
| T3/T4 | No profile means less defensiveness and more openness | Pilot A/B: anonymous pairs disclose ≥20% more (blinded raters) | Concierge pilot | < 10% |
| T5 | Knowing someone first widens who people connect with | ≥25% of matches are "someone I wouldn't have picked from a profile" | Survey; demographic distance of matched pairs (D-31) | < 10% |
| T6 | Easy exit limits ghosting | ≥50% of unfinished quests end via End kindly or Disconnect rather than going quiet | End-reason logs | < 25% |
| T7 | Platform-handled exit avoids backlash | < 1 harassment report per 100 endings, zero re-contact | Reports | Any pattern |
| Return | No lock-in still brings people back | ≥30% of users who complete a quest start another within 60 days | Funnel | < 10% |

## 5. Target users

**Launch audience:** adults 18+ in the **founder's home metro area** (D-05) who want a new friend outside their circle and find friend apps awkward.

**Archetypes:**

- **The Relocated:** new to the city, with a circle that has shrunk.
- **The Curious Introvert:** finds cold outreach and group events draining.
- **The Writer:** enjoys thoughtful written exchange. Penpal is a fine outcome for them.
- **The Bridge-builder:** wants to meet people unlike themselves.

**Not for (at launch):**

- Under-18s.
- People looking to date. Romance comes after the beta (D-02).
- People outside the US (D-15).

## 6. Positioning

| | Fourteen Questions | Slowly | Bumble For Friends | Timeleft / 222 | Hinge |
|---|---|---|---|---|---|
| Lead with | Your 7 committed questions | Avatar + interests | Photos | Personality quiz | Photos + prompts |
| Arc | Exactly 14 questions | Open-ended | Chat | One dinner | Chat |
| Reveal | Overlap of intent → profile | None | Up front | At the event | Up front |
| After matching | Hand-off + meetup suggestion; no lock-in | Stay in app | Stay in app | Next event | Stay in app |
| Cost to user | Free | Freemium | Freemium | Paid events | Freemium |

## 7. MVP scope

### In

1. **Sign-up and onboarding:**
   - Clerk sign-in (D-04), 18+ date of birth, phone verification (D-13).
   - Zip code. Travel radius comes later (D-24, D-39).
   - Optional interests, as part of the private profile (D-38).
   - **All 7 questions** with a starter library, quality ladder and built-in advice (D-21). The AI coach is deferred (D-36).
   - Reveal profile: first name, age, city, photo (+ optional bio) (D-25).
2. **Deck:** everyone at first, with the mutual-radius filter off (D-39), about 12 cards a day, Answer / Save / Hide / Skip / Report, and the intro question leaves decks when its author is full.
3. **Quests:**
   - Alternating questions; locked question sets.
   - Free-form ion threads.
   - Nudges toward unanswered questions.
   - 5-slot cap.
   - End kindly / Disconnect / Block / Report, which remove the quest for both people.
4. **Reveal:** sealed choices, overlap only, kind close on no overlap.
5. **Hand-off:** contact swap, midpoint meetup suggestions from a places API (with partner support built in but empty at first), a safety card, and the "Did you meet?" follow-up.
6. **Safety:**
   - PII and link filtering before the reveal.
   - LLM moderation on every message before delivery.
   - Human review queue, strikes, rate limits, bot defense.
7. **Notifications:** web push (PWA) and email, with no message content in them.
8. **Instrumentation:** `domain_events`, PostHog mirror, micro-surveys.
9. **Legal:** ToS, privacy policy, guidelines, NCMEC and TAKE IT DOWN processes, US-only.

### Out

- Romance until after the beta.
- In-app messaging after the reveal (D-28).
- Groups.
- Algorithmic matching beyond logistics.
- Streaks and badges.
- Native apps.
- Images before the reveal.
- The venue partner portal (Phase 4). Partners are onboarded by hand until then.

## 8. Principles

1. **Commit before you meet.** Your 7 questions are locked when a quest starts.
2. **Anonymous to each other, accountable to the platform.**
3. **Leaving is always free; only silence has a cost.**
4. **No lock-in.** Hand people off and earn their return.
5. **Free for users. Safety is never a paid feature.**
6. **Honest recommendations.** Partners are always labeled and only boosted when they're actually relevant.
7. **No fake activity, ever.**
8. **Private intent stays private.** Connection choices are used only to compute the overlap.

## 9. Success metrics

- **North Star (D-19):** **first meetups per week.** A first meetup is a match where both people report meeting, or a coupon is redeemed.
- **Supporting metrics:**
  - Quest completion rate.
  - Match rate per completed quest.
  - Meetup rate per platonic match.
  - Return rate: users who start a new quest within 60 days of completing one.
  - Coupon redemptions per partner.
- **Guardrails:**
  - Quiet-quest rate.
  - Reports per 1,000 messages.
  - PII soft-block rate.
  - Deck-exhaustion rate (supply density).
  - Moderation queue age.
- **Not used:** DAU/MAU, session time.
