# Fourteen Questions: Design Proposal (from scratch)

Date: 2026-12-09
Inputs: `fourteen-questions/README.md` (concept and guiding theories), `product-team/projects/fourteen-questions/intake.md` (12 pain points, freemium, "cloud-native, MVP-fast"), and the legacy schema and pages, used only as reference.

---

## 0. What the legacy code tells us (reference only)

- **Entities:** `users`, `questions`, `quests` (a pair of users), `ions` (one question inside a quest), `messages` (free-text messages inside an ion). The shape is roughly right. A quest is an exchange, and an ion is a question thread.
- **Gaps that this proposal fixes:**
  - **No question order.** `questions` has no `position`, so "first question" is undefined.
  - **No turn state.** Nothing records whose turn it is, when it is due, or how many questions are done.
  - **One-directional pair uniqueness.** `unique(initiator, receiver)` allows both A→B and B→A, so the same two people can have two exchanges.
  - **Over-collected PII.** `users` requires `firstName`, `lastName` and `phoneNumber`. That contradicts the privacy theory.
  - **Missing domain objects.** There are no hide/save marks, connection choices, connections, blocks, reports, moderation results or notifications.
  - **Unscoped messages.** `messages` allows unlimited free chat inside an ion. That is a PII-leak and harassment surface before the reveal (see §1.6).
- **Frontend:** the discovery page is a swipe card with answer, save and hide. The thread page is a chat UI. Both ideas survive. The chat UI does not survive before the reveal.

---

## 1. Interaction model

### 1.1 Vocabulary

| Term | Meaning |
|---|---|
| **Question set** | A user's 7 ordered questions (Q1…Q7). Q1 is the user's public "handshake". |
| **Host** | The user whose Q1 was answered from the deck. |
| **Guest** | The user who answered it and so started the exchange. |
| **Exchange** | One two-person run of 14 questions. In code it is `exchange`; in the UI it is a "conversation". |
| **Turn** | One atomic submission: answer the question asked of you, optionally add an aside, and ask your next question. |
| **Alias** | A per-exchange pseudonym such as "Amber Heron", shown until the reveal. Each exchange uses a different alias, so a person cannot be linked across exchanges. |
| **Slot** | Capacity for one non-terminal exchange (§1.4). |

### 1.2 Turn order: 14 answers, 7 turns each

The host is H and the guest is G. The exchange alternates the two question sets: H1, G1, H2, G2 … H7, G7.

```
turn 1  (G): answers H1            + asks G1     ← created from the discovery deck
turn 2  (H): answers G1            + asks H2
turn 3  (G): answers H2            + asks G2
...
turn 13 (G): answers H7            + asks G7
turn 14 (H): answers G7            (no new question)  → AWAITING_CHOICES
```

- **Even split.** Each person takes exactly 7 turns, answers 7 questions and asks 7 questions.
- **Whose turn:** `turn_user = (turn_number is odd) ? guest : host`, where `turn_number` is the next turn to submit.
- **Question snapshots.** A question's text is copied into the exchange at the moment it is asked. The author can edit their set at any time. Edits affect only questions not yet asked.

### 1.3 State machine

```
                    G answers H1 from deck (turn 1 approved)
                                 │
                                 ▼
 ┌───────────────────────── INVITED ────────────────────────┐
 │  turn: H · deadline: invite_ttl (5d)                     │
 │   H submits turn 2 ─────────────► ACTIVE                 │
 │   H taps "Pass" (template note) ► DECLINED   (terminal)  │
 │   deadline passes ──────────────► EXPIRED    (terminal)  │
 └──────────────────────────────────────────────────────────┘
                                 │
                                 ▼
 ┌───────────────────────── ACTIVE ─────────────────────────┐
 │  turns 2..14 · turn alternates · deadline: turn_ttl (72h)│
 │   turn submitted & approved → next turn, new deadline    │
 │   "I need more time" (1 per person per exchange) → +72h  │
 │   deadline passes ─────────────► LAPSED     (terminal)   │
 │   turn 14 approved ────────────► AWAITING_CHOICES        │
 └──────────────────────────────────────────────────────────┘
                                 │
                                 ▼
 ┌──────────────────── AWAITING_CHOICES ────────────────────┐
 │  both choose privately · deadline: 7d                    │
 │   both submitted → compute overlap                       │
 │     overlap ≠ ∅ ──────────────► MATCHED → creates CONNECTION
 │     overlap = ∅ ──────────────► NO_MATCH   (terminal)    │
 │   deadline: missing choice = "none" → resolve as above   │
 └──────────────────────────────────────────────────────────┘

 From any non-terminal state:
   either user "Disconnect" ───► ENDED      (terminal, ended_by, reason=disconnect)
   either user "Report"     ───► ENDED      (terminal, reason=report) + report row
   moderation action        ───► REMOVED    (terminal)
   account deleted/banned   ───► ENDED / REMOVED
```

**Turn submission substate.** A submitted turn is `pending_moderation` until checks pass, usually within a few seconds (§4).

- **Approved:** the turn is delivered, `turn_number++`, the deadline resets, and the other user is notified.
- **Needs edit:** the author sees inline guidance. Their deadline is extended by at most 1 hour to fix it.
- **Held for human review:** the deadline is frozen for both users.

The exchange state never advances on unmoderated content.

**Terminal-state messaging is neutral and blame-free:**

| State | What the other person sees |
|---|---|
| DECLINED | "They've decided not to continue. Thanks for answering. Your answer was kind." (a template) |
| EXPIRED / LAPSED | "This conversation has closed because time ran out." The person who did not reply is told the same thing, plus an explanation that it counts against their reliability. |
| ENDED | "This conversation has ended." There is no attribution and no reason. |

### 1.4 Timeouts and anti-ghosting

The founder's theory is that "making disconnecting as easy as connecting limits ghosting". In this design, silence is converted into an explicit ending automatically. The two levers are carrots (a graceful exit) and sticks (reliability).

- **Default timers** (config values, to be tuned with data):
  - Invite TTL: 5 days.
  - Turn TTL: 72 hours.
  - Choice TTL: 7 days.
- **Reminders:**
  - At 24h: "your turn" nudge.
  - At deadline minus 12h: final nudge.
  - The final nudge includes two one-tap buttons: **"Reply now"** and **"End kindly"**. "End kindly" sends a template: "I've enjoyed this but I'm stepping away. Take care."
- **One extension per person per exchange** (+72h). The partner sees "They asked for a little more time, until Thu."
- **Reliability score:** an exponentially decayed ratio of turns submitted on time to turns lapsed or expired. Explicit disconnects and passes do **not** lower it. Only silence does. This is the key incentive: leaving properly is free and ghosting is not. Reliability affects:
  1. **Deck ranking.** Low-reliability users' Q1 is shown less often.
  2. **Slots.** A lapse removes one slot for 7 days.
- **Vacation mode:** pauses deck visibility. It does not freeze existing exchanges. The user must end them or use their extensions. This keeps the partner's experience predictable. (Founder decision F5.)

### 1.5 Concurrency (slots): yes, cap it

Recommendation: **5 slots** per user. Every non-terminal exchange (INVITED, ACTIVE, AWAITING_CHOICES) uses one slot, whichever side started it.

Additional rules:

- **"Reply first" gate:** if 3 or more exchanges are waiting on you, the deck's Answer button is disabled with the message "You have 3 people waiting on you."
- **Inbound cap:** at most 2 INVITED exchanges inbound at a time. When a user's slots are full or their inbound cap is reached, their Q1 leaves the deck automatically (§2.4).

Why capping helps quality:

1. **Attention is the scarce resource.** Fourteen thoughtful answers across 20 strangers produce shallow answers and lapses.
2. **It prevents flooding** of attractive or popular users. This is the dating-app failure mode.
3. **It makes answering a commitment**, which raises answer quality from the deck.
4. **It is a natural freemium boundary.** But see F3: paid slots risk turning depth into volume.

### 1.6 Follow-ups within a question thread: a structured "letter", not chat

Strict Q&A feels like a form. Free chat before the reveal undermines the format, invites PII leaks and creates pressure to reply instantly. The compromise is that each turn is a small **letter** with three parts:

```
┌ Turn 6 (you) ─────────────────────────────────────────────┐
│ ① Re: your answer to my Q3   [optional aside, ≤ 400 chars]│
│ ② Answer to their Q3         [required, 40–2000 chars]    │
│ ③ Your next question (Q4)    [pre-filled from your set;   │
│                               editable before sending]    │
└───────────────────────────────────────────────────────────┘
```

- **Aside (①).** An optional reaction to how they answered your previous question ("Ha, I also grew up near a lighthouse…"). It is attached to the question thread it reacts to. There is one aside per thread per person, so each question thread holds at most: the question, an answer, and one aside.
- **Editing the next question (③).** You can reword it before sending, for example to follow up on something they said. The edit is moderated like any question. The exchange snapshot stores the edited text. Your stored set is unchanged unless you tick "save to my set".
- **Nothing else before the reveal.** There are no messages outside your turn. This keeps turn semantics clean, keeps the "whose turn" indicator honest, and limits harassment volume.
- **After the reveal,** connections get free-form messaging (§1.9).

### 1.7 Save and hide semantics (discovery)

| Action | Semantics |
|---|---|
| **Answer** | Opens the composer. The guest must also confirm their own Q1, which is sent with the answer. Submitting creates the exchange (turn 1). Uses a slot. |
| **Save** | Puts the card in a private "Saved" tray (cap 10). Invisible to the author. Does not reserve capacity. If the author becomes ineligible (full slots, paused, blocked), the card greys out with the message "This person isn't taking new conversations right now". A saved card is removed after 14 days or when the author changes their Q1. |
| **Hide** | Permanent, and applies to the **author**, not the text: you never see this person's Q1 again, even if they edit it. Invisible to the author. Hide is undoable from Settings → Hidden for 7 days. |
| **Skip** | Implicit. The card returns to the bottom of the pool. It reappears no sooner than 7 days later and never more than 3 times. |
| **Report** | Hides the author, files a report with a snapshot, and feeds moderation. |

Pairs that have ever had an exchange (in any terminal state) never see each other in the deck again. This is enforced by `pair_history`.

### 1.8 The reveal ceremony and mutual-match logic

**Before the choice.** After turn 14 both users see a "You made it to fourteen" screen and a recap of the 14 questions (collapsible). Then:

```
How would you like to keep in touch with Amber Heron?
Choose any that fit. They'll only see what you BOTH chose.

  [ ] Penpal    — keep writing, no meeting expected
  [ ] Platonic  — friendship, open to meeting
  [ ] Romantic  — (only shown if BOTH have romantic enabled & are eligible)
  ( ) None of these — this was lovely as it was
                                      [ Seal my answer ]
```

**Matching rule:**

```
eligible_types(A,B) = {penpal, platonic}
                    ∪ ({romantic} if romantic_eligible(A,B))
overlap = choices(A) ∩ choices(B) ∩ eligible_types(A,B)
```

- **When romantic is offered.** `romantic_eligible` means both users are 18 or older, both have romantic enabled, and each one's gender and age preferences include the other (F2). Romantic is **not offered at all** when it is ineligible. This prevents someone from choosing an option that could never match, and prevents leaks like "they didn't want romantic" when it was impossible anyway.
- **The ceremony.** Choices are sealed. Neither user sees the other's status beyond "Waiting for them to choose". When the second choice is sealed, both get the reveal at the same moment.
- **Overlap is not empty:** an animated "envelope opens" moment shows "You both chose: Platonic", then the profile unlock.
- **Overlap is empty:** "No shared connection this time. Thanks for fourteen great questions." The exchange is archived read-only (§1.10). There is no indication of what either person chose.
- **Privacy of non-overlapping choices.**
  - Only the overlap is shown. The UI never repeats your own unmatched choices back to you on the result screen.
  - Choices are stored in `connection_choices`. Application code reads them only to compute the overlap.
  - They are never sent to third-party analytics with user IDs (§7).
  - One inference leak is unavoidable: if you chose {penpal, platonic, romantic} and the overlap is {platonic}, you can infer the other person didn't choose romantic. The UI cannot prevent this. The mitigation is copy that frames the overlap positively, plus the "romantic only when eligible" rule.
- **Changing your mind** after a match is easy: downgrade or disconnect from the connection page (§1.9).

### 1.9 After a match: the connection

- **Connection record.** A `connection` is created with `types = overlap`.
- **Profile unlock.** Both users can now see each other's revealed profile fields:
  - Display name.
  - Optional photo.
  - Bio.
  - Approximate location (city), if set.
  - Age band.
  - Opt-in contact handles.
  - Per-field visibility settings, so a user can share some fields with penpal connections and more with platonic and romantic ones (F4).
- **Messaging.** Free-form messages unlock, with lighter moderation. PII is allowed now but still scanned for scams and harassment.
- **Changing the connection type:**
  - **Downgrade** (romantic → platonic only): immediate and unilateral. The other person sees "Connection updated: platonic".
  - **Upgrade:** requires a mutual private re-choice, using the same sealed mechanics.
- **"Want to meet?" (intake pain point 12).** A lightweight structured proposal, not available for penpal-only connections. It includes a suggested public venue type, safety tips, and Accept, Suggest another time, or "Not yet". "Not yet" is a soft, non-committal decline, so nobody has to say no.

### 1.10 Disconnect, block, report, and what persists

| Action | Available | Effect | Other party sees |
|---|---|---|---|
| **Disconnect** | Any exchange or connection, one tap plus a confirm sheet | Immediate terminal state. Pair is added to `pair_history`, so they never re-match. Messaging stops. | "This conversation has ended." / "This connection has ended." |
| **End kindly** | Exchanges | Same as Disconnect, plus a fixed template note | The template note |
| **Block** | Anywhere, including after a disconnect | Disconnect, plus `blocks`. Excluded from all surfaces permanently. Wipes the other person's access to your revealed profile. | Same neutral message. Never "you were blocked". |
| **Report** | Anywhere, including the deck card | Block, plus a `reports` row with an evidence snapshot. Moderation queue. | Same neutral message |

The other person is never told whether they were disconnected, blocked or reported. This is a direct answer to the "abusive backlash" theory: there is nothing to retaliate against and no channel to retaliate through.

**What persists after a disconnect:**

- **For each user:**
  - Your own words remain visible to you in Archive.
  - The other person's answers and asides are **redacted** after a disconnect, block or report: "Their words left with them".
  - After NO_MATCH, EXPIRED or LAPSED, both sides remain readable read-only for 30 days, then redact. (F6: some founders prefer to keep a no-match transcript forever as a "keepsake".)
  - The revealed profile becomes inaccessible immediately.
- **On the server:**
  - Full content is retained for 90 days after termination for safety and reporting.
  - It is retained longer only when attached to an open report or enforcement action.
  - It is then hard-deleted.
  - Aggregate and anonymized metrics are kept.
- **Permanent:** `pair_history` (no re-match) and `blocks` remain.

---

## 2. Discovery and matching

### 2.1 Random or ranked: constrained random with fairness weighting

Do not rank by similarity or attractiveness. The product thesis rests on surprise ("people they wouldn't typically connect with", pain points 2 and 11). Ranking by predicted match would rebuild the filter bubble. The recommended pipeline is:

1. **Hard filters:**
   - Not self.
   - Not hidden or blocked in either direction.
   - Not in `pair_history`.
   - Author is `active` (seen in the last 7 days), not in vacation mode, not suspended.
   - Author has a free slot and is under the inbound cap.
   - Q1 is approved.
   - Language match.
   - Both users fall inside each other's age bounds (F2: should this apply to all connection types or only romantic?).
2. **Weighted random sample:**

   ```
   weight = exposure_fairness × reliability × freshness × diversity_bonus

   exposure_fairness = 1 / sqrt(1 + impressions_last_7d)   // under-shown cards rise
   reliability       = clamp(0.3, 1.0, reliability_score)
   freshness         = 1.2 if author joined < 7d ago else 1.0   // cold-start help for newcomers
   diversity_bonus   = 1.1 if Q1 category differs from viewer's last 3 cards
   ```

3. **Daily deck:** a fixed number of cards per day (for example 12). Scarcity makes each card considered, spreads exposure and makes coming back a habit. The end-of-deck state is honest: "That's everyone for today. New questions tomorrow."

The deck is materialized per user per day (`deck_cards` rows) so that refreshes are stable and impressions are measured accurately.

### 2.2 Cold start with few users

- **Launch in cohorts, not to the open internet.** Waitlist plus weekly "seasons" or drops, seeded in one or two communities (a city, a university alumni group, a hobby community). Density matters more than reach.
- **Invites with a twist:** each user can invite 3 people. An invitee is **never shown** to the inviter, because the experiment is about strangers. Invites grow the pool without breaking the premise.
- **Honest scarcity.** A small daily deck plus "you've seen everyone" is better than recycling cards or padding the deck. **Never** use fake or house users (pain point 6, trust).
- **Notify-on-supply:** "3 new people joined since yesterday" email, once a day at most.
- **Lower friction for the first exchange:** the onboarding finishes on the deck, and the first card shown is from the highest-reliability active user.
- **Prompt of the week (optional growth lever):** a library question that everyone sees as an extra card. Answers go into a public anonymous "wall". This gives content even with few users, but it is a separate surface. Flagged as optional (F9).

### 2.3 Question quality

**Seeded library.** About 300 curated questions, tagged by `category` (playful, curiosity, values, memory, imagination, craft) and `depth` (1–3). Authoring suggests a depth curve: Q1 light, Q7 deepest. Users can pick from the library, remix it, or write their own.

**AI writing coach (inline, not blocking until submit):**

- Runs on blur or debounce with a small, fast model through the AI Gateway (§5) and structured output.
- Feedback types:
  - **Closed question:** "This can be answered with yes or no. Try 'What…' or 'Tell me about…'."
  - **Generic:** "Favorite color" questions get low engagement. Here's a sharper version: …
  - **Too invasive for a stranger:** "This asks for where they live. Questions can't ask for identifying details."
  - **Off-tone or creepy:** sexual content, appearance, or "what are you wearing".
- It offers up to 3 rewrites. The user can accept, edit, or ignore advisory feedback.
- Every rewrite is still the user's choice. The source is recorded as `custom`, `library` or `ai_assisted`.

**Hard rejects at submit:**

- Personally identifying information is sought: location, workplace, socials, phone, real name, photos.
- Sexual content.
- Harassment or hate.
- Links or spam.
- Fewer than 15 characters, or no question form.
- Exact duplicates within the user's own set.

**Q1 bar.** Q1 needs an engagement-quality score of at least a threshold from the coach. It is the only public text, so it is the product's storefront.

**Learning loop.** Track answer rate per impression and median answer length by question, both for library questions and anonymized custom questions. Over time this improves the library and the coach's examples.

**Library monoculture.** If 30% of users pick the same library Q1, the deck becomes repetitive. Cap the same library question as Q1 to at most 1 in 20 deck cards, and nudge users to personalize ("Make it yours" button).

### 2.4 Preventing one popular question from being flooded

1. **Inbound cap** (2 pending invites). When it is reached, the card is removed from all decks in real time.
2. **Slot cap.** When it is full, the card is removed too.
3. **Impression budget:** at most N impressions per day per card (for example 40). Exposure fairness down-weights cards after this.
4. **Answer-race protection:** if a card goes ineligible while someone is composing, their draft is kept. They see "This person just got busy. We'll keep your draft for 48h in Saved and let you know if they open up." There is no lost work.
5. **No popularity signals** are shown anywhere: no answer counts, no "trending".

---

## 3. Key screens and flows

The app is mobile-first and installable as a PWA. Navigation is a bottom tab bar: **Deck · Conversations · Connections · You**.

### 3.1 Onboarding (about 4 minutes; deck reached in one session)

```
[1 Welcome]  "Fourteen questions. No photos, no names — until you both want them."
             [Continue with Google] [Continue with Apple] [Email me a code]
[2 Age gate]  Date of birth  [__/__/____]   → < 18: hard stop, no account stored
             ☐ I agree to the Community Guidelines (3 bullet summary, link)
[3 Why here?] (multi-select, private, used for eligibility not ranking)
             ☐ Penpals  ☐ Friends  ☐ Romance (→ reveals: I am… / Interested in… / ages)
[4 Your questions]  → §3.2 (must finish Q1; Q2–7 can be finished later but
             you can't START an exchange until 7 are written — you'll need Q2 by turn 2)
[5 Notifications]  "Conversations are slow and thoughtful. How should we tell you
             it's your turn?"  [Enable notifications] [Email only]
             (iOS: shows "Add to Home Screen" coach-mark first, required for web push)
[6 Deck]     first card
```

Profile fields (display name, photo, bio, city, handles) are **not asked during onboarding**. They are requested only when the first reveal approaches, around turn 12: "Your reveal is coming. What would you like them to see?" This lowers signup friction (pain point 5) and avoids priming people with appearance.

### 3.2 Question authoring

```
┌ Your seven questions ───────────────────────────── 3/7 ┐
│  Q1  ★ public handshake                                 │
│  ┌───────────────────────────────────────────────────┐  │
│  │ What's a small thing you're irrationally good at? │  │
│  └───────────────────────────────────────────────────┘  │
│   ✓ Open-ended  ✓ Easy to start  ✓ Safe for strangers  │
│                                                         │
│  Q2  light ────────── Q7  deep   (depth guide)          │
│  ┌───────────────────────────────────────────────────┐  │
│  │ do u like music                                   │  │
│  └───────────────────────────────────────────────────┘  │
│   ⚠ Can be answered "yes". Try:                         │
│     • "What song would you play to explain yourself?"   │
│     • "What music did you love that you're now …?"      │
│     [Use] [Use & edit] [Keep mine]                      │
│                                                         │
│  [Browse library ▸]  (filter: playful / values / …)     │
│  Drag ≡ to reorder.          [ Save questions ]         │
└─────────────────────────────────────────────────────────┘
```

### 3.3 Discovery deck

```
┌ Deck ───────────────────────────── 7 of 12 today ─────┐
│                                                       │
│        ┌──────────────────────────────────────┐       │
│        │  A stranger asks:                    │       │
│        │                                      │       │
│        │  "What's a belief you held at 15     │       │
│        │   that you'd defend to this day?"    │       │
│        │                                      │       │
│        └──────────────────────────────────────┘       │
│                                                       │
│     [ Hide ]        [ Save ]        [ Answer ✎ ]      │
│    (never again)   (Saved: 4/10)                      │
│                                         ⋯ Report      │
│  Slots: ●●●○○   Waiting on you: 1                     │
└───────────────────────────────────────────────────────┘

Answer composer (sheet):
┌ Answer ──────────────────────────────────────────────┐
│ "What's a belief you held at 15…"                     │
│ ┌──────────────────────────────────────────────────┐ │
│ │                                                  │ │
│ └──────────────────────────────────────────────────┘ │
│ 40–2000 chars · 212                                   │
│ They'll receive your answer with YOUR first question: │
│  "What's a small thing you're irrationally good at?" │
│ Answering starts a conversation (≈ 7 turns each,      │
│ replies within 3 days).                               │
│ ☐ Don't share contact info — it unlocks at the reveal │
│                               [ Send answer ]         │
└──────────────────────────────────────────────────────┘
```

- Swipe gestures map to Hide (left) and Save (up). Answer is always an explicit tap.
- Buttons are always visible as well, for accessibility.

### 3.4 Conversations (inbox)

```
┌ Conversations ───────────────────────────────────────┐
│ YOUR TURN (2)                                         │
│  ● Amber Heron     Q5 of 14 · due in 1d 4h      ▸    │
│  ● Quiet Lantern   New! answered your Q1 · 4d   ▸    │
│ THEIR TURN (2)                                        │
│    Slate Fox       Q9 of 14 · waiting 20h       ▸    │
│    Paper Moth      Choosing… (sealed)           ▸    │
│ ARCHIVE                                    [Show ▸]  │
└──────────────────────────────────────────────────────┘
```

Sort order: your turn first, ordered by soonest deadline; then their turn. Each row shows a progress pip strip (14 dots).

### 3.5 Exchange thread

The thread is organized as question cards, not chat bubbles.

```
┌ ‹ Amber Heron ─────────────── 9/14 ●●●●●●●●●○○○○○  ⋯ ┐
│                                                       │
│ ┌ Q4 · asked by you ────────────────────────────────┐ │
│ │ "What's a place that changed you?"                │ │
│ │  Amber: "A night bus in Lisbon. I was 22 and …"   │ │
│ │  ↳ You: "I've taken that exact route! …"  (aside) │ │
│ └───────────────────────────────────────────────────┘ │
│ ┌ Q5 · asked by Amber ──────────────────────────────┐ │
│ │ "What do you do when nobody is watching?"         │ │
│ │  You: "Sing badly to my plants…"                  │ │
│ │  ↳ Amber: "The plants deserve it." (aside)        │ │
│ └───────────────────────────────────────────────────┘ │
│ ┌ Q5 · asked by Amber — YOUR TURN ─ due Thu 6pm ────┐ │
│ │  [ Write your turn ]                              │ │
│ └───────────────────────────────────────────────────┘ │
│                                                       │
│ ⋯ menu: Need more time (1 left) · End kindly ·        │
│         Disconnect · Block · Report                   │
└───────────────────────────────────────────────────────┘
```

The "Write your turn" composer is the letter from §1.6:

1. An optional aside on their answer to your last question.
2. Your answer.
3. A preview of your next question, which you can edit before sending.

The composer runs an inline PII check while typing. A soft warning reads: "Looks like a phone number. Contact details unlock after the reveal."

### 3.6 Reveal

- **Choose:** the sealed-choice screen from §1.8.
- **Waiting:** a "Sealed ✓ · waiting for Amber (up to 6 days)" screen.
- **Result:** a full-screen moment.

```
        ✉  →  (opens)
   You and Amber both chose
        ┌──────────────┐
        │  PLATONIC    │
        └──────────────┘
   Meet Maya. (photo if shared)  · she/her · Leeds · 30s
   "Ceramics, night buses, terrible puns."
   [ Say hello ]   [ View profile ]
   You can change or end this anytime.
```

On a no-match result, a gentle screen with a recap of the 14 questions and "Back to the deck".

### 3.7 Connections

```
┌ Connections ─────────────────────────────────────────┐
│ Maya     Platonic · since Nov 12 · 2 new msgs    ▸   │
│ Jonah    Penpal   · since Oct 3                  ▸   │
└──────────────────────────────────────────────────────┘
Connection page: profile · messages · "Want to meet?" (not penpal) ·
  ⋯ Change type (downgrade instant / upgrade = sealed re-choice) ·
    Disconnect · Block · Report · View our 14 questions
```

### 3.8 You (settings and safety)

- **My questions.** Edit the set and see per-question stats: answer rate, average answer length.
- **Revealed profile.** Per-field visibility by connection type (F4).
- **Connection preferences.** Penpal, platonic and romantic toggles, romantic preferences, and age range.
- **Notifications.** Push, email, digest, and quiet hours (default 22:00–08:00 in the user's local time).
- **Availability:**
  - Vacation mode.
  - Slots usage.
  - Reliability, shown softly: "You reply on time 92% of the time."
- **Safety center:**
  - Hidden people (undo within 7 days).
  - Blocked list.
  - My reports and their status.
  - Guidelines.
  - Crisis resources.
- **Account:** sign-in methods and passkeys, data export, delete account (immediate soft delete, hard delete within 30 days).
- **Plan:** Free or Plus (F3).

### 3.9 Notification strategy

The loop is asynchronous. Notifications are the product's heartbeat, but floods kill trust.

| Trigger | Push (PWA) | Email (Resend) | In-app |
|---|---|---|---|
| Your turn (new turn received) | immediate, unless quiet hours | only if push is unavailable or the push isn't opened within 2h; otherwise in the daily digest | badge |
| New inbound answer to your Q1 | immediate | same rule | badge |
| 24h reminder | yes | yes, if no push | — |
| Final reminder (12h left) with "End kindly" | yes | yes, always (this one matters) | banner |
| Extension used by partner | no | no | inline |
| Exchange ended, lapsed, declined | no | in the digest only | inline |
| Reveal ready to choose | yes | yes | modal |
| Reveal result | yes | yes | modal |
| Connection message | yes (collapsed per thread) | digest | badge |
| New people joined (cold start) | no | max one per day, opt-in | — |

- **Privacy:**
  - Notification bodies never contain answer text, only aliases and counts: "Amber Heron answered your question."
  - Emails don't contain answer text either. Inboxes are often shared or previewed.
- **Delivery mechanics:**
  - All sends go through a `notification_outbox` with a `dedupe_key` (for example `turn:{exchange}:{n}:reminder24`), so retries are idempotent.
  - Delivery is throttled to at most 1 push per exchange per 2 hours and a global cap of 6 pushes per day.
  - Quiet hours are respected.
- **PWA:**
  - Use `manifest.webmanifest` and a service worker with Web Push (VAPID).
  - iOS needs Add to Home Screen first, so show a coach-mark before asking for permission.
  - Ask for push permission only after the user has sent their first answer, when the value is obvious.

---

## 4. Safety by design

### 4.1 Moderation pipeline (questions, answers, asides, post-reveal messages)

The product is asynchronous, so moderation can sit **in the write path before delivery** without hurting the user experience. The send button shows "Sending…" for 1–3 seconds.

```
submit ─► [L0 validate] ─► [L1 deterministic] ─► [L2 LLM classify] ─► decision
             zod/len         PII regex, URL,        AI Gateway,            │
                             blocklists,            structured output      │
                             rate limits                                   ▼
          allow → deliver · notify          soft_block → inline "edit" message
          hold → human queue (deadline frozen) · block → reject + strike
          crisis → deliver resources to author; route to human review
```

**L1, deterministic (fast and free):**

- `libphonenumber` scan, including spaced or obfuscated digits ("five five five", "5 5 5", emoji digits, "zero").
- Emails.
- URLs and domains.
- `@handles`.
- Platform keywords near tokens: ig, insta, snap, sc, tg, telegram, whatsapp, wa, discord, kik, venmo, cashapp, onlyfans.
- Address patterns.
- Full-name heuristics ("my name is X Y").
- A known-scam phrase list.

**L2, LLM:** a small, fast model via the AI Gateway, called with AI SDK `generateObject` and a zod schema:

```ts
{ categories: { harassment, hate, sexual, sexual_minors, self_harm, violence_threat,
                pii_disclosure, pii_solicitation, scam_spam, off_platform_push },
  severity: 0-3, decision: "allow"|"soft_block"|"hold"|"block"|"crisis",
  user_message?: string }   // friendly, specific edit guidance
```

- **Context.** The prompt includes the question being answered and the exchange stage. "Where do you live?" is creepy as a Q1 but harmless when someone answers "I live near the sea" without specifics.
- **Fallback.** A Gateway provider fallback chain handles outages. If all providers fail:
  - New accounts (under 7 days old or under 3 completed exchanges) are **held**, meaning delivery is delayed and the user is told so.
  - Trusted accounts are delivered, with an async re-check queued.
- **Logging.** Every decision is stored in `moderation_checks` for audit and tuning.

**Before and after the reveal:**

- **Before the reveal:** `pii_disclosure`, `pii_solicitation` and `off_platform_push` result in **soft_block** with an explanation: "Contact details and socials unlock if you both choose to connect."
- **After the reveal:** PII is allowed. Scam, harassment and threat categories still apply.

**Self-harm:** never silently block. Deliver crisis resources to the writer, and route to human review with priority.

**Human review.** A minimal admin page (`/admin/review`, role-gated) offers:

- A queue of holds and reports.
- Context: the exchange so far, both users' reliability and strike history.
- Actions: dismiss, warn, remove content, suspend for 7 days, or ban.

**Strike ladder:** 1 strike = warning, 2 = 7-day suspension, 3 = ban. Severe violations (threats, sexual content involving minors, scams) result in an immediate ban.

### 4.2 Rate limits and anti-abuse

| Scope | Limit |
|---|---|
| Signup | Vercel BotID on the signup and sign-in routes. Vercel Firewall rate rule per IP. Email or OAuth verification is required. |
| Exchanges started (deck answers) | 5 per day, also bounded by slots |
| Turn submissions | 20 per hour (bursts happen after a vacation) |
| Question edits | 30 per day |
| AI coach calls | 60 per day per user, cached by text hash |
| Reports | 10 per day. Reporter quality is tracked; repeated frivolous reports lower their weight. |
| Post-reveal messages | 60 per hour per connection |

Implementation:

- Endpoint-level limits use Vercel Firewall custom rate-limit rules.
- Business limits use Postgres counters (`rate_limit_buckets`), checked inside the same transaction as the action.
- If load ever requires it, swap to Upstash Redis via the Marketplace.

**Bot and scam heuristics:** flag accounts with any of the following:

- Answer text similarity across exchanges above 0.9 (copy-paste).
- Off-platform pushes.
- Turns submitted in under 20 seconds with long text.

Flagged accounts get a shadow restriction: they stay in the deck only for each other until reviewed.

### 4.3 Age gate

- **Collection.** Date of birth is collected at signup. Under 18 is a hard stop: no account is created, the event is logged without PII, and the device gets a cooldown cookie.
- **Enforcement.** Users are 18+ only. DOB is stored, and `age_band` is derived from it.
- **Signals.** The LLM classifier includes a `possible_minor` signal: language indicating school year, age, and similar. It routes to review and can lock the account pending age assurance.
- **Later, if regulation or app-store distribution requires it:** a third-party age-assurance vendor or ID check before romantic eligibility (F7).

### 4.4 Preventing PII before the reveal

1. **Product design:**
   - No profile before the reveal.
   - Aliases are per exchange.
   - No images or links before the reveal.
   - Notifications contain no content.
2. **Input:**
   - Live client-side L1 scanning while typing gives a gentle inline nudge.
   - The server enforces the same rules at submit.
3. **Q1 guard:** questions cannot solicit PII, so "What's your Insta?" is rejected.
4. **Cross-turn assembly:** the LLM gets the last 2 turns from the same author, which catches "my handle starts with…" then "…and ends with".
5. **Repeat attempts:** a third soft-block for PII in the same exchange becomes a hold plus a warning.
6. **Copy:** frame the rule as a feature ("Your identity is protected until you both choose"), not as a punishment.

---

## 5. Recommended architecture (solo or small team, late 2026, on Vercel)

### 5.1 Summary

| Concern | Recommendation | Main alternative |
|---|---|---|
| Framework | **Next.js 16 App Router**: RSC for reads, Server Actions for mutations, `proxy.ts` for auth redirects, Cache Components where useful | Keep tRPC v11 alongside |
| API layer | **No tRPC.** A typed service layer `src/server/services/*` with zod inputs, called from Server Actions and a few Route Handlers (push subscribe, webhooks, job endpoints) | tRPC if a native app is planned within 6 months |
| Database | **Neon Postgres** via the Vercel Marketplace, with **Drizzle** (neon-serverless or Postgres driver) | Supabase (if you want built-in auth and storage), PlanetScale Postgres |
| Auth | **Better Auth** (Drizzle adapter; email OTP or magic link, Google, Apple, passkeys) | Clerk |
| Email | **Resend** + React Email | Postmark |
| Push | Web Push (`web-push`, VAPID) from a queue consumer | OneSignal |
| Jobs and timers | **Deadline column + Vercel Schedules sweeper** (every 5 minutes) + **Vercel Queues** for fan-out (notifications, moderation retries, analytics export) | Vercel Workflow with a durable `sleep` per turn |
| AI | **AI SDK + Vercel AI Gateway** (moderation, question coach). Small fast model, provider fallback, budgets and spend reporting. | Direct provider SDK plus a provider moderation endpoint |
| Bot defense | Vercel BotID + Firewall rate rules | Cloudflare Turnstile |
| Product analytics | **PostHog** (funnels, cohorts, flags, surveys) + Postgres `domain_events` as source of truth | Vercel Web Analytics (traffic only) + SQL |
| Errors and observability | Sentry or Vercel Observability; `@vercel/otel` | — |
| Feature flags | Vercel Flags, or PostHog flags (one tool) | — |
| Payments (later) | Stripe Billing | Lemon Squeezy |
| Images (post-reveal photos) | Vercel Blob (private, signed URLs) | S3/R2 |

### 5.2 Justifications

**Server Actions vs tRPC.**

- The app is web-only, form-centric and low-interactivity. Every mutation is a form: answer, save, hide, submit a turn, choose. Server Actions with zod plus `useActionState` cover that with no client data layer. RSC reads are cached per request and revalidated with `revalidateTag` / `updateTag` after mutations.
- tRPC adds a second RPC surface, React Query, and a provider tree, and the old code shows that cost.
- Keep the business logic framework-agnostic in a service layer. If a native app arrives, expose the same services via Route Handlers or by adding tRPC then.
- Caveat: Server Actions are public POST endpoints. Every action must re-authenticate, authorize and validate. Wrap them in a small `action(schema, handler)` helper (or `next-safe-action`).

**Neon + Drizzle.**

- Relational integrity matters here: state machines, unique pairs, and transactions for turn submission with `SELECT … FOR UPDATE` on the exchange row.
- Neon's per-preview **database branching** suits solo development: each PR gets a seeded branch. Scale-to-zero keeps the MVP cheap. Marketplace provisioning injects the env vars.
- Drizzle is SQL-shaped, has light migrations, and works with partial indexes and check constraints, which this design uses heavily.
- Upgrade Drizzle to current; the old one is 0.30.

**Better Auth vs Clerk.**

- *Better Auth (recommended):*
  - Users live in your Postgres, so the "privacy-first" positioning is easy to keep honest. There is no third party holding the identity graph.
  - No per-MAU pricing, which suits freemium with many low-activity users.
  - First-class passkeys and email OTP.
  - Easy joins, with no webhook sync. The old Clerk setup needed a mirrored `users` table and sync.
  - Costs: you own security-sensitive configuration (rate limits on OTP, session handling), and there is less turnkey bot protection. Mitigate with BotID.
- *Clerk:*
  - Fastest path, with hosted UI, built-in bot and fraud signals, and native Marketplace integration.
  - Costs: per-MAU pricing at scale, identity data held by a vendor, and webhook sync to a local user table.
  - A reasonable choice if the founder wants to spend zero time on auth.

**Resend.** Excellent developer experience, React Email templates shared with the app's design system, webhooks for bounces and complaints (feeding `notification_prefs.email_status`), and Marketplace availability.

**Timers: why a sweeper and not one workflow per turn.**

- The truth is a column: `exchanges.turn_deadline_at`, plus `next_reminder_at`.
- A **Vercel Schedules** job every 5 minutes runs an idempotent sweep:

  ```sql
  UPDATE exchanges SET state='lapsed', ...
  WHERE state IN ('invited','active','awaiting_choices') AND deadline_at < now()
  RETURNING ...
  ```

  It also selects due reminders. Each transition writes outbox rows, and **Vercel Queues** consumers deliver them.
- This is trivially correct under retries, easy to inspect in SQL, and survives deploys.
- **Vercel Workflow** (durable functions with `sleep("72h")`) is elegant per exchange. But extensions, freezes during moderation holds, and disconnects mean cancelling and re-arming sleeps, and that adds state in two places. Revisit Workflow for multi-step processes like human-review escalations, or for the "Want to meet?" flow.

**AI Gateway.**

- One key and one bill across providers.
- Fallbacks for moderation availability.
- Per-feature budgets: coach vs moderation.
- Observability of latency and cost.
- Model choice stays a config string, so you can A/B a cheaper classifier.
- Keep prompts and schemas in-repo with an eval set of about 300 labeled examples, covering creepy questions, PII obfuscations and benign edge cases. Run it in CI on prompt changes.

### 5.3 Code layout

```
src/
  app/(marketing)/…            landing, guidelines, privacy
  app/(app)/deck|conversations|connections|you/…
  app/(app)/conversations/[exchangeId]/page.tsx
  app/admin/review/…
  app/api/push/subscribe/route.ts · api/webhooks/resend/route.ts · api/jobs/*
  proxy.ts                     session check & redirects
  server/db/schema/*.ts        drizzle tables (§6)
  server/services/             exchange.ts (state machine), deck.ts, moderation.ts,
                               notify.ts, connections.ts, safety.ts, analytics.ts
  server/actions/*.ts          thin Server Actions → services
  server/jobs/sweeper.ts, queue consumers
  lib/pii/ (shared client+server L1 detectors) · lib/ai/ (prompts, schemas, evals)
```

`exchange.ts` exposes pure transition functions: `(state, event) → {newState, effects[]}`. These are unit-tested exhaustively. Effects (outbox rows, analytics events) are written in the same transaction.

---

## 6. Data model (Drizzle-ish pseudocode)

Conventions:

- IDs are `uuid` v7, which sort by time.
- Timestamps are `timestamptz`.
- `lo`/`hi` columns hold the two user IDs ordered so that `lo < hi`. This enforces a single unordered pair.
- Better Auth owns `user`, `session`, `account`, `verification` and `passkey`. The app tables reference `user.id`.

```ts
// ── enums ──────────────────────────────────────────────────────────────
enum account_status      { active, vacation, suspended, banned, deleted }
enum connection_type     { penpal, platonic, romantic }
enum question_source     { custom, library, ai_assisted }
enum mod_status          { pending, approved, needs_edit, held, rejected }
enum exchange_state      { invited, active, awaiting_choices,
                           matched, no_match, declined, expired, lapsed, ended, removed }
enum end_reason          { disconnect, end_kindly, block, report, moderation,
                           account_deleted, timeout_invite, timeout_turn, timeout_choice }
enum deck_action         { shown, answered, saved, hidden, skipped, reported }
enum report_status       { open, actioned, dismissed }
enum notif_channel       { push, email, in_app }

// ── profile & preferences ─────────────────────────────────────────────
profiles {
  user_id            uuid PK → user.id ON DELETE CASCADE
  status             account_status NOT NULL DEFAULT 'active'
  birth_date         date NOT NULL                         // 18+ enforced in app + CHECK
  display_name       varchar(40)                           // revealed only
  bio                varchar(300)
  photo_blob_key     text                                  // private Blob
  city               varchar(80)
  pronouns           varchar(30)
  contact_handles    jsonb                                 // [{kind, value}] revealed only
  field_visibility   jsonb NOT NULL DEFAULT '{}'           // field → min connection_type
  open_to            connection_type[] NOT NULL DEFAULT '{penpal,platonic}'
  gender_identity    text                                  // only if romantic enabled
  romantic_seeking   text[]
  age_min            int NOT NULL DEFAULT 18 CHECK (age_min >= 18)
  age_max            int NOT NULL DEFAULT 99 CHECK (age_max >= age_min)
  locale             varchar(10) NOT NULL DEFAULT 'en'
  timezone           text NOT NULL
  quiet_start/quiet_end  time
  slots_base         int NOT NULL DEFAULT 5
  reliability        real NOT NULL DEFAULT 1.0              // EWMA
  trust_level        smallint NOT NULL DEFAULT 0            // 0 new … 3 trusted
  strikes            smallint NOT NULL DEFAULT 0
  plan               text NOT NULL DEFAULT 'free'
  last_active_at     timestamptz NOT NULL
  onboarded_at, created_at, deleted_at
  INDEX (status, last_active_at)
}

// ── questions ─────────────────────────────────────────────────────────
question_library {
  id uuid PK, text varchar(200) NOT NULL, category text NOT NULL,
  depth smallint CHECK (depth BETWEEN 1 AND 3), active bool DEFAULT true,
  answer_rate real, created_at
}

questions {                                   // versioned: edits insert new row
  id              uuid PK
  user_id         uuid → user.id ON DELETE CASCADE
  position        smallint NOT NULL CHECK (position BETWEEN 1 AND 7)
  text            varchar(200) NOT NULL
  source          question_source NOT NULL
  library_id      uuid → question_library.id NULL
  mod_status      mod_status NOT NULL DEFAULT 'pending'
  quality_score   real                                    // coach score (Q1 gate)
  is_current      bool NOT NULL DEFAULT true
  created_at, superseded_at
  UNIQUE (user_id, position) WHERE is_current            // partial unique
  INDEX (user_id) WHERE is_current
}

// ── discovery ─────────────────────────────────────────────────────────
discovery_pool {                       // one row per author; maintained by triggers/services
  author_id            uuid PK → user.id
  q1_id                uuid → questions.id
  q1_category          text
  eligible             bool NOT NULL      // status active, q1 approved, slots free, inbound<cap
  open_slots           smallint NOT NULL
  inbound_pending      smallint NOT NULL
  impressions_7d       int NOT NULL DEFAULT 0
  impressions_today    int NOT NULL DEFAULT 0
  reliability          real NOT NULL
  locale, age_band, joined_at, last_active_at
  INDEX (eligible, locale) WHERE eligible
}

deck_cards {                          // materialized daily deck + every viewer interaction
  viewer_id      uuid → user.id ON DELETE CASCADE
  author_id      uuid → user.id ON DELETE CASCADE
  question_id    uuid → questions.id
  deck_date      date NOT NULL
  position       smallint NOT NULL
  last_action    deck_action NOT NULL DEFAULT 'shown'
  shown_at, acted_at
  PK (viewer_id, deck_date, position)
  UNIQUE (viewer_id, deck_date, author_id)
  INDEX (author_id, shown_at)                       // impression counts
}

viewer_marks {                        // persistent save/hide (author-level)
  viewer_id   uuid, author_id uuid, kind text CHECK (kind IN ('save','hide'))
  question_id uuid                                  // the Q1 saved (saves expire on Q1 change)
  created_at, expires_at                            // saves: +14d; hides: NULL
  PK (viewer_id, author_id, kind)
  INDEX (viewer_id, kind, created_at)
}

pair_history {                         // any two users who ever exchanged: never re-match
  user_lo uuid, user_hi uuid, first_exchange_id uuid, created_at
  PK (user_lo, user_hi)  CHECK (user_lo < user_hi)
}

blocks {
  blocker_id uuid, blocked_id uuid, created_at, source text  // 'block'|'report'
  PK (blocker_id, blocked_id)
  INDEX (blocked_id)
}

// ── exchanges ─────────────────────────────────────────────────────────
exchanges {
  id                 uuid PK
  host_id            uuid → user.id         // owner of answered Q1
  guest_id           uuid → user.id
  user_lo, user_hi   uuid                   // generated: least/greatest(host, guest)
  host_alias, guest_alias  varchar(40) NOT NULL
  state              exchange_state NOT NULL DEFAULT 'invited'
  next_turn          smallint NOT NULL DEFAULT 2 CHECK (next_turn BETWEEN 1 AND 15)
  turn_user_id       uuid NULL              // NULL when awaiting_choices / terminal
  deadline_at        timestamptz NULL
  next_reminder_at   timestamptz NULL
  frozen_at          timestamptz NULL       // moderation hold
  host_extension_used  bool NOT NULL DEFAULT false
  guest_extension_used bool NOT NULL DEFAULT false
  started_at, last_turn_at, completed_at, ended_at
  ended_by           uuid NULL
  end_reason         end_reason NULL
  content_redacted_at timestamptz NULL      // retention job
  version            int NOT NULL DEFAULT 0 // optimistic concurrency
  CHECK (host_id <> guest_id)
  UNIQUE (user_lo, user_hi)                 // one exchange per pair EVER (pairs never re-match)
  INDEX (turn_user_id, deadline_at)
        WHERE state IN ('invited','active')          // "your turn" inbox
  INDEX (host_id, state), INDEX (guest_id, state)    // inbox & slot counts
  INDEX (deadline_at) WHERE state IN ('invited','active','awaiting_choices')  // sweeper
  INDEX (next_reminder_at) WHERE next_reminder_at IS NOT NULL                  // sweeper
}

exchange_questions {                  // the 14 question threads (snapshot on ask)
  exchange_id   uuid → exchanges.id ON DELETE CASCADE
  ordinal       smallint CHECK (ordinal BETWEEN 1 AND 14)    // H1=1,G1=2,H2=3,…
  asked_by      uuid → user.id
  source_question_id uuid → questions.id NULL
  text          varchar(200) NOT NULL                        // snapshot (may be edited at ask)
  asked_at      timestamptz NOT NULL
  PK (exchange_id, ordinal)
}

exchange_entries {                    // answers + asides; each turn writes 1–2 rows
  id            uuid PK
  exchange_id   uuid
  ordinal       smallint                // which question thread
  turn_number   smallint NOT NULL CHECK (turn_number BETWEEN 1 AND 14)
  author_id     uuid → user.id
  kind          text CHECK (kind IN ('answer','aside'))
  body          text NOT NULL CHECK (char_length(body) <= 2000)
  mod_status    mod_status NOT NULL DEFAULT 'pending'
  delivered_at, read_at, created_at, redacted_at
  FK (exchange_id, ordinal) → exchange_questions
  UNIQUE (exchange_id, ordinal, author_id, kind)   // 1 answer + ≤1 aside per person per thread
  UNIQUE (exchange_id, turn_number) WHERE kind = 'answer'
  INDEX (exchange_id, turn_number)
}

turn_drafts {                         // autosave; also preserves deck drafts on race
  user_id uuid, exchange_id uuid NULL, target_author_id uuid NULL,
  payload jsonb, updated_at, expires_at
  PK (user_id, coalesce(exchange_id, target_author_id))
}

extensions_log { exchange_id, user_id, granted_at, new_deadline }   // optional audit

// ── reveal & connections ──────────────────────────────────────────────
connection_choices {                  // PRIVATE: only overlap computation reads this
  exchange_id   uuid → exchanges.id ON DELETE CASCADE
  user_id       uuid
  choices       connection_type[] NOT NULL       // '{}' = none
  offered       connection_type[] NOT NULL       // what was eligible at choice time
  sealed_at     timestamptz NOT NULL
  PK (exchange_id, user_id)
}

connections {
  id            uuid PK
  exchange_id   uuid UNIQUE → exchanges.id
  user_lo, user_hi uuid  CHECK (user_lo < user_hi)
  types         connection_type[] NOT NULL CHECK (cardinality(types) > 0)
  status        text NOT NULL DEFAULT 'active'   // active | ended
  created_at, ended_at, ended_by, end_reason
  UNIQUE (user_lo, user_hi)
  INDEX (user_lo) WHERE status='active', INDEX (user_hi) WHERE status='active'
}

connection_type_changes {             // downgrades (instant) & sealed upgrade proposals
  id, connection_id, user_id, kind ('downgrade'|'upgrade_choice'),
  types connection_type[], created_at, resolved_at
}

connection_messages {
  id uuid PK, connection_id uuid → connections.id ON DELETE CASCADE,
  sender_id uuid, body text CHECK (char_length(body) <= 4000),
  mod_status mod_status NOT NULL, created_at, read_at, redacted_at
  INDEX (connection_id, created_at DESC)
}

meet_proposals {                      // "Want to meet?" (pain point 12)
  id, connection_id, proposer_id, venue_kind, proposed_window tstzrange,
  status ('pending','accepted','not_yet','countered','cancelled'), created_at, responded_at
}

// ── safety ────────────────────────────────────────────────────────────
moderation_checks {
  id uuid PK
  subject_type text  // question|entry|connection_message|profile_field|exchange_question
  subject_id uuid, author_id uuid
  layer text         // 'l1'|'l2'|'human'
  model text NULL, prompt_version text NULL
  categories jsonb, severity smallint, decision text, latency_ms int, created_at
  INDEX (subject_type, subject_id), INDEX (author_id, created_at)
  INDEX (decision, created_at) WHERE decision IN ('hold','block','crisis')
}

reports {
  id uuid PK, reporter_id uuid, reported_id uuid,
  exchange_id uuid NULL, connection_id uuid NULL, deck_question_id uuid NULL,
  reason text NOT NULL, details varchar(1000),
  evidence jsonb NOT NULL,            // frozen snapshot of relevant content
  status report_status NOT NULL DEFAULT 'open',
  priority smallint NOT NULL DEFAULT 2,
  reviewed_by uuid NULL, resolution text NULL, created_at, resolved_at
  INDEX (status, priority, created_at), INDEX (reported_id)
}

enforcement_actions {
  id, user_id, action ('warn','suspend','ban','restrict_deck','remove_content'),
  reason, report_id NULL, expires_at NULL, created_by, created_at
  INDEX (user_id, created_at)
}

rate_limit_buckets {
  key text, window_start timestamptz, count int NOT NULL,
  PK (key, window_start)              // prune with sweeper
}

// ── notifications ─────────────────────────────────────────────────────
push_subscriptions {
  id uuid PK, user_id uuid, endpoint text UNIQUE, p256dh text, auth text,
  user_agent text, created_at, last_success_at, failed_count smallint DEFAULT 0
}

notification_prefs {
  user_id uuid PK, push_enabled bool, email_mode text ('immediate'|'digest'|'off'),
  email_status text ('ok','bounced','complained'), digest_hour smallint
}

notification_outbox {
  id uuid PK, user_id uuid, kind text, channel notif_channel,
  payload jsonb, dedupe_key text UNIQUE,
  scheduled_for timestamptz NOT NULL, sent_at NULL, opened_at NULL, error text NULL
  INDEX (scheduled_for) WHERE sent_at IS NULL
}

// ── analytics source of truth ─────────────────────────────────────────
domain_events {                       // append-only; mirrored to PostHog without private props
  id uuid PK, user_id uuid NULL, name text NOT NULL, props jsonb NOT NULL,
  exchange_id uuid NULL, occurred_at timestamptz NOT NULL DEFAULT now()
  INDEX (name, occurred_at), INDEX (user_id, occurred_at)
}

surveys { id, user_id, survey_key, exchange_id NULL, answers jsonb, created_at
          UNIQUE (user_id, survey_key, exchange_id) }

// ── monetization (later) ──────────────────────────────────────────────
subscriptions { user_id PK, stripe_customer_id, plan, status, current_period_end }
```

**Key transaction: submitting a turn (pseudocode).**

```
BEGIN
  ex = SELECT … FROM exchanges WHERE id=$1 FOR UPDATE
  assert ex.state in (invited, active) and ex.turn_user_id = me and not frozen
  assert next_turn matches client's expected turn (idempotency)
  insert exchange_entries(answer [+ aside]) mod_status='pending'
  if next_turn < 14: insert exchange_questions(next ordinal, snapshot text)
  enqueue moderation(turn)               → Queues
COMMIT
moderation consumer (approved):
BEGIN … FOR UPDATE
  mark entries approved; set delivered_at
  ex.next_turn++ ; ex.turn_user_id = other ; deadline = now()+72h ; reminder = now()+24h
  if turn 14: state='awaiting_choices', deadline = now()+7d, turn_user_id=NULL
  if invited and turn 2: state='active'
  update discovery_pool counters; insert outbox + domain_events
COMMIT
```

The slot count is computed as:

```
count(*) FROM exchanges
WHERE me IN (host_id, guest_id)
  AND state IN ('invited','active','awaiting_choices')
```

It is checked with `FOR UPDATE` on the user's `discovery_pool` row, which serializes concurrent starts.

---

## 7. Analytics: events and how they test the theories

**Principles:**

- `domain_events` in Postgres is the ground truth, written in the same transaction as state changes.
- A queue consumer mirrors events to PostHog for funnels and cohorts.
- **Private props are never mirrored:** connection choices, gender, DOB, and content.
- PostHog uses a pseudonymous `distinct_id`.
- Client-side events (impressions, views) go straight to PostHog with autocapture **off**.

### 7.1 Event catalog

| Stage | Event | Key props |
|---|---|---|
| Acquisition | `signup_started`, `signup_completed` | method, invite_code?, cohort |
| | `age_gate_blocked` | (no PII) |
| Onboarding | `onboarding_step_completed` | step, ms_on_step |
| | `connection_prefs_set` | open_to_count (not the types → PostHog; full types in DB only) |
| Authoring | `question_drafted` | position, source, length |
| | `coach_feedback_shown` / `coach_suggestion_accepted` | position, feedback_type |
| | `question_rejected` | position, category |
| | `question_set_completed` | ms_since_signup, n_library, n_ai_assisted |
| Discovery | `deck_opened`, `card_shown` | deck_position, q1_category, author_tenure_bucket |
| | `card_answered` / `card_saved` / `card_hidden` / `card_reported` / `card_skipped` | dwell_ms |
| | `deck_exhausted` | cards_seen |
| | `answer_composer_abandoned` | chars_typed |
| Exchange | `exchange_started` | (= turn 1) answer_len |
| | `invite_accepted` / `invite_declined` / `invite_expired` | hours_to_response |
| | `turn_submitted` | turn_number, answer_len, aside_used, next_q_edited, hours_since_received |
| | `turn_moderation_result` | decision, categories, latency_ms |
| | `pii_soft_block_shown` | kind (phone/handle/…) |
| | `reminder_sent` | which (24h/final), channel |
| | `extension_used` | turn_number |
| | `exchange_lapsed` | turn_number, who_lapsed (role) |
| | `exchange_ended` | turn_number, reason (disconnect / end_kindly / block / report), initiator role |
| | `exchange_completed` | days_elapsed, total_chars, asides_count |
| Reveal | `choice_sealed` | n_types_offered, n_chosen (counts only) |
| | `choice_timed_out` | |
| | `reveal_viewed` | outcome (match / no_match) |
| | `match_created` | n_overlap (types aggregated server-side only) |
| Connection | `profile_viewed`, `connection_message_sent` | days_since_match |
| | `connection_type_changed` | direction |
| | `meet_proposed` / `meet_responded` | response |
| | `connection_ended` | days_since_match, reason |
| Safety | `report_filed` | surface, reason; `enforcement_action` (admin) |
| Notifications | `notification_sent` / `opened` | kind, channel, latency_to_open |
| | `push_permission` | result; `pwa_installed` |
| Surveys | `survey_answered` | key (see below) |

**Micro-surveys** (one question, optional, at most one per week):

- `post_exchange_self`: "How much did you feel like yourself in this conversation?" (1–5). Asked after turn 14 or after an ending.
- `post_reveal_would_have`: "If you'd seen their profile first, would you have started talking?" (Yes / No / Unsure)
- `post_end_feeling`: "How did that ending feel?" (1–5), to both sides after an ENDED or LAPSED state.
- `connection_30d`: "Is this connection still meaningful to you?" (Yes / Somewhat / No)
- `seeking_elsewhere`: asked once at onboarding: "Where else do you look for non-romantic connection?"

### 7.2 Funnel and North Star

```
signup → question_set_completed → first card_answered (or first invite accepted)
→ exchange reaches turn 4 → turn 8 → turn 14 → match_created → connection active at D30
```

- **North Star:** *retained connections per weekly active user.* A retained connection is one with at least one message from each side in days 21–30 after the match.
- **Guardrails:**
  - Lapse rate per turn.
  - Report rate per 1,000 turns.
  - PII soft-block rate.
  - p50 hours to reply.
  - Deck exhaustion rate (cold-start health).

### 7.3 Theory → measurement

| Founder theory | Test |
|---|---|
| Non-romantic, non-professional seekers are underserved | Share of users with `open_to` excluding romantic. Distribution of overlap types. D30 retention of penpal/platonic connections vs romantic. `seeking_elsewhere` answers. |
| There is a gap for connection outside your circle | Invite-code users vs organic, by retention. Survey: "Have you made a new friend outside your circle this year?" at D60. |
| A public profile makes people defensive; privacy helps openness | Answer length and aside usage by turn. `post_exchange_self` scores. Optional A/B: reveal display name at turn 7 vs turn 14 (behind a flag), then compare depth and completion. |
| Knowing someone first leads to connections you wouldn't have made | `post_reveal_would_have` = "No" share among matches. Age-band and location distance of matched pairs vs random pairs. |
| Easy disconnect limits ghosting | Ratio of explicit endings (disconnect / end kindly / decline) to silent endings (lapsed / expired). Track by cohort as the reminder and "End kindly" UX changes. Target above 60% explicit. |
| Immediate, handled disconnects avoid backlash | Reports and blocks filed *after* an ending, attempted contact after an ending (should be impossible; monitor for leaks), `post_end_feeling` for the receiving side. |
| Fun (pain point 7) | D7/D30 return, cards per session, deck_exhausted → next-day return. |
| Polarization (pain point 11) | Optional, opt-in "perspective" tags (F8). Share of matches across differing tags vs a random baseline. |

---

## 8. Decisions that need the founder's input

1. **F1, follow-ups:** a structured "letter" turn (answer, one optional aside, editable next question) with no free chat before the reveal. Is that the right amount of conversation?
2. **F2, romantic eligibility and age ranges:** should gender and age preferences filter the *deck* for everyone (which shrinks the pool and contradicts "people you wouldn't normally meet") or only gate whether *romantic is offered* at the reveal (recommended)? Should age range apply to platonic and penpal at all?
3. **F3, freemium boundary:** what is paid? The recommendation is to **never** sell extra slots, profile peeks or priority deck placement, because they break fairness and the premise. Candidates: unlimited saved cards, extra daily cards, question insights, extra extensions, themes and keepsake export, and post-reveal perks.
4. **F4, what unlocks at the reveal:** display name, photo and city by default? Per-connection-type visibility? Is a photo allowed at all for penpals?
5. **F5, timers:** 72h per turn, 5-day invite and 7-day choice windows, and whether vacation mode freezes exchanges (not recommended) or only pauses the deck.
6. **F6, post-disconnect persistence:** redact the other person's words on disconnect (recommended), and what happens to no-match transcripts: 30-day read-only, or keep forever as a keepsake?
7. **F7, age assurance:** is DOB self-attestation enough for launch, or is ID or age-estimation needed before romantic is enabled? This depends on target jurisdictions (UK OSA, some US state laws).
8. **F8, polarization:** should discovery deliberately mix viewpoints using opt-in tags, or stay purely random?
9. **F9, cold-start levers:** a cohort or "season" launch in one community, invites (never shown to the inviter), and an optional public "prompt of the week" wall. Which community is the seed?
10. **F10, auth vendor:** Better Auth (data ownership, no per-MAU cost) vs Clerk (zero auth maintenance).
11. **F11, slot cap:** whether 5 concurrent exchanges is right, and whether the "reply first" gate at 3 waiting is too strict.
