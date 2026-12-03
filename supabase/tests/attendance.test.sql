begin;
select plan(13);
select test_seed_class();
create temp table d as select test_weekday_on_or_before(today_my()) as d0,
  test_weekday_on_or_before(today_my() - 8) as dold,
  (select x::date from generate_series(today_my(), today_my()+6, interval '1 day') x where extract(isodow from x)=6 limit 1) as sat;
grant select on d to authenticated;
select test_login('sekolah@ehadir.local');

select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', (select d0 from d),
  '[{"student_id":"00000000-0000-0000-0000-0000000000a1","reason":"Sakit"},{"student_id":"00000000-0000-0000-0000-0000000000a2","reason":null}]',
  now() - interval '10 minutes', 'app'))->>'status', 'saved', 'hantar pertama saved');
select results_eq($$select absent, taken, total from class_overview((select d0 from d)) where name='2A'$$, $$values (2, true, 3)$$, 'overview 2 tidak hadir');

select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', (select d0 from d),
  '[{"student_id":"00000000-0000-0000-0000-0000000000a1","reason":"Sakit"}]', now() - interval '5 minutes', 'app'))->>'status', 'saved', 'hantar semula saved');
select results_eq($$select absent from class_overview((select d0 from d)) where name='2A'$$, $$values (1)$$, 'overview 1 tidak hadir');
select test_logout();
select is((select count(*)::int from change_log where action='mark'), 3, 'log: 2 tanda awal + 1 perubahan');
select test_login('sekolah@ehadir.local');

select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', (select d0 from d), '[]', now() - interval '1 hour', 'offline'))->>'status', 'stale', 'penghantaran lama = stale');
select results_eq($$select absent from class_overview((select d0 from d)) where name='2A'$$, $$values (1)$$, 'stale tidak ubah data');

select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', (select sat from d), '[]', now(), 'app'))->>'status', 'holiday', 'Sabtu = holiday');
select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', today_my() + 7, '[]', now(), 'app'))->>'status', 'future', 'esok = future');
select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', (select dold from d), '[]', now(), 'app'))->>'status', 'locked', '8+ hari lalu tanpa token = locked');
select is(today_my(timestamptz '2026-12-02 23:30:00+00'), date '2026-12-03', '23:30 UTC = esok MYT');
select results_eq($$select name, absent, reason from class_roster('00000000-0000-0000-0000-0000000000c1', (select d0 from d)) order by name$$,
  $$values ('ALI'::text, true, 'Sakit'::text), ('BALA', false, null), ('CHONG', false, null)$$, 'roster');
select test_logout();
select test_login('orang@lain.com');
select throws_ok($$select class_overview(today_my())$$, '42501', 'bukan akaun sekolah', 'emel lain ditolak');
select test_logout();
select * from finish();
rollback;
