-- Supabase migration, step 3: new accounts no longer join communities automatically.
-- People choose what they follow (the /welcome picker), so "joined" stays a real signal for the feed.
-- Replaces the function from 0001; the trigger on auth.users keeps pointing at it.
create or replace function public.handle_new_user() returns trigger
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
  return new;
end
$$;
