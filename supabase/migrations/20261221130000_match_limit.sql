-- An account holds at most 25 matches (played ones count too). The app stops at 25; the database refuses a 26th too,
-- so an older or changed copy of the app can't go past it.
-- Run once in Supabase, after 20261221120000_remove_deleted_rows.sql: SQL Editor → New query → paste → Run.

create function public.limit_matches() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- A change to a match the account already has is always allowed (an upload is "add, or update if it's there").
  if new.deleted or exists (select 1 from public.matches where owner_id = new.owner_id and id = new.id) then
    return new;
  end if;
  if (select count(*) from public.matches where owner_id = new.owner_id and not deleted) >= 25 then
    raise exception 'match_limit: An account holds up to 25 matches.';
  end if;
  return new;
end;
$$;

create trigger matches_limit before insert on public.matches
  for each row execute function public.limit_matches();
