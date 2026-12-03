begin;
select plan(7);
select test_seed_class();
select test_login('sekolah@ehadir.local');
create temp table tk as select admin_login('123456') tok;
grant select on tk to authenticated;

-- I4: PIN lalai mesti ditukar sebelum fungsi admin lain
select throws_like($$select admin_get_settings((select tok from tk))$$, '%PIN lalai%', 'I4: PIN lalai menyekat fungsi admin');
select ok(admin_status_pin((select tok from tk)), 'I4: semak status PIN dibenarkan');
select ok(admin_change_pin((select tok from tk), '123456', '246810'), 'I4: tukar PIN dibenarkan');
select lives_ok($$select admin_get_settings((select tok from tk))$$, 'I4: selepas tukar, fungsi admin berfungsi');

-- I6: import Excel dua kali tidak menduplikasi murid
create temp table rowsj as select '[{"name":"siti aminah","class_name":"2A","gender":"P","race":"Melayu"},{"name":"Raju","class_name":"2a","gender":"L","race":"India"}]'::jsonb j;
grant select on rowsj to authenticated;
select is(admin_import_students((select tok from tk), (select j from rowsj)), 2, 'I6: import pertama: 2');
select is(admin_import_students((select tok from tk), (select j from rowsj)), 0, 'I6: import semula: 0 (sudah wujud)');
select test_logout();
select is((select count(*)::int from students where name in ('SITI AMINAH','RAJU')), 2, 'I6: tiada pendua');
select * from finish();
rollback;
