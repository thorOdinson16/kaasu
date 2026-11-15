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
- **Search, profiles, notifications, saved posts and pricing.**

> **Prototype:** posts, news, users and activity are synthetic demo data. Market prices, charts, company fundamentals and headlines come from Yahoo Finance (unofficial, for prototyping only), falling back to labelled demo prices if the feed is unavailable. State is stored on-device, and nothing is published to a real network. Nothing here is investment advice.

## Tech stack

TanStack Start, React, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), Recharts, Vitest.

## Getting started

```sh
npm i
npm run dev
```

Other scripts: `npm run build`, `npm test`, `npm run test:e2e` (browser flow check; start the dev server first), `npm run lint`, `npm run format`.

## Project layout

```
src/
  components/kaasu/   UI components (feed, cards, navbar, charts, widgets)
  data/               synthetic demo data
  lib/                store, feed ranking, search, types, formatting
  routes/             file-based routes
```

## Docs

- [`architecture.md`](./architecture.md): product principles, design system, pages and build spec.
- [`roadmap.md`](./roadmap.md): current progress.
