begin;
select plan(20);
select test_seed_class();
insert into auth.users(email, encrypted_password) values ('sekolah@ehadir.local', 'x');
insert into classes(form, name, sort, is_dummy) values (5, '5Z', 9, true);
insert into students(name, class_id, gender, race, is_dummy) select 'DUMMY', id, 'L', 'Melayu', true from classes where name='5Z';
select test_login('sekolah@ehadir.local');

select is(admin_login('000000'), null, 'PIN salah = null');
create temp table t as select admin_login('123456') as tok;
select isnt((select tok from t), null, 'PIN betul = token');
select ok((select (admin_status_pin((select tok from t)))), 'PIN masih lalai ditanda');
select ok(admin_change_pin((select tok from t), '123456', '246810'), 'tukar PIN');
select is(admin_login('123456'), null, 'PIN lama tidak sah lagi');
select is(admin_set_school_password((select tok from t), 'pendek7'), false, 'kata laluan 7 aksara ditolak');
select ok(admin_set_school_password((select tok from t), 'panjang88'), 'kata laluan 8 aksara diterima');

select is(admin_import_students((select tok from t), '[{"name":"DAUD","class_name":"2A","gender":"L","race":"Melayu"},{"name":"EVA","class_name":"2B","gender":"P","race":"Lain-lain"}]'), 2, 'import 2 murid');
select throws_ok($$select admin_import_students((select tok from t), '[{"name":"X","class_name":"9Z","gender":"L","race":"Melayu"}]')$$, 'P0001', null, 'kelas tidak wujud ditolak');

-- rekod lama ALI di 2A, kemudian pindah ke 2B
select submit_class_day('00000000-0000-0000-0000-0000000000c1', test_weekday_on_or_before(today_my()-1), '[{"student_id":"00000000-0000-0000-0000-0000000000a1","reason":"Sakit"}]', now(), 'app');
select admin_move_student((select tok from t), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c2');
select is((select count(*)::int from class_roster('00000000-0000-0000-0000-0000000000c2', today_my()) where name='ALI'), 1, 'ALI kini dalam 2B');
select is((select count(*)::int from class_roster('00000000-0000-0000-0000-0000000000c1', test_weekday_on_or_before(today_my()-1)) where name='ALI' and absent), 1, 'rekod lama ALI kekal pada 2A');

select admin_deactivate_student((select tok from t), '00000000-0000-0000-0000-0000000000a3');
select is((select count(*)::int from class_roster('00000000-0000-0000-0000-0000000000c1', today_my()) where name='CHONG'), 0, 'murid nyahaktif tiada dalam roster');

select is(admin_delete_dummy((select tok from t)), 1, 'padam dummy (1 murid)');
select test_logout();
select is((select count(*)::int from classes where is_dummy) + (select count(*)::int from students where is_dummy), 0, 'tiada dummy tinggal');
select is((select count(*)::int from students where not is_dummy), 5, 'data sebenar kekal');
select test_login('sekolah@ehadir.local');

select throws_ok($$select admin_set_setting((select tok from t), 'school_email', '"x@y"')$$, 'P0001', null, 'school_email tidak boleh diubah');
select lives_ok($$select admin_set_setting((select tok from t), 'school_name', '"SMK Contoh"')$$, 'nama sekolah boleh diubah');
select is(get_branding()->>'school_name', 'SMK Contoh', 'branding');
select is((submit_class_day('00000000-0000-0000-0000-0000000000c2', test_weekday_on_or_before(today_my()-20), '[]', now(), 'app', (select tok from t)))->>'status', 'saved', 'isi tarikh lepas dengan token');
select throws_ok($$select admin_search_students('00000000-0000-0000-0000-000000000000', 'ali')$$, '42501', 'token admin tidak sah', 'token palsu ditolak');
select test_logout();
select * from finish();
rollback;
