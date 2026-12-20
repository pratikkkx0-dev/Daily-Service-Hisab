-- Tighten the business-role migration after its initial local application.

alter function public.is_business_member(uuid) set search_path = pg_catalog, public;
alter function public.has_business_role(uuid, text[]) set search_path = pg_catalog, public;
alter function public.create_business(text) set search_path = pg_catalog, public;
alter function public.get_business_members(uuid) set search_path = pg_catalog, public;
alter function public.update_business_member_role(uuid, uuid, text) set search_path = pg_catalog, public;
alter function public.remove_business_member(uuid, uuid) set search_path = pg_catalog, public;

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
  insert into public.business_members (business_id, user_id, role)
    values (p_business_id, target_user_id, p_role)
    on conflict (business_id, user_id) do update set role = excluded.role
      where public.business_members.role <> 'owner';
  if not found then raise exception 'The owner role cannot be changed'; end if;
  return target_user_id;
end;
$$;

revoke execute on function public.create_business(text) from public, anon;
revoke execute on function public.add_business_member_by_email(uuid, text, text) from public, anon;
revoke execute on function public.get_business_members(uuid) from public, anon;
revoke execute on function public.update_business_member_role(uuid, uuid, text) from public, anon;
revoke execute on function public.remove_business_member(uuid, uuid) from public, anon;
revoke execute on function public.is_business_member(uuid) from public, anon;
revoke execute on function public.has_business_role(uuid, text[]) from public, anon;
grant execute on function public.create_business(text) to authenticated;
grant execute on function public.add_business_member_by_email(uuid, text, text) to authenticated;
grant execute on function public.get_business_members(uuid) to authenticated;
grant execute on function public.update_business_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_business_member(uuid, uuid) to authenticated;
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

drop trigger if exists financial_entries_scope_immutable on public.financial_entries;
drop trigger if exists customers_scope_immutable on public.customers;
drop trigger if exists products_scope_immutable on public.products;
drop trigger if exists invoices_scope_immutable on public.invoices;
create trigger financial_entries_scope_immutable before update on public.financial_entries
  for each row execute function public.prevent_business_record_scope_change();
create trigger customers_scope_immutable before update on public.customers
  for each row execute function public.prevent_business_record_scope_change();
create trigger products_scope_immutable before update on public.products
  for each row execute function public.prevent_business_record_scope_change();
create trigger invoices_scope_immutable before update on public.invoices
  for each row execute function public.prevent_business_record_scope_change();
revoke execute on function public.prevent_business_record_scope_change() from public, anon, authenticated;

drop policy if exists "Users can create allowed financial entries" on public.financial_entries;
create policy "Users can create allowed financial entries" on public.financial_entries for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']))
  );
drop policy if exists "Users can update allowed financial entries" on public.financial_entries;
create policy "Users can update allowed financial entries" on public.financial_entries for update to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])))
  with check ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])));

drop policy if exists "Users can create allowed customers" on public.customers;
create policy "Users can create allowed customers" on public.customers for insert to authenticated
  with check (user_id = (select auth.uid()) and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])));
drop policy if exists "Users can update allowed customers" on public.customers;
create policy "Users can update allowed customers" on public.customers for update to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])))
  with check ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])));

drop policy if exists "Users can create allowed products" on public.products;
create policy "Users can create allowed products" on public.products for insert to authenticated
  with check (user_id = (select auth.uid()) and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff'])));
drop policy if exists "Users can update allowed products" on public.products;
create policy "Users can update allowed products" on public.products for update to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])))
  with check ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])));

drop policy if exists "Users can create allowed invoices" on public.invoices;
create policy "Users can create allowed invoices" on public.invoices for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (business_id is null or public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']))
    and (customer_id is null or exists (
      select 1 from public.customers c where c.id = invoices.customer_id
        and (c.business_id = invoices.business_id or (invoices.business_id is null and c.user_id = (select auth.uid())))
    ))
  );
drop policy if exists "Users can update allowed invoices" on public.invoices;
create policy "Users can update allowed invoices" on public.invoices for update to authenticated
  using ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])))
  with check (
    ((business_id is null and user_id = (select auth.uid())) or (business_id is not null and public.has_business_role(business_id, array['owner', 'admin', 'staff'])))
    and (customer_id is null or exists (
      select 1 from public.customers c where c.id = invoices.customer_id
        and (c.business_id = invoices.business_id or (invoices.business_id is null and c.user_id = (select auth.uid())))
    ))
  );
