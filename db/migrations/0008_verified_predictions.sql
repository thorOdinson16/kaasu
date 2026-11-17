-- Verified contributors (granted by an operator, never by the user) and dated price predictions.
alter table users add column verified_note text check (verified_note is null or length(verified_note) <= 120);

-- One optional call per post: "<symbol> will be above/below <target> by <due_date>".
create table predictions (
  post_id        text primary key references posts (id) on delete cascade,
  user_id        uuid not null references users (id) on delete cascade,
  symbol         text not null,
  direction      text not null check (direction in ('above', 'below')),
  target         numeric(14, 2) not null check (target > 0),
  due_date       date not null,
  price_at_call  numeric(14, 2),
  outcome        text not null default 'pending' check (outcome in ('pending', 'hit', 'miss')),
  resolved_price numeric(14, 2),
  resolved_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index predictions_user_idx on predictions (user_id);
create index predictions_due_idx on predictions (due_date) where outcome = 'pending';
alter table predictions enable row level security;
