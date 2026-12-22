-- Daily Service Hisab admin panel setup.
-- Run this in the Supabase SQL editor for the same project used by the app.
-- Admin email is set below. First create that Supabase account and confirm its email. Keep email confirmation enabled.
-- Set the same address as the server-only ADMIN_EMAIL environment variable.
-- This script preserves existing business and financial data.
-- No data deletion.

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

-- Additive columns for admin-managed entry metadata (no existing data changed).
alter table public.financial_entries add column if not exists category text;
alter table public.financial_entries add column if not exists note text;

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
grant select, insert, update, delete on table public.financial_entries, public.customers, public.products, public.invoices to authenticated;

drop function if exists public.admin_list_users(integer, integer);
create or replace function public.admin_list_users(p_limit integer default 500, p_offset integer default 0)
returns table (
  user_id uuid,
  email text,
  full_name text,
  workspace_mode text,
  language text,
  role text,
  created_at timestamptz,
  entry_count bigint,
  business_count bigint,
  customer_count bigint
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select
      u.id as user_id,
      u.email::text as email,
      nullif(u.raw_user_meta_data ->> 'full_name', '')::text as full_name,
      p.workspace_mode::text as workspace_mode,
      p.language::text as language,
      p.role::text as role,
      u.created_at,
      coalesce(fe.cnt, 0)::bigint as entry_count,
      coalesce(b.cnt, 0)::bigint as business_count,
      coalesce(c.cnt, 0)::bigint as customer_count
    from auth.users u
    left join public.profiles p on p.user_id = u.id
    left join (
      select fe.user_id as uid, count(*)::bigint as cnt
      from public.financial_entries fe
      group by fe.user_id
    ) fe on fe.uid = u.id
    left join (
      select b.owner_id as uid, count(*)::bigint as cnt
      from public.businesses b
      group by b.owner_id
    ) b on b.uid = u.id
    left join (
      select c.user_id as uid, count(*)::bigint as cnt
      from public.customers c
      group by c.user_id
    ) c on c.uid = u.id
    order by u.created_at desc
    limit greatest(1, least(coalesce(p_limit, 500), 500))
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.admin_overview_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_users bigint;
  v_businesses bigint;
  v_entries bigint;
  v_customers bigint;
  v_new_users_today bigint;
  v_income numeric;
  v_expense numeric;
  v_recent jsonb;
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;

  select count(*) into v_users from auth.users;
  select count(*) into v_businesses from public.businesses;
  select count(*) into v_entries from public.financial_entries;
  select count(*) into v_customers from public.customers;
  select count(*) into v_new_users_today from auth.users where created_at >= date_trunc('day', now());

  select coalesce(sum(case when entry_type = 'income' then amount else 0 end), 0),
         coalesce(sum(case when entry_type = 'expense' then amount else 0 end), 0)
    into v_income, v_expense
  from public.financial_entries;

  select coalesce(jsonb_agg(row_to_json(t) order by t.day), '[]'::jsonb) into v_recent
  from (
    select d::date as day, count(u.id)::int as count
    from generate_series((current_date - interval '6 days')::date, current_date::date, interval '1 day') d
    left join auth.users u on date_trunc('day', u.created_at)::date = d::date
    group by d::date
    order by d::date
  ) t;

  return jsonb_build_object(
    'total_users', v_users,
    'total_businesses', v_businesses,
    'total_entries', v_entries,
    'total_customers', v_customers,
    'new_users_today', v_new_users_today,
    'total_income', v_income,
    'total_expense', v_expense,
    'net_balance', (v_income - v_expense),
    'signups_7d', v_recent
  );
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
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_full_name is null or char_length(btrim(p_full_name)) not between 1 and 120 then
    raise exception 'Name must be between 1 and 120 characters';
  end if;
  if p_workspace_mode is not null and p_workspace_mode not in ('personal', 'business', 'both') then
    raise exception 'Invalid workspace mode';
  end if;
  if p_language is null or p_language not in ('en', 'hi', 'mr', 'hinglish') then raise exception 'Invalid language'; end if;

  update auth.users u
  set raw_user_meta_data = jsonb_set(
    coalesce(u.raw_user_meta_data, '{}'::jsonb), '{full_name}', to_jsonb(btrim(p_full_name)), true
  )
  where u.id = p_user_id;
  if not found then raise exception 'User not found'; end if;

  update public.profiles p
  set workspace_mode = p_workspace_mode, language = p_language, updated_at = now()
  where p.user_id = p_user_id;
end;
$$;

create or replace function public.admin_update_user_role_safe(
  p_user_id uuid,
  p_full_name text,
  p_workspace_mode text,
  p_language text,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_role is null or p_role not in ('user', 'admin') then raise exception 'Invalid role'; end if;
  if p_user_id = (select auth.uid()) and p_role <> 'admin' then
    raise exception 'You cannot remove your own admin role';
  end if;
  if p_full_name is null or char_length(btrim(p_full_name)) not between 1 and 120 then
    raise exception 'Name must be between 1 and 120 characters';
  end if;
  if p_workspace_mode is not null and p_workspace_mode not in ('personal', 'business', 'both') then
    raise exception 'Invalid workspace mode';
  end if;
  if p_language is null or p_language not in ('en', 'hi', 'mr', 'hinglish') then raise exception 'Invalid language'; end if;

  update auth.users u
  set raw_user_meta_data = jsonb_set(
    coalesce(u.raw_user_meta_data, '{}'::jsonb), '{full_name}', to_jsonb(btrim(p_full_name)), true
  )
  where u.id = p_user_id;
  if not found then raise exception 'User not found'; end if;

  update public.profiles p
  set workspace_mode = p_workspace_mode,
      language = p_language,
      role = p_role,
      updated_at = now()
  where p.user_id = p_user_id;
end;
$$;

-- Keep old name as compatible wrapper.
create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_email text;
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_user_id = (select auth.uid()) then raise exception 'You cannot delete the active admin account'; end if;
  select u.email::text into v_email from auth.users u where u.id = p_user_id;
  if v_email is null then raise exception 'User not found'; end if;
  delete from auth.users u where u.id = p_user_id;
end;
$$;

create or replace function public.admin_delete_user_target(p_user_id uuid, p_confirm_email text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_email text;
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_user_id = (select auth.uid()) then raise exception 'You cannot delete the active admin account'; end if;
  select u.email::text into v_email from auth.users u where u.id = p_user_id;
  if v_email is null then raise exception 'User not found'; end if;
  if lower(btrim(coalesce(p_confirm_email, ''))) <> lower(btrim(v_email)) then
    raise exception 'Confirmation email does not match';
  end if;
  delete from auth.users u where u.id = p_user_id;
end;
$$;

create or replace function public.admin_user_impact(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_entries bigint;
  v_businesses bigint;
  v_customers bigint;
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select count(*) into v_entries from public.financial_entries fe where fe.user_id = p_user_id;
  select count(*) into v_businesses from public.businesses b where b.owner_id = p_user_id;
  select count(*) into v_customers from public.customers c where c.user_id = p_user_id;
  return jsonb_build_object(
    'entries', v_entries,
    'businesses', v_businesses,
    'customers', v_customers
  );
end;
$$;

create or replace function public.admin_update_business(p_business_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'Business name must be between 1 and 120 characters';
  end if;
  update public.businesses b
  set name = btrim(p_name)
  where b.id = p_business_id;
  if not found then raise exception 'Business not found'; end if;
end;
$$;

create or replace function public.admin_delete_business(p_business_id uuid, p_confirm_name text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_name text;
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select b.name into v_name from public.businesses b where b.id = p_business_id;
  if v_name is null then raise exception 'Business not found'; end if;
  if btrim(coalesce(p_confirm_name, '')) <> btrim(v_name) then
    raise exception 'Confirmation name does not match';
  end if;
  delete from public.businesses b where b.id = p_business_id;
end;
$$;

create or replace function public.admin_business_impact(p_business_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_customers bigint;
  v_invoices bigint;
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select count(*) into v_customers from public.customers c where c.business_id = p_business_id;
  select count(*) into v_invoices from public.invoices i where i.business_id = p_business_id;
  return jsonb_build_object('customers', v_customers, 'invoices', v_invoices);
end;
$$;

create or replace function public.admin_update_customer(
  p_customer_id uuid,
  p_name text,
  p_phone text,
  p_email text,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'Customer name must be between 1 and 120 characters';
  end if;
  update public.customers c
  set name = btrim(p_name),
      phone = nullif(btrim(coalesce(p_phone, '')), ''),
      email = nullif(btrim(coalesce(p_email, '')), ''),
      notes = nullif(btrim(coalesce(p_notes, '')), ''),
      updated_at = now()
  where c.id = p_customer_id;
  if not found then raise exception 'Customer not found'; end if;
end;
$$;

create or replace function public.admin_delete_customer(p_customer_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.customers c where c.id = p_customer_id;
  if not found then raise exception 'Customer not found'; end if;
end;
$$;

create or replace function public.admin_update_entry(
  p_entry_id uuid,
  p_description text,
  p_amount numeric,
  p_entry_type text,
  p_occurred_on date,
  p_category text,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_description is null or char_length(btrim(p_description)) < 1 then raise exception 'Description is required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be greater than zero'; end if;
  if p_entry_type not in ('income', 'expense') then raise exception 'Invalid entry type'; end if;
  if p_occurred_on is null then raise exception 'Date is required'; end if;

  update public.financial_entries fe
  set description = btrim(p_description),
      amount = p_amount,
      entry_type = p_entry_type,
      occurred_on = p_occurred_on,
      category = nullif(btrim(coalesce(p_category, '')), ''),
      note = nullif(btrim(coalesce(p_note, '')), '')
  where fe.id = p_entry_id;
  if not found then raise exception 'Entry not found'; end if;
end;
$$;

create or replace function public.admin_delete_entry(p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.financial_entries fe where fe.id = p_entry_id;
  if not found then raise exception 'Entry not found'; end if;
end;
$$;

create or replace function public.admin_list_businesses(p_limit integer default 500, p_offset integer default 0)
returns table (
  id uuid,
  name text,
  owner_id uuid,
  owner_email text,
  customer_count bigint,
  invoice_count bigint,
  total_sales numeric,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
  select
    b.id,
    b.name::text,
    b.owner_id,
    u.email::text as owner_email,
    coalesce(c.cnt, 0)::bigint as customer_count,
    coalesce(i.cnt, 0)::bigint as invoice_count,
    coalesce(i.total_sales, 0)::numeric as total_sales,
    b.created_at
  from public.businesses b
  left join auth.users u on u.id = b.owner_id
  left join (select business_id, count(*)::bigint as cnt from public.customers group by business_id) c on c.business_id = b.id
  left join (select business_id, count(*)::bigint as cnt, coalesce(sum(total),0)::numeric as total_sales from public.invoices group by business_id) i on i.business_id = b.id
  order by b.created_at desc
  limit greatest(1, least(coalesce(p_limit, 500), 500))
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.admin_list_customers(p_limit integer default 500, p_offset integer default 0)
returns table (
  id uuid,
  name text,
  phone text,
  email text,
  notes text,
  business_id uuid,
  business_name text,
  owner_email text,
  outstanding_balance numeric,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
  select
    c.id,
    c.name::text,
    c.phone::text,
    c.email::text,
    c.notes::text,
    c.business_id,
    b.name::text as business_name,
    u.email::text as owner_email,
    coalesce(inv.outstanding, 0)::numeric as outstanding_balance,
    c.created_at
  from public.customers c
  left join public.businesses b on b.id = c.business_id
  left join auth.users u on u.id = c.user_id
  left join (
    select customer_id,
      coalesce(sum(case when status in ('sent','overdue','draft') then total else 0 end), 0)::numeric as outstanding
    from public.invoices
    group by customer_id
  ) inv on inv.customer_id = c.id
  order by c.created_at desc
  limit greatest(1, least(coalesce(p_limit, 500), 500))
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

drop function if exists public.admin_list_entries(integer, integer);
drop function if exists public.admin_list_entries(integer, integer, uuid);
create or replace function public.admin_list_entries(p_limit integer default 500, p_offset integer default 0, p_user_id uuid default null)
returns table (
  id uuid,
  user_id uuid,
  owner_email text,
  owner_name text,
  entry_type text,
  amount numeric,
  category text,
  note text,
  description text,
  occurred_on date,
  created_at timestamptz,
  business_id uuid,
  business_name text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
  select
    e.id,
    e.user_id,
    u.email::text as owner_email,
    nullif(u.raw_user_meta_data ->> 'full_name','')::text as owner_name,
    e.entry_type::text,
    e.amount,
    e.category::text,
    e.note::text,
    e.description::text,
    e.occurred_on,
    e.created_at,
    e.business_id,
    b.name::text as business_name
  from public.financial_entries e
  left join auth.users u on u.id = e.user_id
  left join public.businesses b on b.id = e.business_id
  where p_user_id is null or e.user_id = p_user_id
  order by e.occurred_on desc, e.created_at desc
  limit greatest(1, least(coalesce(p_limit, 500), 500))
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.admin_list_invoices(p_limit integer default 500, p_offset integer default 0)
returns table (
  id uuid,
  business_id uuid,
  business_name text,
  owner_email text,
  customer_id uuid,
  customer_name text,
  invoice_number text,
  title text,
  status text,
  total numeric,
  subtotal numeric,
  issue_date date,
  due_date date,
  notes text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
  select
    i.id,
    i.business_id,
    b.name::text as business_name,
    u.email::text as owner_email,
    i.customer_id,
    c.name::text as customer_name,
    i.invoice_number::text,
    i.title::text,
    i.status::text,
    coalesce(i.total, 0)::numeric as total,
    coalesce(i.subtotal, 0)::numeric as subtotal,
    i.issue_date,
    i.due_date,
    i.notes::text,
    i.created_at
  from public.invoices i
  left join public.businesses b on b.id = i.business_id
  left join auth.users u on u.id = i.user_id
  left join public.customers c on c.id = i.customer_id
  order by i.created_at desc
  limit greatest(1, least(coalesce(p_limit, 500), 500))
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.admin_update_invoice(
  p_invoice_id uuid,
  p_invoice_number text,
  p_title text,
  p_status text,
  p_issue_date date,
  p_due_date date,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_invoice_number is null or char_length(btrim(p_invoice_number)) < 1 then raise exception 'Invoice number is required'; end if;
  if p_title is null or char_length(btrim(p_title)) < 1 then raise exception 'Title is required'; end if;
  if p_status is null or p_status not in ('draft', 'sent', 'paid', 'overdue', 'cancelled') then raise exception 'Invalid status'; end if;
  if p_issue_date is null then raise exception 'Issue date is required'; end if;

  update public.invoices inv
  set invoice_number = btrim(p_invoice_number),
      title = btrim(p_title),
      status = p_status,
      issue_date = p_issue_date,
      due_date = p_due_date,
      notes = nullif(btrim(coalesce(p_notes, '')), ''),
      updated_at = now()
  where inv.id = p_invoice_id;
  if not found then raise exception 'Invoice not found'; end if;
end;
$$;

create or replace function public.admin_delete_invoice(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  #variable_conflict use_column
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.invoices inv where inv.id = p_invoice_id;
  if not found then raise exception 'Invoice not found'; end if;
end;
$$;


revoke all on function public.admin_list_users(integer, integer) from public, anon;
revoke all on function public.admin_overview_stats() from public, anon;
revoke all on function public.admin_update_user(uuid, text, text, text) from public, anon;
revoke all on function public.admin_update_user_role_safe(uuid, text, text, text, text) from public, anon;
revoke all on function public.admin_delete_user(uuid) from public, anon;
revoke all on function public.admin_delete_user_target(uuid, text) from public, anon;
revoke all on function public.admin_user_impact(uuid) from public, anon;
revoke all on function public.admin_update_business(uuid, text) from public, anon;
revoke all on function public.admin_delete_business(uuid, text) from public, anon;
revoke all on function public.admin_business_impact(uuid) from public, anon;
revoke all on function public.admin_update_customer(uuid, text, text, text, text) from public, anon;
revoke all on function public.admin_delete_customer(uuid) from public, anon;
revoke all on function public.admin_update_entry(uuid, text, numeric, text, date, text, text) from public, anon;
revoke all on function public.admin_delete_entry(uuid) from public, anon;
revoke all on function public.admin_list_businesses(integer, integer) from public, anon;
revoke all on function public.admin_list_customers(integer, integer) from public, anon;
revoke all on function public.admin_list_entries(integer, integer, uuid) from public, anon;
revoke all on function public.admin_list_invoices(integer, integer) from public, anon;
revoke all on function public.admin_update_invoice(uuid, text, text, text, date, date, text) from public, anon;
revoke all on function public.admin_delete_invoice(uuid) from public, anon;

grant execute on function public.admin_list_users(integer, integer) to authenticated;
grant execute on function public.admin_overview_stats() to authenticated;
grant execute on function public.admin_update_user(uuid, text, text, text) to authenticated;
grant execute on function public.admin_update_user_role_safe(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.admin_delete_user_target(uuid, text) to authenticated;
grant execute on function public.admin_user_impact(uuid) to authenticated;
grant execute on function public.admin_update_business(uuid, text) to authenticated;
grant execute on function public.admin_delete_business(uuid, text) to authenticated;
grant execute on function public.admin_business_impact(uuid) to authenticated;
grant execute on function public.admin_update_customer(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_delete_customer(uuid) to authenticated;
grant execute on function public.admin_update_entry(uuid, text, numeric, text, date, text, text) to authenticated;
grant execute on function public.admin_delete_entry(uuid) to authenticated;
grant execute on function public.admin_list_businesses(integer, integer) to authenticated;
grant execute on function public.admin_list_customers(integer, integer) to authenticated;
grant execute on function public.admin_list_entries(integer, integer, uuid) to authenticated;
grant execute on function public.admin_list_invoices(integer, integer) to authenticated;
grant execute on function public.admin_update_invoice(uuid, text, text, text, date, date, text) to authenticated;
grant execute on function public.admin_delete_invoice(uuid) to authenticated;

commit;


