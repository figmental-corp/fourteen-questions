# 02 · Experience Design

*Status: **Founder-reviewed 2026-12-11.** Decisions are referenced as D-xx ([06-decision-log.md](06-decision-log.md)). The original from-scratch proposal ([research/04-design-proposal.md](research/04-design-proposal.md)) assumed hard turn deadlines, no chat before the reveal, and in-app messaging after it. The founder changed all three, so **this doc wins** wherever they differ.*

## 1. Vocabulary (D-30: quest/ion everywhere)

| Term (UI = code) | Meaning |
|---|---|
| **Question set** (`questions`) | A user's 7 ordered questions, all written at onboarding. **Q1, the "intro question", is the only public text.** |
| **Deck** (`deck_cards`) | The daily set of nearby strangers' intro questions |
| **Quest** (`quests`) | One two-person journey through 14 questions |
| **Ion** (`ions`) | One question inside a quest, together with its free-form thread |
| **Message** (`messages`) | A post inside an ion: the answer, or a reply |
| **Host / Guest** | Host owns the intro question that was answered. Guest is the person who answered it |
| **Alias** | A per-quest pseudonym ("Amber Heron"), shown until the reveal |
| **Slot** | Capacity for one open quest (max 5) |
| **Connection** | The record that two people matched. After that, the relationship moves off-platform |

## 2. Core principles from the founder

1. **Commit before you meet (D-21).** You write all 7 questions *before* any conversation. When a quest starts, both sets are **locked for that quest**, so nobody can tailor questions to steer a particular person.
2. **Strictly 7 + 7 (D-23).** The arc never shortens. Drop-off is handled through pacing and UX.
3. **Ice-breakers, not interrogations (D-09).** Each question opens a free-form thread. Conversation can wander; the interface gently pulls it back toward the next unanswered question.
4. **No lock-in (D-28).** After the reveal, the app hands people off to each other and to a first-meetup suggestion. Success is people meeting, and coming back later to start a new quest.

## 3. How a quest unfolds

```
Deck: Guest reads Host's intro question (H1) → answers it
        ↓  quest created; both 7-question sets locked & snapshotted
ion 1  H1 ─ Guest's answer ─ free replies…
        Guest's answer also asks G1 ─────────────┐
ion 2  G1 ─ Host's answer ─ free replies…        │ alternating order:
        Host's answer also asks H2               │ H1, G1, H2, G2 … H7, G7
ion 3  H2 ─ Guest's answer ─ free replies…       │
 …                                               │
ion 14 G7 ─ Host's answer  ──────────────────────┘
        ↓
Choosing → overlap → Reveal → hand-off (contact + meetup suggestion)
```

- **Alternation (D-09):** questions alternate between the two locked sets. **Answering a question automatically sends the next question in your own set.** Each person answers 7 questions and asks 7.
- **Free-form ions:** once an ion has an answer, both people can reply in it at any time. You can keep chatting in ion 3 while ion 5 waits. Messages are short text only; no images or links before the reveal.
- **Progress** is the number of answered ions, shown as **n / 14**. The quest moves to *Choosing* when all 14 are answered.
- **Experiment backlog:** simultaneous answering, where both people answer the same round before either sees the other's answer (D-09 note).

### Nudging instead of deadlines (D-11)

There are no turn deadlines and no auto-close. Instead:

| Signal | Nudge |
|---|---|
| A question is waiting for *you* | The quest is pinned under **"Your move"** in the inbox. The ion shows "Their question is waiting for you" with an Answer button above the chatter. |
| Lots of replies but no new answer (e.g. 10+ messages since the last answer) | An inline prompt: "Loving the conversation? Ion 6 is waiting whenever you're ready." |
| Your move has been waiting 2 days | A gentle push or email: "Amber Heron's question is waiting." |
| Your move has been waiting 5 days | A reminder with two one-tap buttons: **Answer now** / **End kindly** |
| Quiet for 7+ days (either side) | The quest is marked "Quiet" in the inbox with a slot-freeing **End kindly** suggestion. After that, a weekly badge only, with no more pushes. |

The exact cadence is tunable (O-4). "End kindly" is always free; only silence counts against you (§5).

## 4. Quest states

```
OPEN ── all 14 ions answered ──► CHOOSING ── overlap ≠ ∅ ──► MATCHED → connection + hand-off
  │                                  │  └── overlap = ∅ ──► CLOSED_NO_MATCH (readable 30 days)
  │                                  └── choice not made in 7 days → counts as "none" (later, D-52)
  ├─ Host taps "Pass" on the first answer ─► DECLINED
  ├─ End kindly / Disconnect / Block / Report ─► ENDED  (removed for both, D-27)
  └─ Moderation removal ─► REMOVED
```

- **Pass:** when a Guest answers your intro question, you can pass. They see a kind template: "They've decided not to continue. Thanks for answering."
- **The other person is never told whether the quest was ended, blocked or reported.** They see only "This quest has ended."

## 5. Capacity & fairness (D-10)

- **5 open quests max**, whoever started them.
- When you're full, **your intro question leaves every deck immediately**. This is the fix for popular questions drawing dozens of answers.
- **Pending-answer cap:** at most 2 new Guest answers waiting for your first reply. Beyond that, your intro question is also paused.
- **Responsiveness score:** a decayed measure of how often you leave a question waiting more than 7 days. Explicit endings are free. A low score means your intro question is shown less often.
- **Draft protection:** if the author fills up while you're writing, your draft is saved and you're told when they open up.
- **No popularity signals:** no answer counts, no "trending".

## 6. Discovery deck

1. **Hard filters:**
   - **Mutual radius (D-24), off for now (D-39):** the distance between the two zip-code centroids is within *both* users' travel radius.
   - Not yourself, not hidden or blocked in either direction, never paired before.
   - The author has been active in the last 30 days (D-47), has capacity, and their intro question hasn't been sent back for a change (D-45).
2. **Weighted random** within those filters: exposure fairness × responsiveness × newcomer boost × variety. Not ranked by similarity. Surprise is the point.
3. **About 12 cards a day.** When they run out: "That's everyone for today. New questions tomorrow." No padding, no fake users.
4. **Card actions:**

   | Action | What it does |
   |---|---|
   | **Answer** | Opens the composer. Your answer goes to the author along with your own Q1, and it uses a slot. |
   | **Save** | Later (D-48). Private, up to 10, expires after 14 days. |
   | **Hide** | Hides that author forever. |
   | **Skip** | The card may return later. |
   | **Report** | Hides the author and files a report. |
5. **Privacy:** cards never show distance, zip code, age or any hint of identity. Location is used only to filter.

## 7. Onboarding (all 7 questions up front, D-21)

```
Welcome → 18+ date of birth → phone verification (D-13) → zip code
→ write your 7 questions → reveal profile (first name, age, city, photo + optional bio and interests) → Deck
```

- **Writing the 7 questions:** one question per screen, with a progress indicator (1/7…7/7) and an autosaved draft.
  - **Starter library:** browse by category (playful, curiosity, values, memory, imagination, craft, shared interests) and depth. Tap a question to use it as-is or edit it.
  - **Specific questions are encouraged** (D-42). Naming an activity ("What was your favorite D&D campaign?") filters for people who share it. The guide says so, and the library has a *shared interests* category.
  - **The legacy Bad / Good / Better / Best ladder** is ported as the teaching aid.
  - **Advice:** built-in checks flag closed, very short or generic questions and suggest a fix. An AI coach that offers rewrites may come later (D-36).
  - **Hard rejects:** questions asking for identifying details (where you live or work, socials, phone) and links. Sexual content and harassment are caught by moderation review (M2.3), not when saving.
  - **Q1 is your storefront**, because it's the only public text. Weak questions get advice, never a block (D-35).
- **Editing later:** you can edit your set at any time from *You → My questions*. Edits need no approval (D-45). They apply only to people you haven't been shown yet: a quest uses the set you had when you first saw that person's card, so nobody can tailor their questions to someone (D-46). Open quests keep their locked snapshot. The UI says so.
- **Reveal profile is collected now** (D-25) but shown to nobody until a match.

## 8. The reveal

```
Fourteen questions. Done.   (recap ▾)

How would you like to keep in touch with Amber Heron?
They'll only see what you BOTH chose.
  [ ] Penpal    — keep writing, no meeting expected
  [ ] Activity partner — someone to do things with
  [ ] Platonic  — let's meet up as friends
  ( ) None — this was lovely as it was
                               [ Seal my answer ]
```

- **Romantic** is hidden until after the beta (D-02). When it's enabled, it is offered only when both people opted in.
- **Sealed choices:** each person sees only "Waiting for them". The result appears for both at the same moment.
  - **Overlap:** the envelope opens with "You both chose: Platonic", then the profiles appear.
  - **No overlap:** "No shared connection this time. Thanks for fourteen great questions." The transcript stays readable for 30 days (D-26). Neither person learns what the other chose.
- **Profiles revealed (D-25):**
  - **Always:** first name, age, town or city, and photo.
  - **Optional:** bio, interests, pronouns, and contact methods.
  - The reveal screen notes: "Age and photo are self-reported."

## 9. Hand-off & first meetup (D-28, D-29), where revenue happens

After a match, the app's job is to get these two people together and then step aside.

1. **Swap contact info.** Each person picks how they want to be reached (phone, email, social handle) from their profile and confirms it. The app shows both. There is no in-app chat after the reveal.
2. **"Where should we meet?"** (platonic and activity-partner matches) shows 3–5 suggestions near the **midpoint** of the two zip codes, filtered by shared interests (coffee, food, outdoors, games, arts…):
   - Each suggestion shows the venue name, type, distance for each person, and a coupon if one exists.
   - **Partner** venues are always labeled as Partner (FTC disclosure).
   - **Ranking (D-29):** apply a relevance gate first (interest and location fit). Then, if partners exist, boost partners within the relevant set. Never show an irrelevant partner.
   - One tap shares a suggestion with the other person by including it in the hand-off message. An "I'm in" tap from both records a planned meetup.
3. **Safety card:** meet in public, tell a friend, and report from the app if anything goes wrong.
4. **Follow-up (about 3 days later):**
   - "Did you meet up?" → yes/no.
   - Optional "How was it?" and coupon-redemption confirmation.
   - This measures the North Star and gives venues their reporting.
5. **Penpal-only matches** get the contact swap only, with no venue suggestions.
6. **After the hand-off:** the connection stays listed under *Connections* (name, photo, contact). It can be removed at any time, and a block revokes the other person's view of your profile. Then the app invites you back: "Ready for another quest?"

## 10. Ending, blocking, reporting (D-27)

The screens offer only **End** (or **Pass**) and **Report**, with no farewell note (D-48). A quest the other person ended can still be reported while the sealed copy lasts, so ending one is not a way to avoid a report. The table is the original design.

| Action | Effect |
|---|---|
| **End kindly** | Sends a template note ("I've enjoyed this but I'm stepping away. Take care."), then the quest is removed for both. |
| **Disconnect** | The quest is **removed for both** immediately. The pair can never be matched again. |
| **Block** | Disconnect, plus excluded from every surface permanently. |
| **Report** | Block, plus a report with an evidence snapshot. |

- **What the other person sees:** "This quest has ended." It never says which action was taken.
- **Server copy:** a sealed copy is kept for 90 days for safety and legal duties (longer if a report is open), then hard-deleted. It is never visible to users.

## 11. Screens

The app is mobile-first and installable as a PWA. Tabs: **Deck · Quests · Connections · You**.

| Screen | Key elements | Port from legacy |
|---|---|---|
| Landing | "Ask & Answer → Gradual Reveal → Connect"; waitlist or invite | `src/app/page.tsx` |
| Onboarding | §7 | Profile page, question ladder, `QuestionInput` |
| Deck | One card, answer composer with a character counter, Save/Hide/Skip/Report, end-of-deck state | Discovery card, motion, `aria-live` |
| Quests (inbox) | Sections: *Your move* / *Their move* / *Choosing* / *Quiet* / *Closed*. Each quest shows its alias, n/14 and an unread dot. | Quest list (n/14, custom label) |
| Quest | The 14 ions as a vertical list. The current unanswered ion is highlighted with an Answer button; answered ions expand into threads. Overflow menu: End kindly / Disconnect / Report. | Quest → ion pages |
| Ion thread | The question, then the answer pinned on top, then replies. A composer for replies. A nudge banner when a question is waiting. | Ion thread layout |
| Reveal | §8 ceremony | — |
| Connections | Revealed profiles, contact info, meetup suggestions, "Did you meet?" | — |
| You | My questions (edit, applies to new quests), reveal profile, zip, notifications, hidden and blocked lists, export/delete | — |
| Admin review | Queue of held items and reports, with context, actions and strikes | — |
| Venue partner portal (Phase 4) | Profile, coupons, suggestion and redemption stats | — |

## 12. Notifications

- **Channels:** web push and email. Notifications never contain message text.
- **Triggers:**
  - Someone answered your intro question.
  - New message in an ion (batched).
  - A question is waiting (on the nudge cadence in §3).
  - Choice ready.
  - Reveal result.
  - "Did you meet?" follow-up.
  - A daily "new people joined" message, sent only when there is new supply.
- **Limits:** quiet hours, a digest mode, and at most one re-engagement nudge per day.
