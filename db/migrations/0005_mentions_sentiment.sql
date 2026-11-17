-- @mention notifications and bull/bear sentiment per company.
alter table notifications drop constraint notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('reply', 'comment', 'upvote', 'company', 'research', 'follow', 'moderation', 'system', 'mention', 'alert'));

-- One vote per user per company; changing sides replaces it, voting the same side again removes it.
create table sentiment_votes (
  user_id    uuid not null references users (id) on delete cascade,
  symbol     text not null,
  side       text not null check (side in ('bull', 'bear')),
  updated_at timestamptz not null default now(),
  primary key (user_id, symbol)
);
create index sentiment_votes_symbol_idx on sentiment_votes (symbol);
-- Only the server reads and writes this (counts are exposed through server functions).
alter table sentiment_votes enable row level security;
