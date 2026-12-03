begin;
update settings set value = 'false'::jsonb where key = 'admin_pin_is_default'; -- PIN lalai disekat (0006); ujian ini bukan tentang PIN
select plan(10);
select test_seed_class();
create temp table dd as select test_weekday_on_or_before(today_my()-1) d1, test_weekday_on_or_before(test_weekday_on_or_before(today_my()-1)-1) d2;
grant select on dd to authenticated, anon;
select test_login('sekolah@ehadir.local');
create temp table tk as select admin_login('123456') tok;
create temp table sec as select admin_rotate_sync_secret((select tok from tk)) s;
grant select on sec to anon;
select submit_class_day('00000000-0000-0000-0000-0000000000c1', (select d1 from dd), '[{"student_id":"00000000-0000-0000-0000-0000000000a1","reason":"Sakit"}]', now(), 'app');
select test_logout();
set local role anon;
select throws_ok($$select sync_export('salah', current_date - 30, current_date)$$, '42501', 'rahsia sync salah', 'rahsia salah ditolak');
select is(jsonb_array_length(sync_export((select s from sec), current_date - 30, current_date)->'absences'), 1, 'export ada 1 ketidakhadiran');
select is(jsonb_array_length(sync_export((select s from sec), current_date - 30, current_date)->'memberships'), 3, 'export ada keahlian');
select is(sync_import((select s from sec), jsonb_build_array(jsonb_build_object('class_id','00000000-0000-0000-0000-0000000000c1','date',(select d2 from dd),'absent_ids',jsonb_build_array('00000000-0000-0000-0000-0000000000a3')))),
  '{"imported":1,"conflicts":0,"errors":[]}'::jsonb, 'import ke hari kosong');
select is(sync_import((select s from sec), jsonb_build_array(jsonb_build_object('class_id','00000000-0000-0000-0000-0000000000c1','date',(select d1 from dd),'absent_ids',jsonb_build_array('00000000-0000-0000-0000-0000000000a2')))),
  '{"imported":0,"conflicts":2,"errors":[]}'::jsonb, 'beza = 2 konflik (ALI, BALA)');
reset role;
select is((select count(*)::int from absences where date=(select d1 from dd)), 1, 'konflik tidak ubah data');
select is((select source from class_days where date=(select d2 from dd)), 'sheet', 'sumber sheet');
select test_login('sekolah@ehadir.local');
select admin_resolve_conflict((select tok from tk), id, true) from admin_conflicts((select tok from tk));
select test_logout();
select results_eq($$select student_id from absences where date=(select d1 from dd)$$, $$values ('00000000-0000-0000-0000-0000000000a2'::uuid)$$, 'guna Sheet: data ikut Sheet');
set local role anon;
select sync_report((select s from sec), true, 'ok');
reset role;
update settings set value = to_jsonb(now() - interval '27 hours') where key='last_backup_at';
select test_login('sekolah@ehadir.local');
select ok((admin_status((select tok from tk))->>'stale')::boolean, '27 jam = stale');
select is((select count(*)::int from admin_conflicts((select tok from tk))), 0, 'semua konflik selesai');
select test_logout();
select * from finish();
rollback;
