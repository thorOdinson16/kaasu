# Kaasu roadmap

- [x] Design system, demo data, on-device store, feed ranking
- [x] Post card, voting, comments, create-post window
- [x] Shell: navbar, ticker, sidebars, widgets, search, notifications, footer
- [x] Pages: home feed, discussion, company, communities, community, markets, instrument, news, research, discover, both sides, search, profile, saved, activity, pricing, about, guidelines, login, signup
- [x] Verify the 20-step demo flow end-to-end in the browser (`npm run test:e2e`)
- [x] Live data (prototype): delayed Yahoo Finance quotes, charts, fundamentals and headlines
- [ ] Licensed market-data provider (Yahoo's endpoints are unofficial)
- [x] Local PostgreSQL backend: sessions, posts, comments, votes, bookmarks, follows, drafts, reports
- [x] Supabase-ready: auth/profile migration and tested row-level-security policies (`db/supabase`)
- [ ] Migrate to Supabase: create the project, switch auth, deploy (checklist in `db/supabase/README.md`)
- [x] Notifications, periodic refresh, paging and SQL full-text search
- [x] Moderation: reports, queue, remove/lock/suspend, audit log, rate limits
- [x] Own-content edit/delete, block and mute, profile editing, avatars, data export and account deletion
- [x] Server tests against a throwaway database and CI
- [ ] True real-time push (currently a one-minute refresh)
- [ ] Email and push notifications
- [ ] Real news integration with licensed attribution
- [ ] Deploy target, mobile and accessibility pass
