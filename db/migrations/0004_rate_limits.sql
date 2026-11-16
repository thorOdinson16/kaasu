-- Shared rate limiting: one row per allowed action, counted over a sliding window.
-- Replaces the old per-process in-memory counters, so limits survive restarts and hold across
-- several server instances. Only the server writes here (RLS on, no policies: clients get nothing).
create table rate_events (
  id  bigint generated always as identity primary key,
  key text        not null,               -- "<rule>:<user id or ip:address>"
  at  timestamptz not null default now()
);
create index rate_events_key_at_idx on rate_events (key, at desc);
create index rate_events_at_idx on rate_events (at);
alter table rate_events enable row level security;
