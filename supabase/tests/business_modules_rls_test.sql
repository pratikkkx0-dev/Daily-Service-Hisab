begin;
select plan(18);

insert into auth.users (id, email)
values
  ('33333333-3333-3333-3333-333333333333', 'business-owner@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'business-other@example.test');

select ok((select relrowsecurity from pg_class where oid = 'public.customers'::regclass), 'customer RLS is enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.products'::regclass), 'product RLS is enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.invoices'::regclass), 'invoice RLS is enabled');
select ok(not has_table_privilege('anon', 'public.customers', 'select'), 'anonymous role cannot read customers');
select ok(has_table_privilege('authenticated', 'public.customers', 'select'), 'authenticated role can read customers');
select ok(has_table_privilege('authenticated', 'public.products', 'insert'), 'authenticated role can create products');
select ok(has_table_privilege('authenticated', 'public.invoices', 'delete'), 'authenticated role can delete invoices');

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select results_eq(
  $$insert into public.customers (id, name, phone) values ('55555555-5555-5555-5555-555555555555', 'Asha Services', '9999999999') returning name$$,
  array['Asha Services'],
  'owner can create a customer'
);
select results_eq(
  $$insert into public.products (name, price) values ('Monthly service', 1200) returning name$$,
  array['Monthly service'],
  'owner can create a product'
);
select results_eq(
  $$insert into public.invoices (customer_id, invoice_number, title, items, subtotal, total, due_date)
    values ('55555555-5555-5555-5555-555555555555', 'INV-1', 'Monthly service', '[{"description":"Monthly service","quantity":1,"unit_price":1200}]'::jsonb, 1200, 1200, current_date)
    returning invoice_number$$,
  array['INV-1'],
  'owner can create an invoice for their customer'
);

set local request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select is_empty($$select * from public.customers$$, 'other user cannot read customers');
select is_empty($$select * from public.products$$, 'other user cannot read products');
select is_empty($$select * from public.invoices$$, 'other user cannot read invoices');
select throws_ok(
  $$insert into public.invoices (customer_id, invoice_number, title, subtotal, total)
    values ('55555555-5555-5555-5555-555555555555', 'INV-SPOOF', 'Spoofed', 1, 1)$$,
  '42501', null,
  'other user cannot attach an invoice to another user customer'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select results_eq($$update public.customers set notes = 'Updated' returning notes$$, array['Updated'], 'owner can update a customer');
select results_eq($$delete from public.invoices returning invoice_number$$, array['INV-1'], 'owner can delete an invoice');
select results_eq($$delete from public.products returning name$$, array['Monthly service'], 'owner can delete a product');
select results_eq($$delete from public.customers returning name$$, array['Asha Services'], 'owner can delete a customer');

select * from finish();
rollback;
