-- Supabase migration, step 2 of 2: row-level security.
--
-- Kaasu's server functions connect with a privileged role (which bypasses RLS) and enforce the
-- same rules in code. These policies are defence in depth: they make the database itself safe if
-- the tables are ever reached directly (PostgREST, the Supabase client, a leaked anon key).
--
-- Rule of thumb: private things are owner-only, public things are readable, content you didn't
-- write can't be changed, and privileged columns (moderator, ban, removal, locks, scores) can
-- only be changed by moderators or the service role.

-- ── helpers ──────────────────────────────────────────────────────────────────────────────
create function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_moderator from users where id = auth.uid()), false)
$$;

create function public.is_banned() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select banned_at is not null from users where id = auth.uid()), false)
$$;

-- ── privileges: RLS decides which rows, grants decide which tables ───────────────────────
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on users, posts, comments to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke insert, update, delete on notifications, audit_log from authenticated;
revoke insert, delete on users from authenticated;

alter table users              enable row level security;
alter table posts              enable row level security;
alter table comments           enable row level security;
alter table post_votes         enable row level security;
alter table comment_votes      enable row level security;
alter table bookmarks          enable row level security;
alter table community_members  enable row level security;
alter table company_follows    enable row level security;
alter table user_follows       enable row level security;
alter table hidden_posts       enable row level security;
alter table drafts             enable row level security;
alter table reports            enable row level security;
alter table notification_reads enable row level security;
alter table notifications      enable row level security;
alter table waitlist           enable row level security;
alter table user_blocks        enable row level security;
alter table audit_log          enable row level security;

-- ── users (profiles) ─────────────────────────────────────────────────────────────────────
create policy users_read on users for select using (true);
create policy users_update_own on users for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy users_moderate on users for update
  using (public.is_moderator()) with check (public.is_moderator());
-- deleting your account is a delete on auth.users (cascades here); no direct delete policy.

create function public.protect_user_columns() returns trigger
language plpgsql as $$
begin
  -- Only the service role (no auth.uid()) or a moderator may touch privileged columns.
  if auth.uid() is not null and not public.is_moderator() then
    if new.is_moderator is distinct from old.is_moderator
       or new.banned_at is distinct from old.banned_at
       or new.is_seed is distinct from old.is_seed
       or new.id is distinct from old.id
       or new.created_at is distinct from old.created_at then
      raise exception 'You can''t change that field' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;
create trigger users_protect before update on users
  for each row execute function public.protect_user_columns();

-- ── posts ────────────────────────────────────────────────────────────────────────────────
create policy posts_read on posts for select
  using (removed_at is null or author_id = auth.uid() or public.is_moderator());
create policy posts_insert on posts for insert with check (
  author_id = auth.uid() and not public.is_banned()
  and removed_at is null and locked = false and edited_at is null
  and base_votes = 1 and base_saves = 0
);
create policy posts_update_own on posts for update
  using (author_id = auth.uid() and not public.is_banned())
  with check (author_id = auth.uid());
create policy posts_moderate on posts for update
  using (public.is_moderator()) with check (public.is_moderator());

create function public.protect_post_columns() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_moderator() then
    if new.author_id is distinct from old.author_id
       or new.locked is distinct from old.locked
       or new.base_votes is distinct from old.base_votes
       or new.base_saves is distinct from old.base_saves
       or new.created_at is distinct from old.created_at
       or new.id is distinct from old.id then
      raise exception 'You can''t change that field' using errcode = '42501';
    end if;
    -- authors can remove their own post, but never restore one
    if old.removed_at is not null and new.removed_at is distinct from old.removed_at then
      raise exception 'You can''t restore a removed post' using errcode = '42501';
    end if;
    if new.removed_at is not null and new.removed_by is distinct from auth.uid() then
      raise exception 'Invalid removal' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;
create trigger posts_protect before update on posts
  for each row execute function public.protect_post_columns();

-- ── comments ─────────────────────────────────────────────────────────────────────────────
create policy comments_read on comments for select using (
  exists (select 1 from posts p where p.id = post_id
          and (p.removed_at is null or p.author_id = auth.uid() or public.is_moderator()))
);
create policy comments_insert on comments for insert with check (
  author_id = auth.uid() and not public.is_banned()
  and removed_at is null and edited_at is null and base_votes = 1
  and exists (select 1 from posts p where p.id = post_id and p.removed_at is null
              and (p.locked = false or public.is_moderator()))
);
create policy comments_update_own on comments for update
  using (author_id = auth.uid() and not public.is_banned())
  with check (author_id = auth.uid());
create policy comments_moderate on comments for update
  using (public.is_moderator()) with check (public.is_moderator());

create function public.protect_comment_columns() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_moderator() then
    if new.author_id is distinct from old.author_id
       or new.post_id is distinct from old.post_id
       or new.parent_id is distinct from old.parent_id
       or new.base_votes is distinct from old.base_votes
       or new.created_at is distinct from old.created_at
       or new.id is distinct from old.id then
      raise exception 'You can''t change that field' using errcode = '42501';
    end if;
    if old.removed_at is not null and new.removed_at is distinct from old.removed_at then
      raise exception 'You can''t restore a removed comment' using errcode = '42501';
    end if;
    if new.removed_at is not null and new.removed_by is distinct from auth.uid() then
      raise exception 'Invalid removal' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;
create trigger comments_protect before update on comments
  for each row execute function public.protect_comment_columns();

-- ── owner-only data ──────────────────────────────────────────────────────────────────────
create policy post_votes_own on post_votes for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and not public.is_banned());
create policy comment_votes_own on comment_votes for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and not public.is_banned());
create policy bookmarks_own on bookmarks for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy community_members_own on community_members for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy company_follows_own on company_follows for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy user_follows_own on user_follows for all
  using (follower_id = auth.uid()) with check (follower_id = auth.uid() and not public.is_banned());
create policy hidden_posts_own on hidden_posts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy drafts_own on drafts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notification_reads_own on notification_reads for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy waitlist_own on waitlist for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy user_blocks_own on user_blocks for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- notifications are created by the server (service role); recipients can only read them
create policy notifications_read_own on notifications for select using (user_id = auth.uid());

-- ── reports and the audit log ────────────────────────────────────────────────────────────
create policy reports_insert on reports for insert
  with check (user_id = auth.uid() and not public.is_banned() and status = 'open'
              and reviewed_by is null and reviewed_at is null);
create policy reports_read on reports for select
  using (user_id = auth.uid() or public.is_moderator());
create policy reports_moderate on reports for update
  using (public.is_moderator()) with check (public.is_moderator());

create policy audit_log_moderators on audit_log for select using (public.is_moderator());
