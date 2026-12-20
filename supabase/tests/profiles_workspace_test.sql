begin;
select plan(9);

insert into auth.users (id, email)
values
  ('66666666-6666-6666-6666-666666666666', 'workspace-owner@example.test'),
  ('77777777-7777-7777-7777-777777777777', 'workspace-other@example.test');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'profiles has row-level security enabled'
);
select ok(
  exists (select 1 from public.profiles where user_id = '66666666-6666-6666-6666-666666666666'),
  'auth signup trigger creates a profile row'
);
select is(
  (select workspace_mode from public.profiles where user_id = '66666666-6666-6666-6666-666666666666'),
  null::text,
  'a new profile starts without a workspace mode'
);

set local role authenticated;
set local request.jwt.claim.sub = '66666666-6666-6666-6666-666666666666';
select results_eq(
  $$select workspace_mode from public.profiles where user_id = '66666666-6666-6666-6666-666666666666'$$,
  array[null::text],
  'a user can read their own workspace mode'
);
select results_eq(
  $$update public.profiles set workspace_mode = 'both' where user_id = '66666666-6666-6666-6666-666666666666' returning workspace_mode$$,
  array['both'::text],
  'a user can save their workspace mode'
);

set local request.jwt.claim.sub = '77777777-7777-7777-7777-777777777777';
select is_empty(
  $$select * from public.profiles where user_id = '66666666-6666-6666-6666-666666666666'$$,
  'another user cannot read the profile'
);
select is_empty(
  $$update public.profiles set workspace_mode = 'business' where user_id = '66666666-6666-6666-6666-666666666666' returning user_id$$,
  'another user cannot update the profile'
);

set local request.jwt.claim.sub = '66666666-6666-6666-6666-666666666666';
select throws_ok(
  $$update public.profiles set workspace_mode = 'shared' where user_id = '66666666-6666-6666-6666-666666666666'$$,
  '23514', null,
  'only supported workspace modes can be saved'
);

set local role anon;
select throws_ok(
  $$select * from public.profiles$$,
  '42501', null,
  'anonymous users cannot read profiles'
);

select * from finish();
rollback;
