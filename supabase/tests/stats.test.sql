begin;
update settings set value = 'false'::jsonb where key = 'admin_pin_is_default'; -- PIN lalai disekat (0006); ujian ini bukan tentang PIN
select plan(9);
select test_seed_class();
insert into students(id, name, class_id, gender, race) values
  ('00000000-0000-0000-0000-0000000000b1','DAUD','00000000-0000-0000-0000-0000000000c2','L','Melayu'),
  ('00000000-0000-0000-0000-0000000000b2','EVA','00000000-0000-0000-0000-0000000000c2','P','Lain-lain'),
  ('00000000-0000-0000-0000-0000000000b3','FARID','00000000-0000-0000-0000-0000000000c2','L','Melayu');
-- 5 hari bekerja terakhir; d3 = cuti
create temp table dd as
  select row_number() over (order by x) as i, x::date as d
    from (select x from generate_series(today_my() - 13, today_my(), interval '1 day') x
           where extract(isodow from x) between 1 and 5 order by x desc limit 5) y;
grant select on dd to authenticated;
insert into holidays select d, 'Cuti ujian' from dd where i = 3;
-- FARID pindah ke 2A mulai d4
update student_classes set valid_to = (select d from dd where i=4) - 1 where student_id='00000000-0000-0000-0000-0000000000b3';
insert into student_classes values ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-0000000000c1',(select d from dd where i=4), null);
update students set class_id='00000000-0000-0000-0000-0000000000c1' where id='00000000-0000-0000-0000-0000000000b3';
insert into class_days(class_id, date, source) select c, d, 'app' from dd, unnest(array['00000000-0000-0000-0000-0000000000c1'::uuid,'00000000-0000-0000-0000-0000000000c2']) c where i <> 3;
insert into absences(student_id, date, class_id, reason) select '00000000-0000-0000-0000-0000000000a1', d, '00000000-0000-0000-0000-0000000000c1', 'Tanpa sebab' from dd where i in (2,4,5);
insert into absences(student_id, date, class_id, reason) select '00000000-0000-0000-0000-0000000000a2', d, '00000000-0000-0000-0000-0000000000c1', 'Sakit' from dd where i in (4,5);
select test_login('sekolah@ehadir.local');
create temp table s as select stats_attendance((select min(d) from dd), (select max(d) from dd), 'tingkatan', '2') as j;
select is((select (j->>'school_days')::int from s), 4, 'hari cuti tidak dikira');
select is((select (j->>'avg_present_pct')::numeric from s), 79.2, '19/24 = 79.2%');
select is((select jsonb_array_length(j->'bars') from s), 2, '2 bar kelas');
select is((select (b->>'pct')::numeric from s, jsonb_array_elements(j->'bars') b where b->>'label'='2A'), 64.3, '2A 9/14 (pindah kelas ikut tarikh)');
select is((select (b->>'pct')::numeric from s, jsonb_array_elements(j->'bars') b where b->>'label'='2B'), 100.0, '2B 10/10');
select results_eq($$select class_name, total, l, p, melayu, cina, india, lain from stats_students(2::smallint)$$,
  $$values ('2A'::text, 4, 3, 1, 2, 1, 1, 0), ('2B', 2, 1, 1, 1, 0, 0, 1)$$, 'bilangan murid ikut jantina & kaum');
create temp table tk as select admin_login('123456') tok;
select results_eq($$select name, consecutive from admin_attention_list((select tok from tk))$$, $$values ('ALI'::text, 3)$$, 'ALI 3 berturut (merentas cuti); BALA (Sakit) tidak');
select is((select count(*)::int from admin_absent_list((select tok from tk), (select d from dd where i=5))), 2, 'senarai tidak hadir hari ini');
select is((select jsonb_array_length(stats_attendance((select min(d) from dd), (select max(d) from dd), 'kelas', '2A')->'bars')), 4, 'skop kelas: bar ikut hari');
select test_logout();
select * from finish();
rollback;
