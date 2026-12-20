begin;
select plan(25);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'other@example.test');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.financial_entries'::regclass),
  'RLS is enabled'
);
select ok(not has_table_privilege('anon', 'public.financial_entries', 'select'), 'anonymous role cannot read entries');
select ok(not has_table_privilege('anon', 'public.financial_entries', 'insert,update,delete,truncate'), 'anonymous role has no write grants');
select ok(has_table_privilege('authenticated', 'public.financial_entries', 'select'), 'authenticated role can read entries');
select ok(has_table_privilege('authenticated', 'public.financial_entries', 'insert'), 'authenticated role can create entries');
select ok(has_table_privilege('authenticated', 'public.financial_entries', 'update'), 'authenticated role can update entries');
select ok(has_table_privilege('authenticated', 'public.financial_entries', 'delete'), 'authenticated role can delete entries');

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$insert into public.financial_entries (entry_type, description, amount, occurred_on)
    values ('expense', 'Groceries', 125.50, '2026-12-15')
    returning user_id::text$$,
  array['11111111-1111-1111-1111-111111111111'],
  'owner can create an entry assigned to their account'
);
select results_eq(
  $$select entry_mode from public.financial_entries$$,
  array['personal'],
  'new entries default to personal mode'
);
select throws_ok(
  $$insert into public.financial_entries (entry_mode, entry_type, description, amount)
    values ('shared', 'expense', 'Invalid mode', 1)$$,
  '23514',
  null,
  'unsupported entry modes are rejected'
);
select throws_ok(
  $$insert into public.financial_entries (entry_type, description, amount)
    values ('expense', E'\t\n', 1)$$,
  '23514',
  null,
  'whitespace-only descriptions are rejected'
);
select throws_ok(
  $$insert into public.financial_entries (entry_type, description, amount)
    values ('expense', repeat('x', 161), 1)$$,
  '23514',
  null,
  'descriptions longer than 160 characters are rejected'
);
select results_eq(
  $$select description from public.financial_entries$$,
  array['Groceries'],
  'owner can read their entry'
);
select is(
  (select count(*) from public.financial_entries where occurred_on >= '2026-12-15' and occurred_on <= '2026-12-15'),
  1::bigint,
  'date-range report can read the owner entry'
);
select is(
  (select count(*) from public.financial_entries where occurred_on >= '2026-12-01' and occurred_on <= '2026-12-31'),
  1::bigint,
  'monthly report can read the owner entry'
);
select results_eq(
  $$update public.financial_entries set description = 'Updated groceries'
    returning description$$,
  array['Updated groceries'],
  'owner can update their entry'
);
select throws_ok(
  $$update public.financial_entries set user_id = '22222222-2222-2222-2222-222222222222'$$,
  'P0001',
  'Record ownership and business scope cannot be changed',
  'owner cannot reassign an entry to another account'
);
select results_eq(
  $$select description from public.financial_entries$$,
  array['Updated groceries'],
  'rejected ownership change leaves the owner entry unchanged'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is_empty(
  $$select * from public.financial_entries$$,
  'another user cannot read the owner entry'
);
select throws_ok(
  $$insert into public.financial_entries (user_id, entry_type, description, amount)
    values ('11111111-1111-1111-1111-111111111111', 'expense', 'Spoofed', 1)$$,
  '42501',
  null,
  'another user cannot create an entry for the owner'
);
select is_empty(
  $$update public.financial_entries set description = 'Stolen' returning id$$,
  'another user cannot update the owner entry'
);
select is_empty(
  $$delete from public.financial_entries returning id$$,
  'another user cannot delete the owner entry'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select description from public.financial_entries$$,
  array['Updated groceries'],
  'denied cross-account writes leave the owner entry unchanged'
);
select results_eq(
  $$delete from public.financial_entries returning description$$,
  array['Updated groceries'],
  'owner can delete their entry'
);

set local role anon;
select throws_ok(
  $$select * from public.financial_entries$$,
  '42501',
  null,
  'anonymous role cannot read financial entries'
);

select * from finish();
rollback;
