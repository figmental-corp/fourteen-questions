# Fourteen Questions

> Get to know someone before you know who they are.

Trade fourteen questions with someone new. There are no photos, no names and no swiping. Each person writes 7 questions up front. Each question opens a conversation thread. After all 14 are answered, each person chooses privately (penpals, activity partners or friends), only the overlap is revealed, and matched pairs get a suggested place for their first meetup.

**Start here:** [`docs/`](docs/README.md) covers the viability assessment, product brief, experience and technical design, roadmap, and decision log. The README's original "guiding theories" now live in [docs/01-product-brief.md](docs/01-product-brief.md).

## Status

Restarting in Dec 2026 with a rewrite. The 2024 prototype is preserved at the `legacy-2024` tag and branch. Current milestone: **M2.2, onboarding and questions**. It is built, and waits for a photo store and a check on a preview (see [roadmap](docs/04-roadmap.md)).

## Stack

Next.js 16 (App Router, Server Actions, `proxy.ts`) · React 19 · Tailwind 4 · Clerk · Neon Postgres + Drizzle · Biome · Vitest · Playwright · Vercel

## Local setup

Requirements: Node 24+.

```bash
npm install
cp .env.example .env.local   # or: vercel env pull .env.local
npm run db:migrate:deploy    # applies migrations AND loads the zip data and starter questions
npm run dev
```

Onboarding needs the zip data and the starter questions, and `npm run db:migrate` alone doesn't load them. Use `npm run db:migrate:deploy` instead. It requires both `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to point at a database named `fourteen_questions` (it refuses any other name), applies `drizzle/` migrations, then loads `data/zcta.csv` (skipped when the row count already matches) and `data/question-library.csv` (on Vercel previews, only when the library is empty). It connects with Neon's serverless driver over WebSockets, so it is only tested against Neon; a plain local Postgres may not work with it.

### Clerk configuration (one time)

1. Create a Clerk application and copy its keys into `.env.local`.
2. **Sessions → Customize session token** and add:
   ```json
   { "metadata": "{{user.public_metadata}}" }
   ```
   `src/proxy.ts` reads `metadata.onboarded` from the token to run the onboarding redirect without a database call.
3. **Webhooks:** add an endpoint at `https://<host>/api/webhooks/clerk` subscribed to `user.created` and `user.deleted`. Put its signing secret in `CLERK_WEBHOOK_SIGNING_SECRET`. For local development, use a tunnel (for example `ngrok http 3000`).
4. Enable **phone number** as a sign-up identifier and require verification (D-13).
5. To make someone a reviewer, open them under **Users** and set their public metadata to include `"role": "admin"`, keeping what is already there. They can then open `/admin/review`.

### Photo storage (one time)

Create a **private** Blob store in Vercel (**Storage → Create → Blob**) and connect it to the project. Connecting it sets the variables the app needs on Vercel.

Locally the store is optional. Without it the app builds and runs, but photo uploads show an error, and a photo is required to finish onboarding. To upload from your machine, set `BLOB_READ_WRITE_TOKEN` (see `.env.example`).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (`SKIP_ENV_VALIDATION=1` builds without secrets) |
| `npm run lint` / `npm run format` | Biome |
| `npm run typecheck` | Route type generation + `tsc` |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Playwright smoke tests (starts the dev server unless `PLAYWRIGHT_BASE_URL` is set) |
| `npm run db:generate` | Generate a migration from schema changes (commit it; CI checks they stay in sync) |
| `npm run db:migrate` / `npm run db:studio` | Apply migrations, or browse the DB |
| `npm run db:migrate:deploy` | Run by Vercel on each deploy; also loads `data/zcta.csv` and `data/question-library.csv`; refuses any database except `fourteen_questions` |

## Code map

```
src/proxy.ts                 auth redirects only (never authorization)
src/env.ts                   validated environment
src/app/                     routes: (app)/deck, onboarding, sign-in/up, api/webhooks/clerk
src/server/auth.ts           getViewer(): the data-access entry point
src/server/actions/action.ts action(schema, handler): wrapper every Server Action uses
src/server/services/         domain logic (analytics now; quest, deck, moderation … next)
src/server/db/schema/        Drizzle tables: quests → ions → messages, discovery, reveal, safety
src/lib/geo.ts               distance, mutual radius, midpoint
drizzle/                     generated SQL migrations
```
