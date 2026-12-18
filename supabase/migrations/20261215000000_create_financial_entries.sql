create table public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_type text not null check (entry_type in ('income', 'expense')),
  description text not null check (description ~ '[^[:space:]]'),
  amount numeric(12, 2) not null check (amount > 0),
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index financial_entries_user_date_idx
  on public.financial_entries (user_id, occurred_on desc);

alter table public.financial_entries enable row level security;
revoke all on table public.financial_entries from anon, authenticated;
grant select, insert, update, delete on table public.financial_entries to authenticated;

create policy "Users can read their own financial entries"
  on public.financial_entries for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own financial entries"
  on public.financial_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own financial entries"
  on public.financial_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own financial entries"
  on public.financial_entries for delete to authenticated
  using ((select auth.uid()) = user_id);