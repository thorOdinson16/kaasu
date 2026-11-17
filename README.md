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

> **Prototype:** posts, news, users and activity are synthetic demo data. Market prices, charts, company fundamentals and headlines come from Yahoo Finance (unofficial, for prototyping only), falling back to labelled demo prices if the feed is unavailable. Activity is stored in a local PostgreSQL database; nothing is published to a real network. Nothing here is investment advice.

## Tech stack

TanStack Start, React, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), Recharts, PostgreSQL (`pg`), Vitest.

## Getting started

Requires Node 20+ and a local PostgreSQL server. Set `SITE_URL` in production so the sitemap and robots.txt use your public address. Set `MARKET_DATA_PROVIDER` in `.env.local` to `yahoo` (default) or `none`.

```sh
npm i
cp .env.example .env.local   # then set DATABASE_URL to your local Postgres
createdb kaasu               # or create the database with psql
npm run db:reset             # applies db/migrations and loads the demo content
npm run dev
```

No Postgres installed? `docker compose up -d` starts one on port 5433 (see `docker-compose.yml`).

Database scripts: `npm run db:migrate` (apply new migrations), `npm run db:seed` (reload demo content), `npm run db:reset` (drop, migrate and seed; local only), `npm run db:reset:empty` (the same without the fictional demo content, for a clean community), `npm run db:promote -- <username>` (make a user a moderator; add `--revoke` to undo).

Other scripts: `npm run build`, `npm test`, `npm run test:a11y` (axe-core accessibility audit of 22 pages), `npm run test:e2e` (two browser suites: the demo flow and a multi-user social flow; start the dev server first, and set `E2E_LIVE=0` to skip checks that need Yahoo Finance), `npm run lint`, `npm run format`.

## Hosting (Supabase + Tailscale Funnel)

Real accounts and data live in Supabase; the server runs on your machine and is published at a public `https://<machine>.<tailnet>.ts.net` address through Tailscale Funnel. Local Postgres stays the default for development, tests and CI.

1. Once: `npm run db:supabase`, and enable Funnel for the tailnet (admin console: HTTPS certificates, then the `funnel` node attribute).
2. In `.env.local` set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_URL` and `SITE_URL` (the funnel address). Optionally `MARKET_DATA_PROVIDER=none`.
3. In the Supabase dashboard (Authentication, URL configuration) set the Site URL to `SITE_URL` and add `<SITE_URL>/api/auth/callback` to the redirect URLs.
4. `npm run host` builds, starts the server (`npm run start:prod`) and runs `tailscale funnel`. `npm run host:stop` takes the site down. The site is only up while this machine is on and online.

Moving to another host later: run `npm run build` and `npm run start:prod` there with the same variables.

## Project layout

```
src/
  components/kaasu/   UI components (feed, cards, navbar, charts, widgets)
  data/               synthetic demo data
  lib/                store, server functions, feed ranking, search, types, formatting
  server/             server-only code: actions, validators, moderation, social, content reads, notifications, rate limits
  routes/             file-based routes
db/migrations/        plain SQL schema
scripts/              migrate and seed scripts
e2e/                  browser end-to-end test
```

## Docs

- [`architecture.md`](./architecture.md): product principles, design system, pages and build spec.
- [`roadmap.md`](./roadmap.md): current progress.
