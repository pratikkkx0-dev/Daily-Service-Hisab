alter table public.financial_entries
  add column entry_mode text not null default 'personal'
  check (entry_mode in ('personal', 'business'));