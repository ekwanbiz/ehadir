begin;
update settings set value = 'false'::jsonb where key = 'admin_pin_is_default'; -- PIN lalai disekat (0006); ujian ini bukan tentang PIN
select plan(2);
select test_login('sekolah@ehadir.local');
select admin_login('000001'); select admin_login('000002'); select admin_login('000003'); select admin_login('000004'); select admin_login('000005');
select throws_ok($$select admin_login('123456')$$, 'P0001', 'cuba lagi selepas 15 minit', 'dikunci selepas 5 cubaan salah');
select test_logout();
update admin_login_attempts set at = now() - interval '16 minutes';
select test_login('sekolah@ehadir.local');
select isnt(admin_login('123456'), null, 'boleh selepas 15 minit');
select test_logout();
select * from finish();
rollback;
