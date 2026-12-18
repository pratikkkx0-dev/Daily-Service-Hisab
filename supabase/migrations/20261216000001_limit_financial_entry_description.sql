alter table public.financial_entries
  add constraint financial_entries_description_length
  check (char_length(description) <= 160);