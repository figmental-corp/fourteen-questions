# Fourteen Questions: Restart Documentation

*Created 2026-12-09 at the restart after about two years of dormancy (last code commit 2024-12-26).*

This folder is the source of truth for the restart. It replaces the March 2026 "product-team" pipeline output, which was produced without the actual concept, drifted from it, and was deleted on 2026-12-11. See [research/02-product-critique.md §2](research/02-product-critique.md).

> **2026-12-11:** The founder answered the open questions. Decisions are in [05](05-open-questions.md) and [06](06-decision-log.md), and docs 01–04 are updated to match. Highlights:
>
> - Free for users; revenue from first-meetup venue suggestions.
> - Platonic first, romance after the beta.
> - US only, zip code plus mutual-radius matching, launching in the founder's metro.
> - All 7 questions written at onboarding and locked for each quest.
> - Open threads with nudges; no lock-in after a match.
> - Clerk; phone verification only.
> - Quest/ion naming kept.
> - The March 2026 pipeline plan was deleted.

## TL;DR

| Question | Answer |
|---|---|
| **Is the concept viable?** | **Yes, as a focused platonic/penpal product. It is unproven as a venture-scale business.** The core mechanic is genuinely differentiated: the question you ask becomes your profile, the arc is finite, and only the overlap is revealed. It sits in real white space next to Slowly (anonymous penpals) and Hinge (prompts). The risks are a long funnel, weak willingness to pay for friendship, and the heavy safety load of anonymous stranger messaging. |
| **Is the original design sound?** | **The core is sound but underspecified.** Turn order, timeouts, concurrency, flooding of popular questions, what unlocks at the reveal, trust and safety, and geography were all undefined. Including romance at launch is the biggest design risk. |
| **Is the existing implementation usable?** | **No. Rewrite it.** It is a UI mock-up over a draft schema. About 5–10% of the concept works end to end. HEAD does not build, it has 39 npm vulnerabilities (3 critical), and the dependencies are two years stale. Port the good UX pieces. |
| **What next?** | Housekeeping (Phase 0), then a **concierge pilot with about 40 people and almost no code** to test the loop (Phase 1), *in parallel with* a fresh build on Next.js 16 + Neon + Drizzle (Phase 2), then a cohort beta inside one community (Phase 3). See the [roadmap](04-roadmap.md). |

## Documents

| # | Document | What it covers |
|---|---|---|
| 00 | [Viability assessment](00-viability-assessment.md) | Verdict on concept, design and implementation; key risks; recommendation |
| 01 | [Product brief](01-product-brief.md) | Vision, positioning, theories as falsifiable hypotheses, users, MVP scope, non-goals, success metrics |
| 02 | [Experience design](02-experience-design.md) | Interaction model, exchange state machine, discovery, screens, reveal, safety UX |
| 03 | [Technical design](03-technical-design.md) | Architecture, stack decisions, data model, moderation pipeline, jobs, security, analytics, testing |
| 04 | [Roadmap](04-roadmap.md) | Phased plan with exit criteria and kill thresholds |
| 05 | [Open questions](05-open-questions.md) | Prioritized decisions only the founder can make, with a recommended default for each |
| 06 | [Decision log](06-decision-log.md) | ADR-style record of proposed and accepted decisions |

### Research appendices (full agent reports, unedited)

| Report | Focus |
|---|---|
| [research/01-code-audit.md](research/01-code-audit.md) | Code audit: stack age, data model, feature completeness, security, build results |
| [research/02-product-critique.md](research/02-product-critique.md) | Concept vs pipeline docs, viability critique, design variants, hypotheses |
| [research/03-market-safety.md](research/03-market-safety.md) | 2026 competitive landscape, market signals, trust & safety and legal requirements, monetization benchmarks (cited) |
| [research/04-design-proposal.md](research/04-design-proposal.md) | From-scratch interaction design, screens, safety, architecture, full data model, analytics |

The synthesized docs (00–06) resolve the places where the reports disagree. When a synthesized doc and a research report conflict, the synthesized doc wins.

## How these were produced

Four specialist agents worked in parallel: code audit, product critique, market & safety research, and experience/system design. Their reports were synthesized by hand. The market report cites web sources from 2025–2026. Anything marked *company-reported* or *third-party estimate* is unverified. None of this is legal advice.
