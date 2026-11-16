-- Supabase migration, step 1 of 2: connect `users` to Supabase Auth.
-- Apply AFTER db/migrations/0001..0003 on a Supabase project. Do not load the demo seed into a
-- production project: the fictional contributors have no auth.users rows.

-- Profiles are keyed by the auth user's id, which Supabase generates.
alter table users alter column id drop default;
alter table users
  add constraint users_auth_fk foreign key (id) references auth.users (id) on delete cascade
  not valid; -- not valid: pre-existing (seeded) rows are allowed; new rows must have an auth user

-- Supabase manages sessions; our cookie sessions are no longer used.
drop table if exists sessions;

-- Create the profile row automatically when someone signs up (including anonymous sign-ins).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base text := coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), 'user');
  candidate text;
begin
  -- guests and unnamed users get a unique placeholder; named users keep their requested name
  if coalesce(new.is_anonymous, false) or nullif(new.raw_user_meta_data ->> 'username', '') is null then
    candidate := 'guest-' || substr(replace(new.id::text, '-', ''), 1, 6);
  else
    candidate := base;
  end if;
  insert into public.users (id, username, display_name, is_guest)
  values (new.id, candidate, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), candidate), coalesce(new.is_anonymous, false))
  on conflict do nothing;
  -- everyone starts in the default communities
  insert into public.community_members (user_id, community)
  select new.id, c from unnest(array['indian-markets','stock-analysis','global-markets','banking-finance','ipo-discussions','commodities','macroeconomics','technology-stocks','cryptocurrency','forex']) as c
  on conflict do nothing;
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
