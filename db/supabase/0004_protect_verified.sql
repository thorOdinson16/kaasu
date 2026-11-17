-- verified_note is granted by an operator only: keep it among the privileged user columns.
create or replace function public.protect_user_columns() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_moderator() then
    if new.is_moderator is distinct from old.is_moderator
       or new.banned_at is distinct from old.banned_at
       or new.is_seed is distinct from old.is_seed
       or new.verified_note is distinct from old.verified_note
       or new.id is distinct from old.id
       or new.created_at is distinct from old.created_at then
      raise exception 'You can''t change that field' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;
