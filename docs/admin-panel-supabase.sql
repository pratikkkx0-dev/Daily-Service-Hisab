-- Daily Service Hisab admin panel setup.
-- Admin email is set below. First create that Supabase account and confirm its email. Keep email confirmation enabled.
-- First create that Supabase account and confirm its email. Keep email confirmation enabled.
-- Set the same address as the server-only ADMIN_EMAIL environment variable.
-- This script preserves existing business and financial data.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.admin_allowlist (
  allowlist_key text primary key check (allowlist_key = 'primary'),
  email text not null,
  user_id uuid not null references auth.users (id) on delete cascade
);
alter table private.admin_allowlist enable row level security;
revoke all on table private.admin_allowlist from public, anon, authenticated;

do $$
declare
  configured_user_id uuid;
  configured_email text := lower(btrim('pratikkk.x0@gmail.com'));
begin
  select u.id into configured_user_id
  from auth.users u
  where lower(u.email) = configured_email and u.email_confirmed_at is not null;

  if configured_user_id is null then
    raise exception 'Create and confirm the configured admin account before running this script';
  end if;

  insert into private.admin_allowlist (allowlist_key, email, user_id)
  values ('primary', configured_email, configured_user_id)
  on conflict (allowlist_key) do update
    set email = excluded.email, user_id = excluded.user_id;
end;
$$;

alter table public.profiles
  add column if not exists role text not null default 'user',
  add column if not exists language text not null default 'en';

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('user', 'admin'));
alter table public.profiles drop constraint if exists profiles_language_check;
alter table public.profiles add constraint profiles_language_check
  check (language in ('en', 'hi', 'mr', 'hinglish'));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, private
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.user_id
    join private.admin_allowlist a on a.allowlist_key = 'primary'
    where p.user_id = (select auth.uid())
      and p.role = 'admin'
      and p.user_id = a.user_id
      and lower(u.email) = a.email
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Keep profile roles outside user-editable columns. The app can only edit
-- workspace_mode and language; owner-run SQL provisioning manages role.
-- Normal users must also be able to read/create/update only their own profile row
-- (required for workspace save). Role stays admin-only because role is not granted.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant insert (user_id, workspace_mode, language, created_at, updated_at)
  on table public.profiles to authenticated;
grant update (workspace_mode, language, updated_at)
  on table public.profiles to authenticated;

drop policy if exists "Admins can manage all profiles" on public.profiles;
create policy "Admins can manage all profiles" on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Ensure normal authenticated users can manage only their own profile row.
-- Role remains admin-only because column grants do not include role.
drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth, private
as $$
declare
  saved_mode text;
  saved_language text;
begin
  saved_mode := coalesce(new.raw_user_meta_data ->> 'workspace_mode', new.raw_user_meta_data ->> 'app_mode');
  if saved_mode not in ('personal', 'business', 'both') then saved_mode := null; end if;

  saved_language := new.raw_user_meta_data ->> 'language';
  if saved_language is null or saved_language not in ('en', 'hi', 'mr', 'hinglish') then saved_language := 'en'; end if;

  insert into public.profiles (user_id, workspace_mode, language, role)
  values (new.id, saved_mode, saved_language, 'user')
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user_profile() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_user_profile();

-- Add profiles for any accounts created before the app trigger existed.
insert into public.profiles (user_id)
select u.id from auth.users u
on conflict (user_id) do nothing;

-- There is exactly one allowlisted admin. Reconcile all profile roles without
-- changing workspace preferences or any existing user-owned data.
update public.profiles p
set role = case
  when p.user_id = a.user_id and lower(u.email) = a.email and u.email_confirmed_at is not null then 'admin'
  else 'user'
end
from auth.users u
cross join private.admin_allowlist a
where p.user_id = u.id and a.allowlist_key = 'primary';

create table if not exists public.app_settings (
  id boolean primary key default true check (id),
  app_name text not null check (char_length(btrim(app_name)) between 1 and 80),
  support_whatsapp text not null default '' check (char_length(support_whatsapp) <= 30),
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, authenticated;
grant select, insert, update, delete on table public.app_settings to authenticated;
drop policy if exists "Admins can manage app settings" on public.app_settings;
create policy "Admins can manage app settings" on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
insert into public.app_settings (id, app_name, support_whatsapp)
values (true, 'Daily Service Hisab', '')
on conflict (id) do nothing;

-- Existing table policies remain in force for normal users. These additional
-- permissive policies grant cross-user access only to the verified admin.
drop policy if exists "Admins can manage all financial entries" on public.financial_entries;
create policy "Admins can manage all financial entries" on public.financial_entries
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can manage all customers" on public.customers;
create policy "Admins can manage all customers" on public.customers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can manage all products" on public.products;
create policy "Admins can manage all products" on public.products
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can manage all invoices" on public.invoices;
create policy "Admins can manage all invoices" on public.invoices
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can manage all businesses" on public.businesses;
create policy "Admins can manage all businesses" on public.businesses
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can manage all business members" on public.business_members;
create policy "Admins can manage all business members" on public.business_members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on table public.businesses, public.business_members to authenticated;

create or replace function public.admin_list_users(p_limit integer default 500, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  full_name text,
  workspace_mode text,
  language text,
  role text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select u.id, u.email, nullif(u.raw_user_meta_data ->> 'full_name', ''),
      p.workspace_mode, p.language, p.role, u.created_at
    from auth.users u
    left join public.profiles p on p.user_id = u.id
    order by u.created_at desc
    limit greatest(1, least(coalesce(p_limit, 500), 500))
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.admin_update_user(
  p_user_id uuid,
  p_full_name text,
  p_workspace_mode text,
  p_language text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_full_name is null or char_length(btrim(p_full_name)) not between 1 and 120 then
    raise exception 'Name must be between 1 and 120 characters';
  end if;
  if p_workspace_mode is not null and p_workspace_mode not in ('personal', 'business', 'both') then
    raise exception 'Invalid workspace mode';
  end if;
  if p_language is null or p_language not in ('en', 'hi', 'mr', 'hinglish') then raise exception 'Invalid language'; end if;

  update auth.users
  set raw_user_meta_data = jsonb_set(
    coalesce(raw_user_meta_data, '{}'::jsonb), '{full_name}', to_jsonb(btrim(p_full_name)), true
  )
  where id = p_user_id;
  if not found then raise exception 'User not found'; end if;

  update public.profiles
  set workspace_mode = p_workspace_mode, language = p_language, updated_at = now()
  where user_id = p_user_id;
end;
$$;

create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_user_id = (select auth.uid()) then raise exception 'You cannot delete the active admin account'; end if;
  delete from auth.users where id = p_user_id;
  if not found then raise exception 'User not found'; end if;
end;
$$;

revoke all on function public.admin_list_users(integer, integer) from public, anon;
revoke all on function public.admin_update_user(uuid, text, text, text) from public, anon;
revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_list_users(integer, integer) to authenticated;
grant execute on function public.admin_update_user(uuid, text, text, text) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;

commit;
