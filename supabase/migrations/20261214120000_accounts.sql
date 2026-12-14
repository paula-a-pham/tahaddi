-- Accounts and sync: each signed-in organizer's matches and settings, saved online.
-- Run once in Supabase: SQL Editor → New query → paste → Run.
-- Every row belongs to one user, and Row Level Security lets each user see and change only their own rows.

-- ---------- matches ----------
create table public.matches (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,                                   -- the match id from the app
  data jsonb,                                         -- the whole match (null once deleted)
  deleted boolean not null default false,             -- deleted on a device: other devices delete it too
  updated_at bigint not null,                         -- when it last changed on a device (ms); the newest change wins
  server_updated_at timestamptz not null default now(), -- when the server got it: devices download what changed since their last sync
  primary key (owner_id, id)
);

create index matches_owner_server_updated on public.matches (owner_id, server_updated_at);

-- ---------- settings (competition name, app name, theme, logo) ----------
create table public.settings (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at bigint not null,
  server_updated_at timestamptz not null default now()
);

-- ---------- the newest change wins ----------
-- An older change (for example from a device that was offline) never overwrites a newer one.
create function public.keep_newest() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;
  end if;
  new.server_updated_at := now();
  return new;
end;
$$;

create trigger matches_keep_newest before insert or update on public.matches
  for each row execute function public.keep_newest();
create trigger settings_keep_newest before insert or update on public.settings
  for each row execute function public.keep_newest();

-- ---------- each user sees only their own rows ----------
alter table public.matches enable row level security;
alter table public.settings enable row level security;

create policy "own matches" on public.matches for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own settings" on public.settings for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.matches to authenticated;
grant select, insert, update, delete on public.settings to authenticated;
