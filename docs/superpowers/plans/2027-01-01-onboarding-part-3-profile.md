# Onboarding Part 3 (Private Profile) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person fills in the private profile only a match will see, adds a photo, finishes onboarding and reaches the deck.

**Architecture:** Photos go through a small storage interface so tests and local development don't need Vercel. The server re-encodes every photo before storing it. Finishing is one repeatable action: the database first, then Clerk, then the browser refreshes its session.

**Tech Stack:** As parts 1 and 2, plus `@vercel/blob` and `sharp` as direct dependencies.

**Spec:** `docs/superpowers/specs/2027-01-01-onboarding-design.md` (Part 3, Deleting an account, Finishing, Rules that apply throughout)

## Global Constraints

- Everything in parts 1 and 2's Global Constraints still applies, except that this part does set `onboardedAt` and Clerk's `onboarded`.
- Name, town, bio, pronouns, interests and the photo key never appear in events, logs, URLs or error messages.
- The original upload is never stored. Only the re-encoded JPEG is, with no metadata.
- In this part, only its owner can see a photo.
- No migration in this part.
- The app builds and runs without a Blob store. Only photo upload fails, with a friendly message.

## Review Focus

1. A photo taken sideways on a phone: shown upright, with its location data gone. (Task 1)
2. A file that isn't an image but is named `.jpg`, or a tiny file that expands to enormous dimensions: a field error, not a crash. (Task 1)
3. Clerk fails after the database says onboarded: pressing the button again finishes, and the person is never stuck. (Task 3)
4. Deleting the account while a photo is uploading: no file is left behind. (Task 1)
5. Names and towns such as "José", "O'Brien", "St. John's" and "李": accepted as typed. (Task 2)

## Files

| File | Responsibility |
|---|---|
| `src/lib/profile.ts` | Field limits, schema and interest list, shared by browser and server |
| `src/server/photo-store.ts` | `PhotoStore` interface and its Vercel Blob version |
| `src/server/services/photos.ts` | Re-encode, save, replace, read, delete |
| `src/server/services/onboarding.ts` | `saveProfile`, `finishOnboarding`, progress includes the profile |
| `src/server/services/account.ts` | Erasing also deletes the photo |
| `src/app/onboarding/photo/route.ts` | Sends the owner their own photo |
| `src/app/onboarding/profile/*`, `done/*` | Screens |

---

### Task 1: Photos

**Files:** Create `src/server/photo-store.ts`, `src/server/services/photos.ts`, `src/app/onboarding/photo/route.ts`; Modify `src/server/services/account.ts`, the Clerk webhook, `src/server/actions/onboarding.ts`, `next.config.ts`, `.env.example`; Test `tests/unit/photos.test.ts`, `tests/unit/account.test.ts`

**Interfaces — Produces:**
- `interface PhotoStore { put(key: string, jpeg: Buffer): Promise<void>; get(key: string): Promise<ReadableStream | null>; delete(key: string): Promise<void> }` — deleting a missing key succeeds
- `photoStore(): PhotoStore` — Vercel Blob with `access: "private"`; keys are `photos/<random uuid>.jpg` and never contain a user id
- `preparePhoto(input: Uint8Array): Promise<Buffer>` — throws `ActionFailure("invalid_input", "We couldn't read that photo. Try a JPEG, PNG or WebP.")`
- `savePhoto(db, store, userId, input): Promise<void>`
- `eraseAccount(db, clerkUserId, store)`
- Action `submitPhoto({ photo: File })`

- [ ] **Step 1: Write the failing tests** (an in-memory `PhotoStore` and images generated with sharp)

| Test | Assertion |
|---|---|
| JPEG, PNG and WebP | output is JPEG, longest side ≤ 1200 |
| rotated image with GPS EXIF | upright size; output has no EXIF, XMP or IPTC |
| text file, SVG, empty file, over 50 megapixels | `invalid_input`, nothing stored |
| replacing a photo | new key saved, old file deleted |
| database update fails or account isn't active | new file deleted, old one kept |
| deleting the old file fails | the save still succeeds |
| erase | file deleted, key null; a second run succeeds; if deleting the file fails, erase throws after clearing the private details, keeps the key, and a retry finishes |

- [ ] **Step 2:** Run → FAIL. Implement. Upload first, then one conditional `UPDATE` on an active profile. Accept only JPEG, PNG, WebP and HEIC/AVIF if sharp can read them; decide by content, never by name or declared type.
- [ ] **Step 3:** Erase: clear private details in the transaction as now, then delete the file, then clear the key. A failure makes the webhook return an error so Clerk retries.
- [ ] **Step 4:** Route: owner only, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, 404 if there is none.
- [ ] **Step 5:** Allow 4 MB Server Action bodies. **Commit** `feat: private photo storage`

### Task 2: Profile fields

**Files:** Create `src/lib/profile.ts`; Modify `src/server/services/onboarding.ts`, `src/server/actions/onboarding.ts`; Test `tests/unit/profile.test.ts`, `tests/unit/onboarding.test.ts`

**Interfaces — Produces:**
- `INTERESTS = ["coffee","food","drinks","outdoors","games","arts","music","books","sports","making things"] as const`
- `profileSchema` — `firstName` 1–40, `city` 1–80, `bio` ≤ 300, `pronouns` ≤ 30, `interests` from the list without repeats. Text is trimmed with invisible characters removed (reuse the part 2 helper); empty optional text becomes null. Lengths count code points
- `saveProfile(db, userId, input): Promise<void>` — `conflict` unless the seven questions are saved and the account is active
- `OnboardingStep` gains `"profile"` between `"questions"` and `"done"`: first name, town and photo all present
- Action `submitProfile`

- [ ] **Step 1: Write the failing tests** for each limit, each Review Focus 5 name, a first name of only spaces or invisible characters, an interest not on the list, saving too early, clearing an optional field, and progress with each required field missing.
- [ ] **Step 2:** Run → FAIL. Implement. The event is `{ step: "profile" }`, once.
- [ ] **Step 3:** Run → PASS. **Commit** `feat: save the private profile`

### Task 3: Finishing

**Files:** Modify `src/server/services/onboarding.ts`, `src/server/actions/onboarding.ts`; Test `tests/unit/finish.test.ts`

**Interfaces — Produces:** `finishOnboarding(db, clerk, viewer): Promise<void>`, where `clerk` is `{ hasVerifiedPhone(id): Promise<boolean>; markOnboarded(id): Promise<void> }`; action `completeOnboarding({})`

- [ ] **Step 1: Write the failing tests**

| Test | Assertion |
|---|---|
| everything complete | `onboardedAt` and `phoneVerifiedAt` set, one `onboarding_completed` event, `markOnboarded` called |
| any step incomplete | `conflict`, nothing set, Clerk not called to mark |
| phone not verified | `conflict`: "Verify your phone number in your account settings, then try again." |
| `markOnboarded` fails, then a retry | the retry succeeds; `onboardedAt` unchanged, still one event |
| ineligible, deleted or suspended | refused |

- [ ] **Step 2:** Run → FAIL. Implement: re-read the profile inside the transaction; call Clerk outside it.
- [ ] **Step 3:** Run → PASS. **Commit** `feat: finish onboarding`

### Task 4: Screens

**Files:** Create `src/app/onboarding/profile/*`; Modify `done/*`, the guard's step list, `README.md`, `docs/04-roadmap.md`

- [ ] **Step 1: Profile page.** Heading "Your private profile", then a card with a lock icon: "Nobody sees this until you both choose to connect." Age is shown, not typed: "34 (from your birth date)". Fields: first name, town or city, photo, bio (optional, counter), interests (optional toggles), pronouns (optional).
- [ ] **Step 2: Photo.** Choose, preview, replace. The browser shrinks it to 1600 px JPEG before sending; if it can't read the file, show the "couldn't read" message. It saves as soon as it's chosen, independently of the text fields, whose typing must survive.
- [ ] **Step 3: Drafts.** Unsaved bio text survives a reload in `localStorage`, like questions. Nothing else from the profile is kept there.
- [ ] **Step 4: Finish.** "Save and finish" saves, then the done page says "You're ready" with one button, "Go to your deck". The button runs `completeOnboarding`, refreshes the Clerk session token, then does a full page load of `/deck`. Any failure shows a message and the button works again.
- [ ] **Step 5: Accessibility** as before: labels, `role="alert"`, focus to the first error, toggles that announce their state.
- [ ] **Step 6:** Lint, typecheck, tests, build without a Blob store. **Commit** `feat: private profile screen`
