-- Moderation, notifications, blocking/muting, profiles and an audit log.

alter table users
  add column is_moderator boolean not null default false,
  add column banned_at    timestamptz,
  add column bio          text not null default '' check (char_length(bio) <= 500),
  add column interests    text[] not null default '{}',
  add column disclosures  jsonb not null default '[]',
  add column avatar       bytea,
  add column avatar_type  text,
  add column notify_prefs jsonb not null default '{}';

alter table posts
  add column locked     boolean not null default false,
  add column edited_at  timestamptz,
  add column removed_at timestamptz,
  add column removed_by uuid references users (id) on delete set null;

alter table comments
  add column edited_at  timestamptz,
  add column removed_at timestamptz,
  add column removed_by uuid references users (id) on delete set null;

alter table reports
  add column target_kind text not null default 'post' check (target_kind in ('post', 'comment')),
  add column status      text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  add column reviewed_by uuid references users (id) on delete set null,
  add column reviewed_at timestamptz,
  add column note        text;
create index reports_status_idx on reports (status, created_at);
create index reports_target_idx on reports (target_id);

-- In-app notifications. `dedupe_key` stops repeated identical events (e.g. vote, unvote, vote).
create table notifications (
  id         bigserial primary key,
  user_id    uuid not null references users (id) on delete cascade,
  actor_id   uuid references users (id) on delete set null,
  kind       text not null check (kind in ('reply', 'comment', 'upvote', 'company', 'research', 'follow', 'moderation', 'system')),
  text       text not null,
  to_kind    text not null check (to_kind in ('discussion', 'stock', 'community', 'profile')),
  to_id      text not null,
  dedupe_key text,
  created_at timestamptz not null default now()
);
create unique index notifications_dedupe_idx on notifications (user_id, dedupe_key) where dedupe_key is not null;
create index notifications_user_idx on notifications (user_id, created_at desc);

-- A block hides the other person's content and stops their notifications; a mute only hides content.
create table user_blocks (
  user_id    uuid not null references users (id) on delete cascade,
  target_id  uuid not null references users (id) on delete cascade,
  kind       text not null check (kind in ('block', 'mute')),
  created_at timestamptz not null default now(),
  primary key (user_id, target_id),
  check (user_id <> target_id)
);
create index user_blocks_target_idx on user_blocks (target_id);

-- Who did what to whom, for moderator and account actions.
create table audit_log (
  id          bigserial primary key,
  actor_id    uuid references users (id) on delete set null,
  action      text not null,
  target_kind text not null,
  target_id   text not null,
  detail      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index audit_log_created_idx on audit_log (created_at desc);
