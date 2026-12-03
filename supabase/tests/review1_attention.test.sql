begin;
update settings set value = 'false'::jsonb where key = 'admin_pin_is_default'; -- PIN lalai disekat (0006); ujian ini bukan tentang PIN
select plan(1);
select test_seed_class();
create temp table dd as
  select row_number() over (order by x) i, x::date d from (select x from generate_series(today_my()-13, today_my(), interval '1 day') x
   where extract(isodow from x) between 1 and 5 order by x desc limit 4) y;
insert into class_days(class_id, date, source) select '00000000-0000-0000-0000-0000000000c1', d, 'app' from dd;
insert into absences(student_id, date, class_id, reason) select '00000000-0000-0000-0000-0000000000a1', d, '00000000-0000-0000-0000-0000000000c1', 'Tanpa sebab' from dd where i in (1,3,4);
-- hari ke-2 ditanda dahulu, kemudian diisytihar cuti
insert into holidays select d, 'Cuti mengejut' from dd where i = 2;
select test_login('sekolah@ehadir.local');
create temp table tk as select admin_login('123456') tok;
select is((select consecutive from admin_attention_list((select tok from tk)) where name='ALI'), 3, 'I2: cuti yang diisytihar kemudian tidak memutuskan rangkaian');
select test_logout();
select * from finish();
rollback;
