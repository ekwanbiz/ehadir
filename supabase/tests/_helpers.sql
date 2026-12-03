-- Tukar ke peranan pengguna dengan emel tertentu (dalam transaksi ujian).
create or replace function test_login(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('email', p_email, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function test_logout() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '', true); end $$;
-- Hari bekerja terkini pada atau sebelum tarikh d (abaikan cuti).
create or replace function test_weekday_on_or_before(d date) returns date language sql as $$
  select max(x)::date from generate_series(d - 6, d, interval '1 day') x where extract(isodow from x) between 1 and 5 $$;
create or replace function test_seed_class() returns void language sql as $$
  insert into classes(id, form, name, sort) values ('00000000-0000-0000-0000-0000000000c1', 2, '2A', 1), ('00000000-0000-0000-0000-0000000000c2', 2, '2B', 2);
  insert into students(id, name, class_id, gender, race) values
    ('00000000-0000-0000-0000-0000000000a1','ALI','00000000-0000-0000-0000-0000000000c1','L','Melayu'),
    ('00000000-0000-0000-0000-0000000000a2','BALA','00000000-0000-0000-0000-0000000000c1','L','India'),
    ('00000000-0000-0000-0000-0000000000a3','CHONG','00000000-0000-0000-0000-0000000000c1','P','Cina');
$$;
