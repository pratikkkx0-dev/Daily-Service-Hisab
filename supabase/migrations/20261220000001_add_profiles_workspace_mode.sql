create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  workspace_mode text check (workspace_mode is null or workspace_mode in ('personal', 'business', 'both')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare saved_mode text;
begin
  saved_mode := coalesce(new.raw_user_meta_data ->> 'workspace_mode', new.raw_user_meta_data ->> 'app_mode');
  if saved_mode not in ('personal', 'business', 'both') then
    saved_mode := null;
  end if;
  insert into public.profiles (user_id, workspace_mode)
  values (new.id, saved_mode)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user_profile() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_user_profile();

-- Backfill existing accounts without replacing any existing profile or workspace selection.
insert into public.profiles (user_id, workspace_mode)
select
  id,
  case
    when coalesce(raw_user_meta_data ->> 'workspace_mode', raw_user_meta_data ->> 'app_mode') in ('personal', 'business', 'both')
      then coalesce(raw_user_meta_data ->> 'workspace_mode', raw_user_meta_data ->> 'app_mode')
    else null
  end
from auth.users
on conflict (user_id) do nothing;
