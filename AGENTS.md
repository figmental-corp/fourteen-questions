<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project rules (Fourteen Questions)

- **Read `docs/` before changing behavior.** `docs/02-experience-design.md` and `docs/03-technical-design.md` are the spec, and `docs/06-decision-log.md` records decisions. If a change contradicts a decision, add a new decision entry; don't silently diverge.
- **Naming (D-30):** a *quest* is the two-person 14-question journey, an *ion* is one question and its thread, and *messages* are answers and replies.
- **Every Server Action** goes through `action()` in `src/server/actions/action.ts`. Row-level authorization (is the viewer in this quest?) lives in the service. `proxy.ts` only redirects.
- **Private data never leaves Postgres:** connection choices, birth date, zip and coordinates, and message content. Use `recordEvent()` for analytics; the third-party mirror strips private props.
- **Schema changes:** edit `src/server/db/schema/*`, run `npm run db:generate`, and commit the migration.
- **Clerk Core 3:** use `<Show when="signed-in">`, not `SignedIn`/`SignedOut`. `auth()` returns `isAuthenticated`.
- Before finishing, run `npm run lint && npm run typecheck && npm test`.
