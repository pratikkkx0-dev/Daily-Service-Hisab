create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (name ~ '[^[:space:]]' and char_length(name) <= 120),
  created_at timestamptz not null default now()
);

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'accountant', 'staff', 'viewer')),
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

alter table public.financial_entries add column business_id uuid references public.businesses (id) on delete cascade;
alter table public.customers add column business_id uuid references public.businesses (id) on delete cascade;
alter table public.products add column business_id uuid references public.businesses (id) on delete cascade;
alter table public.invoices add column business_id uuid references public.businesses (id) on delete cascade;

create index business_members_user_idx on public.business_members (user_id, business_id);
create index financial_entries_business_date_idx on public.financial_entries (business_id, occurred_on desc);
create index customers_business_created_idx on public.customers (business_id, created_at desc);
create index products_business_created_idx on public.products (business_id, created_at desc);
create index invoices_business_date_idx on public.invoices (business_id, issue_date desc);

create or replace function public.is_business_member(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.business_members
    where business_id = target_business_id and user_id = (select auth.uid())
  );
$$;

create or replace function public.has_business_role(target_business_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.business_members
    where business_id = target_business_id
      and user_id = (select auth.uid())
      and role = any(allowed_roles)
  );
$$;

create or replace function public.create_business(business_name text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare new_business_id uuid;
begin
  if business_name is null or btrim(business_name) = '' then raise exception 'Business name is required'; end if;
  insert into public.businesses (owner_id, name) values ((select auth.uid()), btrim(business_name)) returning id into new_business_id;
  insert into public.business_members (business_id, user_id, role) values (new_business_id, (select auth.uid()), 'owner');
  return new_business_id;
end;
$$;

create or replace function public.add_business_member_by_email(p_business_id uuid, p_email text, p_role text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare target_user_id uuid;
begin
  if not public.has_business_role(p_business_id, array['owner', 'admin']) then raise exception 'Not allowed'; end if;
  if p_role not in ('admin', 'accountant', 'staff', 'viewer') then raise exception 'Invalid role'; end if;
  select id into target_user_id from auth.users where lower(email) = lower(btrim(p_email));
  if target_user_id is null then raise exception 'User account not found'; end if;
  insert into public.business_members (business_id, user_id, role) values (p_business_id, target_user_id, p_role)
    on conflict (business_id, user_id) do update set role = excluded.role
      where public.business_members.role <> 'owner';
  if not found then raise exception 'The owner role cannot be changed'; end if;
  return target_user_id;
end;
$$;

create or replace function public.get_business_members(p_business_id uuid)
returns table (id uuid, user_id uuid, email text, role text, created_at timestamptz)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select bm.id, bm.user_id, u.email, bm.role, bm.created_at
  from public.business_members bm join auth.users u on u.id = bm.user_id
  where bm.business_id = p_business_id and public.is_business_member(p_business_id)
  order by bm.created_at;
$$;

create or replace function public.update_business_member_role(p_business_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.has_business_role(p_business_id, array['owner', 'admin']) then raise exception 'Not allowed'; end if;
  if p_role not in ('admin', 'accountant', 'staff', 'viewer') then raise exception 'Invalid role'; end if;
  update public.business_members set role = p_role where business_id = p_business_id and user_id = p_user_id and role <> 'owner';
end;
$$;

create or replace function public.remove_business_member(p_business_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.has_business_role(p_business_id, array['owner', 'admin']) then raise exception 'Not allowed'; end if;
  delete from public.business_members where business_id = p_business_id and user_id = p_user_id and role <> 'owner';
end;
$$;

grant execute on function public.create_business(text) to authenticated;
grant execute on function public.add_business_member_by_email(uuid, text, text) to authenticated;
grant execute on function public.get_business_members(uuid) to authenticated;
grant execute on function public.update_business_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_business_member(uuid, uuid) to authenticated;
revoke execute on function public.create_business(text) from public, anon;
revoke execute on function public.add_business_member_by_email(uuid, text, text) from public, anon;
revoke execute on function public.get_business_members(uuid) from public, anon;
revoke execute on function public.update_business_member_role(uuid, uuid, text) from public, anon;
revoke execute on function public.remove_business_member(uuid, uuid) from public, anon;
revoke execute on function public.is_business_member(uuid) from public, anon;
revoke execute on function public.has_business_role(uuid, text[]) from public, anon;
grant execute on function public.is_business_member(uuid) to authenticated;
grant execute on function public.has_business_role(uuid, text[]) to authenticated;

create or replace function public.prevent_business_record_scope_change()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.user_id is distinct from old.user_id or new.business_id is distinct from old.business_id then
    raise exception 'Record ownership and business scope cannot be changed';
  end if;
  return new;
end;
$$;

create trigger financial_entries_scope_immutable before update on public.financial_entries
  for each row execute function public.prevent_business_record_scope_change();
create trigger customers_scope_immutable before update on public.customers
  for each row execute function public.prevent_business_record_scope_change();
create trigger products_scope_immutable before update on public.products
  for each row execute function public.prevent_business_record_scope_change();
create trigger invoices_scope_immutable before update on public.invoices
  for each row execute function public.prevent_business_record_scope_change();
revoke execute on function public.prevent_business_record_scope_change() from public, anon, authenticated;

alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
revoke all on table public.businesses, public.business_members from anon, authenticated;
grant select on table public.businesses, public.business_members to authenticated;

create policy "Business members can read businesses" on public.businesses for select to authenticated
  using (public.is_business_member(id));
create policy "Business owners can update businesses" on public.businesses for update to authenticated
  using (public.has_business_role(id, array['owner', 'admin']))
  with check (public.has_business_role(id, array['owner', 'admin']));
create policy "Business owners can delete businesses" on public.businesses for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Business members can read members" on public.business_members for select to authenticated
  using (public.is_business_member(business_id));

drop policy "Users can read their own financial entries" on public.financial_entries;
drop policy "Users can create their own financial entries" on public.financial_entries;
drop policy "Users can update their own financial entries" on public.financial_entries;
drop policy "Users can delete their own financial entries" on public.financial_entries;
create policy "Users can read allowed financial entries" on public.financial_entries for select to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.is_business_member(business_id)));
create policy "Users can create allowed financial entries" on public.financial_entries for insert to authenticated
  with check (user_id = (select auth.uid()) and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])));
create policy "Users can update allowed financial entries" on public.financial_entries for update to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])))
  with check ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])));
create policy "Users can delete allowed financial entries" on public.financial_entries for delete to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'accountant'])));

drop policy "Users can read their own customers" on public.customers;
drop policy "Users can create their own customers" on public.customers;
drop policy "Users can update their own customers" on public.customers;
drop policy "Users can delete their own customers" on public.customers;
create policy "Users can read allowed customers" on public.customers for select to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.is_business_member(business_id)));
create policy "Users can create allowed customers" on public.customers for insert to authenticated with check (user_id = (select auth.uid()) and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])));
create policy "Users can update allowed customers" on public.customers for update to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff']))) with check ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])));
create policy "Users can delete allowed customers" on public.customers for delete to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin'])));

drop policy "Users can read their own products" on public.products;
drop policy "Users can create their own products" on public.products;
drop policy "Users can update their own products" on public.products;
drop policy "Users can delete their own products" on public.products;
create policy "Users can read allowed products" on public.products for select to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.is_business_member(business_id)));
create policy "Users can create allowed products" on public.products for insert to authenticated with check (user_id = (select auth.uid()) and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])));
create policy "Users can update allowed products" on public.products for update to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff']))) with check ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])));
create policy "Users can delete allowed products" on public.products for delete to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin'])));

drop policy "Users can read their own invoices" on public.invoices;
drop policy "Users can create their own invoices" on public.invoices;
drop policy "Users can update their own invoices" on public.invoices;
drop policy "Users can delete their own invoices" on public.invoices;
create policy "Users can read allowed invoices" on public.invoices for select to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.is_business_member(business_id)));
create policy "Users can create allowed invoices" on public.invoices for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']))
    and (customer_id is null or exists (
      select 1 from public.customers c where c.id = invoices.customer_id
        and (c.business_id = invoices.business_id or (invoices.business_id is null and c.user_id = (select auth.uid())))
    ))
  );
create policy "Users can update allowed invoices" on public.invoices for update to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])))
  with check (
    ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])))
    and (customer_id is null or exists (
      select 1 from public.customers c where c.id = invoices.customer_id
        and (c.business_id = invoices.business_id or (invoices.business_id is null and c.user_id = (select auth.uid())))
    ))
  );
create policy "Users can delete allowed invoices" on public.invoices for delete to authenticated using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin'])));
