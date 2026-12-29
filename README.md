# Kaasu: The Heart of Markets

> Every market. Every perspective. One community.

Kaasu is a Reddit-style social network for financial markets. People discuss stocks, indices, commodities, currencies, crypto and the economy in one place. It starts with Indian markets.

**The conversation is the product. Financial information is the context. The community is the value.**

## Features

- **Discussion feed:** posts with voting, threaded comments, bookmarks, sorting and company tags.
- **Communities:** topic spaces with flairs, rules and join/leave.
- **Company pages:** discussion-first, with chart, fundamentals and news alongside.
- **News linked to conversation:** every story opens into related discussions.
- **Both Sides of the Market:** bullish and bearish perspectives side by side.
- **Accounts and safety:** profiles with avatars and disclosures, edit and delete your own content, block and mute, reporting, and a moderator queue with remove, lock, suspend and an audit log.
- **Live feel:** database-backed notifications (replies, comments, upvotes, follows, followed companies), automatic refresh, paging, and full-text search.
- **Search, saved posts and pricing.**

> **Prototype:** posts, news, users and activity are synthetic demo data. Market prices, charts, company fundamentals and headlines come from Yahoo Finance (unofficial, for prototyping only), falling back to labelled demo prices if the feed is unavailable. Run locally, activity stays in your own PostgreSQL database and nothing is published. Nothing here is investment advice.

## Tech stack

TanStack Start, React, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), Recharts, PostgreSQL (`pg`), Vitest.

## Run it locally

Requires Node 20+ and a local PostgreSQL server. You don't need a Supabase or Cloudflare account: sign-in is a demo name picker and all data stays in your local database. Set `MARKET_DATA_PROVIDER` in `.env.local` to `yahoo` (default) or `none`.

```sh
npm i
cp .env.example .env.local   # then set DATABASE_URL to your local Postgres
createdb kaasu               # or create the database with psql
npm run db:reset             # applies db/migrations and loads the demo content
npm run dev
```

No Postgres installed? `docker compose up -d` starts one on port 5433 (see `docker-compose.yml`).

Database scripts: `npm run db:migrate` (apply new migrations), `npm run db:seed` (reload demo content), `npm run db:reset` (drop, migrate and seed; local only), `npm run db:reset:empty` (the same without the fictional demo content, for a clean community), `npm run db:promote -- <username>` (make a user a moderator; add `--revoke` to undo), `npm run db:verify -- <username> "<note>"` (mark a verified contributor; `--revoke` to undo).

Other scripts: `npm run build`, `npm test`, `npm run test:a11y` (axe-core accessibility audit of the main pages), `npm run test:e2e` (two browser suites: the demo flow and a multi-user social flow; start the dev server first, and set `E2E_LIVE=0` to skip checks that need Yahoo Finance), `npm run lint`, `npm run format`.

## Want to host it?

Only needed to put Kaasu online. Follow [`docs/deploy.md`](./docs/deploy.md), which covers setup from scratch, updating, taking the site down and troubleshooting.

Hosted, real accounts and data live in Supabase, and the app runs on Cloudflare Workers (`npm run deploy:cloudflare`) or on your own machine through Tailscale Funnel (`npm run host`). Your local setup keeps working unchanged.

## Project layout

```
src/
  components/kaasu/   UI components (feed, cards, navbar, charts, widgets)
  data/               synthetic demo data
  lib/                store, server functions, feed ranking, search, types, formatting
  server/             server-only code: actions, validators, moderation, social, content reads, notifications, rate limits
  routes/             file-based routes
db/migrations/        plain SQL schema
db/supabase/          Supabase-only SQL (accounts, row-level security)
docs/                 deploy guide
scripts/              database, moderation and hosting scripts
test/                 test database setup
e2e/                  browser end-to-end and accessibility tests
```

## Docs

- [`docs/deploy.md`](./docs/deploy.md): setting up Supabase and hosting.
- [`db/supabase/README.md`](./db/supabase/README.md): the Supabase schema and how it differs from local mode.
- [`architecture.md`](./architecture.md): product principles, design system, pages and build spec.
