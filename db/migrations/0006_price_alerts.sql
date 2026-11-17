-- Price alerts: notify once when a company crosses a level. Server-only table.
create table price_alerts (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references users (id) on delete cascade,
  symbol       text not null,
  direction    text not null check (direction in ('above', 'below')),
  level        numeric(14, 2) not null check (level > 0),
  created_at   timestamptz not null default now(),
  triggered_at timestamptz
);
create index price_alerts_user_idx on price_alerts (user_id, created_at desc);
create index price_alerts_open_idx on price_alerts (symbol) where triggered_at is null;
alter table price_alerts enable row level security;
