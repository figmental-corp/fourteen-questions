# 05 · Founder Decisions & Remaining Open Questions

*Answered by the founder 2026-12-10/11. Each answer is recorded in [06-decision-log.md](06-decision-log.md) and reflected in docs 00–04. "Implications" notes what changed in the design as a result.*

## Answered

### Strategy

**Q1. Experiment or business?**
**Answer:** The service is **free to users**. Revenue comes from **recommending places for newly connected people to meet for the first time**. That can include a coupon for dinner or an activity, and businesses can pay to be suggested.
**Implications:**
- The revenue event is the *first in-person meetup*, so the meet-up hand-off is a core feature, not an add-on.
- Venues are a second customer type (B2B2C) and need a partner-facing flow eventually.

**Q2. Primary outcome?**
**Answer:**
- **Platonic is the main use case.** Romantic is an option but not the focus, and it arrives **after the beta**.
- **Penpal is fine at launch.**
- The goal is to **move connections off the platform** once they connect. There is no lock-in: people should come back for the connection-building experience, not because they're trapped.

**Implications:**
- Post-match messaging is out of scope. The reveal hands off contact info and a meet-up suggestion.
- The North Star is meetups and returning to start new quests, not retained in-app chat.
- Romance stays in the schema behind a flag.

**Q3. Geography?**
**Answer:** US only to start. Users enter a **zip code** and a **travel radius**. Two people see each other's intro question only when **each is within the other's radius**.
**Implications:**
- The deck uses a mutual-radius filter.
- Zip codes and distances are never shown before the reveal.
- In sparse areas a zip code can identify someone, so it is treated as private data.

**Q4. Launch base?**
**Answer:** The founder's own metro area.
**Implications:** The pilot, beta and first venue partners are all local. Recruitment and venue sales happen in person.

**Q5. Capacity?**
**Answer:** Solo, part-time (about 10–20 hours a week).
**Implications:** Cohorts of about 40, growing to about 200. The founder reviews the moderation queue daily.

### Core mechanics

**Q6. Are 7 + 7 sacred?**
**Answer:** **Strictly 7 + 7.**
**Implications:**
- Drop-off is addressed with pacing, nudges and UX only.
- "Shorten the arc" and "partial reveal" are removed as pivot options.

**Q7. Turn order?**
**Answer:** Start with **alternating**. Open to simultaneous answering later if it works better.
**Implications:** Simultaneous answering stays on the list of possible future experiments.

**Q8. Conversation before the reveal?**
**Answer:** **Not answer-only.** The founder leans toward **open, free-form threads**, where each question is the ice-breaker. The interface **nudges people to answer outstanding questions**. The goal: by question 14 both people feel comfortable meeting in person. Expect to experiment with this.
**Implications:**
- There are no hard turn deadlines.
- Each question opens a thread for back-and-forth replies.
- The "your move" nudges are tunable and act on *unanswered questions*.

**Q9. Writing the 7 questions?**
**Answer:**
- **All 7 are required at onboarding.** A library of starter questions helps.
- People must commit to what they want to know *before* meeting anyone, so they can't tailor questions to steer a particular person.
- Questions can be edited between conversations. They are **locked for a given conversation once it starts**.

**Implications:** The full set is snapshotted when a quest is created. There is no rewording mid-conversation.

**Q10. What unlocks at the reveal?**
**Answer:**
- **Required:** first name, age, town/city, photo.
- **Optional:** bio and other details.

**Q11. No overlap?**
**Answer:** A kind close: "No shared connection this time. Thanks for 14 great questions." Neither person learns what the other chose. The transcript stays readable for 30 days, then is removed.

### Before beta

**Q12. Silent conversations?**
**Answer:** **Nudges only.** Conversations never auto-close.
**Implications:**
- A quiet quest keeps holding a slot.
- The interface flags quiet threads and offers a one-tap **End kindly** to free the slot. This directly tests the theory that easy exits replace ghosting.

**Q12b. Concurrency?**
**Answer:** **Cap at 5** open quests. When a user is full, their intro question leaves every deck.

**Q14. After a disconnect, block or report?**
**Answer:** The conversation is **removed for both** people immediately.
**Implications:** It disappears from both users' view. The server keeps a sealed safety copy for 90 days, longer if a report is open, to meet legal reporting and preservation duties. Users can't see that copy.

**Q15. Auth?**
**Answer:** **Clerk.**

**Q16. Verification?**
**Answer:** **Phone verification only.**
**Implications:**
- The age and photo shown at the reveal are self-reported. The reveal screen says so.
- Revisit stronger checks (selfie liveness, ID) before romance launches, or if bots or scams appear.

**Q17. Polarization?**
**Answer:** **Measure it.** Don't design matching around it.

**Q18. Minimum age?**
**Answer:** **18+.**

**Q19. Venue suggestions?**
**Answer:**
- Start with a **mix**: good nearby spots alongside any partners, with partners clearly labeled, because there won't be partners until the app shows value.
- Once partners exist, **favor partner venues when they match both people's interests and location**.

**Implications:** A ranking rule: relevance gate first, then a partner boost. "Partner" labels are always shown (FTC disclosure).

**Q21. Naming?**
**Answer:** **Keep quest/ion everywhere**, in code and in the UI. A *quest* is the two-person 14-question journey; an *ion* is one question's thread.

**Q22. The old product-team plan?**
**Answer:** **Delete it.** Deleted 2026-12-11. That folder was not under git. A temporary backup tarball was kept in the session scratchpad only.

## Still open (non-blocking)

| # | Question | Current default |
|---|---|---|
| O-1 | Which metro area exactly? | Founder's home metro (name to be recorded) |
| O-2 | Should vacation mode pause open quests or only the deck? | Only the deck. Quests have no deadlines anyway |
| O-3 | Should there be a public "prompt of the week" wall? | Decide after Season 1 |
| O-4 | Exact nudge cadence for unanswered questions | Day 2 gentle reminder, day 5 reminder with "End kindly", then weekly in-app badge only |
| O-5 | Default travel radius and allowed range | Default 10 miles, range 2–50 |
| O-6 | Venue data source for non-partner suggestions | Google Places or Foursquare API. Evaluate cost |
| O-7 | Coupon mechanics (code, QR, redemption tracking) and partner pricing (pay per suggestion, per redemption, or monthly) | Decide when the first partner conversations happen |
| O-8 | What the "interests" used for venue relevance are, and where they come from | Optional interest tags at onboarding (e.g. coffee, food, outdoors, games, arts) |
