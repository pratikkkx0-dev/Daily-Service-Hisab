create table public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (name ~ '[^[:space:]]' and char_length(name) <= 120),
  phone text check (phone is null or char_length(phone) <= 30),
  email text check (email is null or char_length(email) <= 180),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customers_user_created_idx on public.customers (user_id, created_at desc);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (name ~ '[^[:space:]]' and char_length(name) <= 120),
  description text check (description is null or char_length(description) <= 500),
  unit text not null default 'service' check (char_length(unit) <= 40),
  price numeric(12, 2) not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_user_active_idx on public.products (user_id, active, created_at desc);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  invoice_number text not null check (invoice_number ~ '[^[:space:]]' and char_length(invoice_number) <= 40),
  title text not null check (title ~ '[^[:space:]]' and char_length(title) <= 160),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  total numeric(12, 2) not null check (total >= 0),
  issue_date date not null default current_date,
  due_date date,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'overdue', 'cancelled')),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date is null or due_date >= issue_date)
);

create index invoices_user_date_idx on public.invoices (user_id, issue_date desc);
create index invoices_user_status_idx on public.invoices (user_id, status);

alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.invoices enable row level security;

revoke all on table public.customers, public.products, public.invoices from anon, authenticated;
grant select, insert, update, delete on table public.customers, public.products, public.invoices to authenticated;

create policy "Users can read their own customers" on public.customers for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own customers" on public.customers for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own customers" on public.customers for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own customers" on public.customers for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own products" on public.products for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own products" on public.products for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own products" on public.products for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own products" on public.products for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own invoices" on public.invoices for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own invoices" on public.invoices for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (customer_id is null or exists (
      select 1 from public.customers c where c.id = customer_id and c.user_id = (select auth.uid())
    ))
  );
create policy "Users can update their own invoices" on public.invoices for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (customer_id is null or exists (
      select 1 from public.customers c where c.id = customer_id and c.user_id = (select auth.uid())
    ))
  );
create policy "Users can delete their own invoices" on public.invoices for delete to authenticated
  using ((select auth.uid()) = user_id);
