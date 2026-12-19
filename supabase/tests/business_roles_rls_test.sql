begin;
select plan(17);

insert into auth.users (id, email)
values
  ('33333333-3333-3333-3333-333333333333', 'business-owner@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'staff@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'viewer@example.test');

select ok((select relrowsecurity from pg_class where oid = 'public.businesses'::regclass), 'businesses RLS is enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.business_members'::regclass), 'business members RLS is enabled');

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select ok(public.create_business('Acme Services') is not null, 'owner can create a business');
select is((select role from public.business_members where business_id = (select id from public.businesses where name = 'Acme Services')), 'owner', 'creator becomes owner');
select lives_ok($$select public.add_business_member_by_email((select id from public.businesses where name = 'Acme Services'), 'staff@example.test', 'staff')$$, 'owner can add an existing user');
select is((select role from public.business_members where user_id = '44444444-4444-4444-4444-444444444444'), 'staff', 'member receives the selected role');
select lives_ok($$insert into public.customers (name, business_id) values ('Shared client', (select id from public.businesses where name = 'Acme Services'))$$, 'owner can create a business customer');
select lives_ok($$insert into public.customers (name) values ('Private client')$$, 'owner can keep personal customers');

set local request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select results_eq($$select name from public.customers$$, array['Shared client'], 'staff can read business data');
select is_empty($$select * from public.customers where name = 'Private client'$$, 'staff cannot read personal data');
select results_eq($$update public.customers set name = 'Updated shared' where name = 'Shared client' returning name$$, array['Updated shared'], 'staff can update business data');

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select lives_ok($$select public.add_business_member_by_email((select id from public.businesses where name = 'Acme Services'), 'viewer@example.test', 'viewer')$$, 'owner can add a viewer');
select ok(public.create_business('Other Services') is not null, 'owner can create a second business');
select lives_ok($$insert into public.customers (name, business_id) values ('Other client', (select id from public.businesses where name = 'Other Services'))$$, 'owner can create data in the second business');

set local request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
select is_empty($$update public.customers set name = 'Viewer update' where name = 'Updated shared' returning id$$, 'viewer cannot update business data');
select is_empty($$delete from public.customers where name = 'Updated shared' returning id$$, 'viewer cannot delete business data');

set local request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select results_eq($$select name from public.customers order by name$$, array['Updated shared'], 'members cannot see another business');

select * from finish();
rollback;
