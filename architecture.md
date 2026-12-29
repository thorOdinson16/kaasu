# Kaasu Architecture and Build Spec

Condensed from the original build brief. **The conversation is the product. Financial information is the context. The community is the value.**

## 1. Product principles

- Kaasu is a financial discussion community, not a dashboard, news site or brokerage.
- The discussion feed gets the most space and priority. Prices, charts, news and fundamentals only support it.
- No marketing hero and no large chart above the feed. The first screen must already show people talking about markets.
- Core loop: discover a discussion → read → explore the company or market → comment → debate → share → follow → return.
- Launch focus: Indian equities, Indian markets and macro. The architecture must allow expansion to global equities, indices, commodities, forex, crypto, bonds, REITs, PE/VC and IPOs.

## 2. Design system

- **Theme:** dark-first. Premium, modern, information-rich, accessible to beginners and useful to experts. Don't copy Reddit's branding or name.
- **Palette:**

  | Role                             | Value                 |
  | -------------------------------- | --------------------- |
  | Background (primary / secondary) | `#0B1020` / `#111827` |
  | Card / elevated card             | `#151F30` / `#1B2940` |
  | Accent (primary / secondary)     | `#20C997` / `#38BDF8` |
  | Market up / down                 | `#16C784` / `#EA3943` |
  | Text (primary / secondary)       | `#F5F7FA` / `#A5B1C2` |
  | Borders                          | `#29364A`             |

  Use green and red only for market movement.

- **Type:** Manrope or Space Grotesk for headings, Inter for body, monospace for prices and figures.
- **Logo:** bold uppercase KAASU wordmark with a minimal symbol (K, market movement, connected communities). No dollar signs or crypto marks.
- **Avoid:** big empty heroes, heavy gradients, over-rounded cards, fake live data, fake testimonials or user counts, and controls that do nothing.

## 3. Layout

- **Navbar (sticky, compact):** logo and tagline; Home, Discover, Markets, Communities, News, Research; prominent search, notifications, log in, sign up.
- **Ticker:** NIFTY 50, SENSEX, BANK NIFTY, NASDAQ, S&P 500, Gold, Silver, Crude, USD/INR. Values are labelled as delayed quotes, or as demo data when the feed is off.
- **Desktop:** three columns, left 19–21%, centre feed 52–56%, right 23–27%. On mobile it collapses to a single feed column.
- **Left sidebar:** main nav (Home, Popular, Latest, Following, Saved, My Activity), joined communities with activity indicators, a Discover Communities button, and market categories.
- **Centre:**
  - Heading "The market is talking."
  - A composer.
  - Tabs (For You, Popular, Latest, Following, Research, Unanswered) that really filter the data.
  - Post cards: avatar, username, badge, time, community, category, title, preview, company tags, votes, comments, share, bookmark.
- **Right sidebar:** trending stocks, trending discussions, latest news, popular communities, market pulse. All activity is labelled illustrative.

## 4. Pages

| Route                                                      | Page                                                                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `/`                                                        | Home feed                                                                                                           |
| `/discover`                                                | Trending discussions, popular communities, most discussed companies, new research, economic topics                  |
| `/markets`                                                 | Indices, stocks, commodities, currencies, bonds, crypto. Instrument pages link to discussions, news and communities |
| `/stock/:symbol`                                           | Company page                                                                                                        |
| `/communities`, `/community/:slug`                         | Community list and community page                                                                                   |
| `/discussion/:id`                                          | Discussion detail                                                                                                   |
| `/news`, `/news/:id`                                       | News list and article                                                                                               |
| `/research`                                                | Research posts, filterable by flair                                                                                 |
| `/profile/:username`                                       | Contributor profile                                                                                                 |
| `/both-sides`                                              | Both Sides of the Market                                                                                            |
| `/search`, `/saved`, `/activity`                           | Search results, saved posts, own activity                                                                           |
| `/welcome`, `/settings`                                    | Community picker, account settings                                                                                  |
| `/moderation`                                              | Moderator queue and audit log                                                                                       |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Account pages                                                                                                       |
| `/pricing`, `/about`, `/guidelines`, `/terms`, `/privacy`  | Static pages                                                                                                        |
| (no route)                                                 | Search overlay, notifications panel                                                                                 |

### Discussion detail

- Full post, author, community, tags, vote, share and bookmark.
- A compact company card with a mini chart and a follow button. It must not overpower the thread.
- Threaded comments with reply, vote, collapse, and Best/Newest/Oldest sort.
- Comment composer with formatting, mentions and company tags. New comments appear immediately.

### Company page (discussion-first)

- Header: logo, name, NSE ticker, sector, follow, create discussion, and a demo price summary.
- Tabs: **Discussions (default, non-negotiable)**, Overview, Price Chart, Financials, News, Research.
- Discussions tab: popular, latest, questions, bullish, bearish, fundamental, technical. It reuses the home feed components.
- Chart (Recharts): 1D–MAX timeframes, line and area charts, candlesticks if supported, tooltip, volume.
- Overview: description, market cap, P/E, P/B, EPS, revenue, profit, dividend yield, 52-week range.
- News tab: each story has a "Discuss this story" button.
- Research tab: theses, fundamental and technical analysis, results discussions.

### Communities

- Initial set: Indian Markets, Indian Equities, Stock Analysis, Banking and Finance, Technology Stocks, IPO Discussions, Commodities, Macroeconomics, Global Markets, Forex and Currencies, Cryptocurrency, Finance Education, Fundamental Investing, Technical Analysis.
- Each page has a banner, description, member count, join/leave, create post, rules, moderators, and a feed sorted by popular or latest.
- Flairs: Discussion, Question, News, Analysis, Bullish, Bearish, Educational, Meme, Market Update.

### Post creation

- **Quick discussion:** title, text, community, related instrument, flair.
- **Detailed analysis:** thesis, evidence, assumptions, risks and opposing views, metrics, sources, time horizon, related market.
- Attachments: images, charts, links, tables, company tags.
- Live preview, save draft, publish. Published posts appear in the right feed.
- In local mode, never imply the post is public.

### Search and discovery

- Search covers companies, tickers, communities, discussions, contributors, news and topics.
- Suggestions are grouped by category, and results can be filtered by category.

### News

- Categories: Indian Markets, Global Markets, Corporate, Economy, Banking, Commodities, Technology, IPOs, Regulation, Crypto.
- Each card has headline, publisher, date, summary, related companies and market, read more, and discuss this story.
- Each article links to existing discussions, a new-discussion button, company pages and communities.
- News is illustrative. Never fabricate breaking news. Keep publisher attribution and source links when real news is integrated.

### Both Sides of the Market

- Bullish and bearish perspectives per company or topic, with arguments, counterarguments, evidence, risks, assumptions and sources.
- Users can challenge either side. Upvotes never declare a winner. Content is illustrative, not advice.

### Profiles and reputation

- Username, avatar, bio, interests, followers, communities, posts, comments, research, theses, disclosures.
- Users can follow each other.
- Badges (Active Contributor, Research Contributor, Community Moderator, Helpful Explainer) are platform achievements, not credentials.
- Show disclosed credentials and interests, kept visibly separate from independently verified information.
- Reputation must not rest on upvotes alone.

### Notifications and personalisation

- Notifications: replies, comments, upvotes, new discussions on followed companies, trending posts in followed communities, research from followed contributors.
- Stored in the database and refreshed every minute. Never fabricate notifications from real users.
- Personalised feed uses followed companies, communities and contributors, past engagement and selected interests.

### Pricing (`/pricing`)

- Heading: "Join the conversation. Choose your experience." Monthly/annual toggle, with configurable prices.
- **Free ₹0:** read, join, post, comment, vote, follow, save, basic market context.
- **Plus ₹199/mo:** advanced search, personalised discovery, research collections, comparisons, alerts, thesis tracking.
- **Pro ₹599/mo:** research workspace, extended archive, cross-market discovery, export, advanced filters, contributor analytics.
- Prices are hypotheses, not validated willingness-to-pay. Don't advertise features that don't work. Keep a useful free tier and keep paid promotion out of the organic feed.

## 5. MVP priority order

1. **Feed:** sorting, voting, comments, post creation, bookmarks, company tags.
2. **Communities:** list, pages, join/leave, community posts, flairs.
3. **Company communities:** page, discussions tab, posts, chart, news, follow.
4. **Discussion detail:** full post, threaded comments, replies, voting, sharing.
5. **Market context:** ticker, compact charts, fundamentals, news.
6. **Research and advanced:** theses, track records, publishing, discovery.

Never sacrifice the discussion experience for financial dashboards.

## 6. Technical implementation

- **Stack:** React, TypeScript, Tailwind, shadcn/ui, Lucide, Recharts, routing, Supabase-ready architecture. The repo currently uses TanStack Start with Vite.
- **Components:** Navbar, MarketTicker, sidebars, DiscussionFeed, DiscussionCard, PostComposer, PostDetail, CommentThread, CommentComposer, CommunityCard, StockSummaryCard, StockChart, NewsCard, widgets, NotificationPanel, SearchOverlay, PricingCard, Footer. Keep them small and reusable, never one giant component.
- **Entities:** users, companies, instruments, communities, posts, comments, votes, bookmarks, follows, news, research, theses, notifications, disclosures.
- **Backend:** PostgreSQL via the `pg` driver (a local database by default, Supabase when hosted), reached only through server functions (`src/lib/api.functions.ts`). The schema is plain SQL in `db/migrations`; `db/supabase` adds the Supabase-only parts, where `users` is a profile table keyed by `auth.users.id` and the cookie `sessions` table is dropped. Catalogue content (companies, instruments, communities, news explainers) stays in code and is referenced by slug or symbol.
- **Server layout:** `src/server/validate.ts` (pure input validation), `actions.server.ts` (writes), `content.server.ts` (snapshot, lazy comment threads, paging, full-text search), `moderation.server.ts`, `social.server.ts` (edit/delete, blocks, profiles, settings, avatars, data export), `notify.server.ts`, `ratelimit.server.ts`. Server functions in `src/lib/api.functions.ts` are thin wrappers; tests call the actions directly against a throwaway database.
- **Windowing and paging:** the snapshot carries the newest 100 posts plus the 100 hottest (SQL-ranked) plus the user's own and saved posts; comment threads load when opened; older posts load 50 at a time per community, company, instrument or author.
- **Operations:** `/api/health` reports database status for monitors; browser errors post to `/api/client-error`; `robots.txt` and `sitemap.xml` are generated (set `SITE_URL`); crawlers get a read-only view with no anonymous account; security headers and a CSP are applied in `src/server/security.ts`.
- **Safety:** sliding-window rate limits kept in Postgres (`rate_events`, shared across server instances and surviving restarts; an advisory lock per key keeps parallel bursts under the cap), with stricter caps on posting, commenting, following and reporting for accounts under 24 hours old, suspended accounts can read but not write, removal soft-deletes content (threads keep a placeholder), moderator actions are written to an audit log, and unexpected errors are hidden from clients.
- **State:** the root route loads one `Bootstrap` snapshot (user, posts, comments, votes, bookmarks, follows, drafts). The store applies changes optimistically, sends each to a server function, and reloads the snapshot if a write fails.
- **Supabase schema:** `db/supabase` holds the auth/profile migration and row-level-security policies, verified by `src/server/rls.test.ts` against a throwaway database with a stand-in `auth` schema. See `db/supabase/README.md`.
- **Auth:** two modes, chosen by `AUTH_PROVIDER`. Both return the same `Me` shape, so the rest of the app doesn't care which is active.
  - **Local (default, development only):** every visitor gets an anonymous guest user and a hashed-token session cookie; picking a name upgrades the guest. There are no passwords, so never host this mode.
  - **Supabase (`AUTH_PROVIDER=supabase`, for hosting):** visitors start as anonymous Supabase users. Signing up with email and password upgrades the same account in place once the email is confirmed. Login takes an email or username, and password reset is by email. Code: `src/server/supabase-auth.server.ts`.
- **Hosting:** Cloudflare Workers or Tailscale Funnel, both with Supabase. See [`docs/deploy.md`](./docs/deploy.md).

## 7. Trust, safety and data

- Include community guidelines, interest disclosures, sponsored labels, reporting, moderation workflows, risk disclosures, source attribution and clear UGC labelling.
- No personalised buy/sell advice, guaranteed-return claims, or implying popular opinion is correct. Don't present unverified contributors as financial professionals.
- Market data must come from licensed sources. All prices, charts, fundamentals and headlines go through the `MarketDataProvider` interface (`src/server/market/provider.ts`); the prototype's only adapter is Yahoo Finance's unofficial endpoints (`yahoo.ts`, symbol map in `src/lib/quote-map.ts`), selected by `MARKET_DATA_PROVIDER` (`yahoo` or `none`, which shows labelled demo data only). To launch, implement the interface for a licensed vendor, register it in `src/server/market/index.ts`, and keep headlines attributed and linked out (article text is never copied).
- AI features: summaries are assistance, not truth. Cite sources, allow human review, and make no automated recommendations.
- Prototype data is synthetic. Never expose personal data.

## 8. Acceptance test (all steps must work)

1. Open the homepage and view the feed.
2. Open the Reliance discussion and read its comments.
3. Add a comment and upvote the post.
4. Click the Reliance tag to open the company page, then its Discussions tab.
5. Switch to Price Chart, return to Discussions, and follow the company.
6. Open the Indian Markets community, create a post and publish it.
7. Confirm the post appears in the feed.
8. Open News, click an item and select "Discuss this story".

Simulated features must be disclosed as simulated.
