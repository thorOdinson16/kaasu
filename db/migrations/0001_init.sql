-- Kaasu social data. Plain Postgres, no extensions, so it maps cleanly onto Supabase later:
-- `users` becomes a profile table keyed by auth.users.id, and the session table goes away.
--
-- Catalogue content (companies, instruments, communities, news explainers) stays in code and
-- is referenced here by slug/symbol text keys.

create table users (
  id           uuid primary key default gen_random_uuid(),
  username     text not null check (username ~ '^[A-Za-z0-9_-]{3,24}$'),
  display_name text not null,
  is_seed      boolean not null default false, -- fictional demo contributor
  is_guest     boolean not null default false, -- anonymous visitor
  created_at   timestamptz not null default now()
);
create unique index users_username_lower_idx on users (lower(username));

-- Cookie sessions for the local demo. Only a hash of the token is stored.
create table sessions (
  token_hash text primary key,
  user_id    uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_idx on sessions (user_id);

create table posts (
  id          text primary key,
  author_id   uuid not null references users (id) on delete cascade,
  community   text not null,
  flair       text not null,
  title       text not null,
  body        text not null,
  tags        text[] not null default '{}',
  companies   text[] not null default '{}',
  instruments text[] not null default '{}',
  news_id     text,
  research    jsonb,
  image       text,
  link        text,
  base_votes  integer not null default 0, -- seed score; live votes are added on top
  base_saves  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index posts_created_idx on posts (created_at desc);
create index posts_community_idx on posts (community);
create index posts_author_idx on posts (author_id);

create table comments (
  id         text primary key,
  post_id    text not null references posts (id) on delete cascade,
  parent_id  text references comments (id) on delete cascade deferrable initially deferred,
  author_id  uuid not null references users (id) on delete cascade,
  body       text not null,
  base_votes integer not null default 0,
  created_at timestamptz not null default now()
);
create index comments_post_idx on comments (post_id, created_at);
create index comments_author_idx on comments (author_id);

create table post_votes (
  user_id uuid not null references users (id) on delete cascade,
  post_id text not null references posts (id) on delete cascade,
  value   smallint not null check (value in (-1, 1)),
  primary key (user_id, post_id)
);
create index post_votes_post_idx on post_votes (post_id);

create table comment_votes (
  user_id    uuid not null references users (id) on delete cascade,
  comment_id text not null references comments (id) on delete cascade,
  value      smallint not null check (value in (-1, 1)),
  primary key (user_id, comment_id)
);
create index comment_votes_comment_idx on comment_votes (comment_id);

create table bookmarks (
  user_id    uuid not null references users (id) on delete cascade,
  post_id    text not null references posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index bookmarks_post_idx on bookmarks (post_id);

create table community_members (
  user_id   uuid not null references users (id) on delete cascade,
  community text not null,
  primary key (user_id, community)
);

create table company_follows (
  user_id uuid not null references users (id) on delete cascade,
  symbol  text not null,
  primary key (user_id, symbol)
);

create table user_follows (
  follower_id uuid not null references users (id) on delete cascade,
  followed_id uuid not null references users (id) on delete cascade,
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table hidden_posts (
  user_id uuid not null references users (id) on delete cascade,
  post_id text not null references posts (id) on delete cascade,
  primary key (user_id, post_id)
);

create table drafts (
  id       text primary key,
  user_id  uuid not null references users (id) on delete cascade,
  saved_at timestamptz not null default now(),
  data     jsonb not null
);
create index drafts_user_idx on drafts (user_id);

create table reports (
  id         bigserial primary key,
  user_id    uuid not null references users (id) on delete cascade,
  target_id  text not null,
  reason     text not null,
  created_at timestamptz not null default now()
);

create table notification_reads (
  user_id         uuid not null references users (id) on delete cascade,
  notification_id text not null,
  primary key (user_id, notification_id)
);

create table waitlist (
  user_id    uuid not null references users (id) on delete cascade,
  plan       text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, plan)
);
