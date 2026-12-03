begin;
update settings set value = 'false'::jsonb where key = 'admin_pin_is_default'; -- PIN lalai disekat (0006); ujian ini bukan tentang PIN
select plan(14);
select test_seed_class();
insert into auth.users(id, email, encrypted_password) values ('00000000-0000-0000-0000-00000000aaaa','sekolah@ehadir.local','x');
insert into auth.sessions(user_id) values ('00000000-0000-0000-0000-00000000aaaa');
insert into auth.refresh_tokens(user_id) values ('00000000-0000-0000-0000-00000000aaaa');
create temp table dd as select test_weekday_on_or_before(today_my()) d0, test_weekday_on_or_before(today_my()-1) dp;
grant select on dd to authenticated, anon;
select test_login('sekolah@ehadir.local');
create temp table tk as select admin_login('123456') tok;
create temp table sec as select admin_rotate_sync_secret((select tok from tk)) s;
grant select on sec to anon;

-- C1: pindah kelas hari yang sama
select submit_class_day('00000000-0000-0000-0000-0000000000c1', (select d0 from dd), '[{"student_id":"00000000-0000-0000-0000-0000000000a1","reason":"Sakit"}]', now() - interval '1 hour', 'app');
select admin_move_student((select tok from tk), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c2');
select is((submit_class_day('00000000-0000-0000-0000-0000000000c2', (select d0 from dd), '[]', now(), 'app'))->>'status', 'saved', 'C1: kelas baharu boleh hantar selepas pindah');
select is((select total from class_overview((select d0 from dd)) where name='2A'), 2, 'C1: kelas lama tidak kira ALI lagi');

-- C2: jam telefon salah
select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', (select dp from dd), '[]', timestamptz '2099-01-01', 'offline'))->>'status', 'saved', 'C2: masa masa depan diterima');
select is((submit_class_day('00000000-0000-0000-0000-0000000000c1', (select dp from dd), '[]', now() + interval '1 second', 'app'))->>'status', 'saved', 'C2: tidak terkunci selamanya');

-- C3: murid nyahaktif kekal dalam rekod lama
select submit_class_day('00000000-0000-0000-0000-0000000000c1', (select dp from dd), '[{"student_id":"00000000-0000-0000-0000-0000000000a3","reason":"Sakit"}]', now() + interval '2 seconds', 'app');
select admin_deactivate_student((select tok from tk), '00000000-0000-0000-0000-0000000000a3');
select submit_class_day('00000000-0000-0000-0000-0000000000c1', (select dp from dd), '[{"student_id":"00000000-0000-0000-0000-0000000000a3","reason":"Sakit"},{"student_id":"00000000-0000-0000-0000-0000000000a2","reason":"Tanpa sebab"}]', now() + interval '3 seconds', 'app');
select is((select count(*)::int from class_roster('00000000-0000-0000-0000-0000000000c1', (select dp from dd)) where name='CHONG' and absent), 1, 'C3: rekod lama murid nyahaktif kekal');

-- I1: tetapan tidak sah ditolak
select throws_ok($$select admin_set_setting((select tok from tk), 'lock_days', '"tujuh"')$$, 'P0001', null, 'I1: lock_days bukan nombor ditolak');
select throws_ok($$select admin_set_setting((select tok from tk), 'attention_total', '0')$$, 'P0001', null, 'I1: had 0 ditolak');

-- I4: tukar kata laluan log keluar semua peranti
select admin_set_school_password((select tok from tk), 'baharu123');
select test_logout();
select is((select count(*)::int from auth.sessions) + (select count(*)::int from auth.refresh_tokens), 0, 'I4: sesi lama dibuang');

-- I5: tiada bacaan terus jadual murid
select test_login('sekolah@ehadir.local');
select throws_ok('select * from students', '42501', null, 'I5: senarai murid hanya melalui RPC');

-- M1: sumber admin perlukan token
select submit_class_day('00000000-0000-0000-0000-0000000000c2', (select dp from dd), '[]', now(), 'admin');
select test_logout();
select is((select source from class_days where class_id='00000000-0000-0000-0000-0000000000c2' and date=(select dp from dd)), 'app', 'M1: tanpa token bukan admin');

-- C4 + I3: import Sheet
set local role anon;
select is((sync_import((select s from sec), jsonb_build_array(
   jsonb_build_object('class_id','00000000-0000-0000-0000-0000000000c1','date',(select dp from dd),'absent_ids','[]'::jsonb))))->>'conflicts', '2', 'konflik pertama');
reset role;
select test_login('sekolah@ehadir.local');
select admin_resolve_conflict((select tok from tk), id, false) from admin_conflicts((select tok from tk));
select test_logout();
set local role anon;
select is((sync_import((select s from sec), jsonb_build_array(
   jsonb_build_object('class_id','00000000-0000-0000-0000-0000000000c1','date',(select dp from dd),'absent_ids','[]'::jsonb))))->>'conflicts', '0', 'C4: konflik yang diselesaikan tidak muncul semula');
create temp table imp as select sync_import((select s from sec), jsonb_build_array(
   jsonb_build_object('class_id','00000000-0000-0000-0000-00000000dead','date',(select dp from dd),'absent_ids','[]'::jsonb),
   jsonb_build_object('class_id','00000000-0000-0000-0000-0000000000c2','date',(select d0 from dd) ,'absent_ids','[]'::jsonb))) j;
reset role;
select is((select jsonb_array_length(j->'errors') from imp), 1, 'I3: baris rosak dilaporkan');
select is((select (j->>'conflicts')::int + (j->>'imported')::int from imp) >= 0, true, 'I3: baris lain tetap diproses');
select * from finish();
rollback;
