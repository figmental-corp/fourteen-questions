# M2.2 Onboarding & questions: design

*Status: approved by the founder on 2027-01-01. Builds on [02 §7](../../02-experience-design.md), [03 §4](../../03-technical-design.md) and the [decision log](../../06-decision-log.md). "Founder" marks a decision the founder made; "call" marks one made while writing this.*

## Intent

Onboarding gets a new person to commit to seven questions worth answering **before** they meet anyone (D-21). The rest is short setup that makes matching and the later reveal possible.

**Goals**
- A new user can finish in one sitting or several, on a phone, without losing work.
- Questions are stored as versioned rows with a moderation status.
- Runs on free plans, with no per-use AI cost.

**Non-goals:** the deck, moderation review (M2.3), editing questions after onboarding, notifications, romantic option (D-02), filtering by connection type (D-37) or distance (D-39).

**Anti-goals:** a form that feels like paperwork; losing someone's writing; implying their profile is public.

## Decisions

| Decision | By |
|---|---|
| Weak questions get **advice only**, for all seven including Q1. This replaces "Q1 must pass a quality bar" in 02 §7 | Founder, 2027-01-01 |
| Advice comes from **simple built-in checks**, the Bad/Good/Better/Best guide and library examples. AI coach deferred to keep costs down | Founder, 2027-01-01 |
| Library questions can be used as-is or edited | Founder (02 §7) |
| All seven are required; name, age, town and photo are required | Founder (D-21, D-25) |
| Under-18 accounts are blocked and kept, so the block holds | Founder, 2027-01-01 |
| No connection-type step. Everyone is shown, and penpal, activity partner or friends is chosen only at the end (D-37) | Founder, 2027-01-01 |
| No distance limit for now. Ask for the zip code but not a travel distance (D-39) | Founder, 2027-01-01 |
| Interests are an optional part of the private profile, not a step (D-38) | Founder, 2027-01-01 |
| One step per page, saved on the server at each step | Call |
| Ships as three parts, each its own pull request | Call |

## Approaches considered

1. **One step per page, saved as you go (chosen).** Resumable, and ships in parts. More pages and a "where were you" rule.
2. **One long form.** Least code; the 2024 layout. An interruption loses everything, and it can't ship in parts.
3. **Collect it inside Clerk sign-up.** Rejected: private data (birth date, zip) must live only in Postgres, and it can't host the question-writing step.

## Flow

```
/onboarding            → redirects to the first incomplete step
/onboarding/age        → date of birth
/onboarding/location   → zip code
/onboarding/questions/1 … /7
/onboarding/profile    → first name, town, photo; optional bio, interests, pronouns
/onboarding/done       → "You're ready"; its button finishes onboarding
→ /deck
```

The next step is worked out from saved data, not a stored step number: a birth date, a zip, seven current questions, then the required profile fields. Back is always allowed; jumping ahead of the first incomplete step redirects back to it. Progress shows as "Setup", "Question 3 of 7", "Your profile".

Until part 3 ships, finishing part 1 or 2 shows a friendly "That's everything for now" page. `onboardedAt` is set only when all parts are complete.

### Sketch: a question step

```
  Question 3 of 7                          ●●●○○○○

  What would you ask someone to
  really get to know them?
  ┌────────────────────────────────────┐
  │ Do you like to read?               │
  └────────────────────────────────────┘
                                  20/200
  💡 This can be answered with yes or no.
     Try starting with "What" or "How".
  ▸ What makes a question great?
  ▸ Browse ideas

  [ Back ]                 [ Save & next ]
```

## Part 1: Setup

- **Age.** 18+ (D-15), calculated from the date of birth on the server using the calendar date in US Pacific time, so nobody is admitted early. Before saving, everyone confirms their age ("You're 34, is that right?") to catch typos. After that only the founder can change it, by hand.
- **Under 18.** After they confirm, the birth date is not stored. The account is marked ineligible and every later visit shows a kind closed page, so retrying with another date doesn't work. Clerk keeps the phone and email so the block holds. The page gives a contact address for genuine mistakes; the founder resets those by hand. *The founder needs to supply that address before part 1 ships.*
- **Location.** One field: a five-digit US zip, looked up in `zcta`; copies its coordinates to the profile. No travel-distance question (D-39). Census areas omit some PO-box and business zips, so an unknown zip says: "We don't recognize that zip. Try the one where you live, or a neighbor's." Copy says the zip is never shown to anyone and is used to suggest places to meet.
- **Zip data.** From the Census ZCTA gazetteer, public domain: zip, latitude, longitude. Loaded once as part of the deploy, safe to re-run. It has no town names, so people type their own town in part 3.
- **Copy.** The landing page, site description and deck placeholder stop promising people "near you", and "penpals or friends" gains activity partners. Meeting-place suggestions are described as for people who live close enough.
- The existing `open_to` and `radius_miles` columns keep their defaults and stay unused until those filters are built.

## Part 2: The seven questions

- One question per screen, 10–200 characters (2024 limits). Saved on "Save & next". Unsaved typing is kept on the device and cleared after saving.
- **Guide.** The founder's Bad / Good / Better / Best ladder, word for word apart from fixing the spelling and spacing, open on question 1 and collapsed after that.
- **Library.** About 100 questions drafted for founder review before merging. Six categories (playful, curiosity, values, memory, imagination, craft), three depths. Choosing one fills the box, where it can be edited. Recorded as `library` if unchanged, otherwise `custom`, keeping the `library_id` in both cases.
- **Framing.** Q1 says it is the only question strangers see first. Q7 is introduced as the final question.
- **Advice (never blocks).** Runs as the person pauses typing: looks like yes/no; very short; no question form; well-worn topics such as favorite color. Each offers one suggestion and, where one fits, a library example.
- **Blocked on save.** Links, email addresses, phone numbers, social handles; questions asking for an address, workplace, full name, phone or socials; an exact repeat of another of your seven. The same rules run on the server. These are simple patterns and will miss things; sexual or harassing text is mostly caught by M2.3 review.
- **Storage.** Saved as `pending`. Changing a saved question adds a new version and supersedes the old one. Nothing reaches a deck until M2.3 can approve it.

## Part 3: Private profile

- First name, town, and photo required; bio, interests and pronouns optional. Age comes from the birth date and is shown, not typed. Contact methods are left for the hand-off (M2.6).
- **Interests (O-8).** Pick any: coffee, food, drinks, outdoors, games, arts, music, books, sports, making things. Shown with the bio after a match, and used to suggest a place to meet.
- The 2024 "Private information" card is ported: nobody sees this until you both choose to connect.
- **Photo.** JPEG, PNG, WebP or HEIC where the browser can read it. Resized in the browser to stay under Vercel's 4.5 MB limit, then re-encoded on the server, which removes location data hidden in the file. Stored in private Vercel Blob and served only through a route that checks the viewer. In M2.2, only its owner can see it. Replacing a photo deletes the old one.
- **Founder setup needed:** create a private Blob store in Vercel before this part deploys.

## Deleting an account

From part 1 on, when Clerk reports a deleted user, the app at once clears birth date, zip, coordinates, name, town, bio, pronouns, contact methods and interests, and deletes their questions. Part 3 adds deleting the photo file. Retries are safe. Keeping quest copies for safety (D-27) is separate and comes with quests.

## Finishing

1. The server re-checks every step and that Clerk reports a verified phone (already required at sign-up, so there is no phone step here), sets `phoneVerifiedAt` and `onboardedAt`, and records an event.
2. It sets `onboarded: true` in Clerk. If that fails, retrying is safe.
3. The browser refreshes its Clerk session before opening `/deck`. Without this, the old session still says "not onboarded" and bounces the person back.

## Rules that apply throughout

- Every save uses `action()` with `allowNotOnboarded`. People can only change their own rows.
- If the Clerk webhook hasn't arrived yet, onboarding creates the profile row itself, in a way that can't make duplicates.
- Event data may say which step finished. It never includes birth date, zip, coordinates or question text.
- Mobile first, usable by keyboard and screen reader, errors announced next to the field.

## Testing

- **Unit:** age boundaries (birthday today, tomorrow, Feb 29), next-step logic, advice and blocking rules with real examples.
- **Against a throwaway Postgres:** saving, versioning, duplicate-safe profile creation, zip loading.
- **On the preview:** full run with a Clerk test account; stop and resume midway; an under-18 attempt; account deletion clears private details.

## Left to the builder

Component structure, exact advice wording, animation, and how the zip data is packaged.
