-- Tukar ke peranan pengguna dengan emel tertentu (dalam transaksi ujian).
create or replace function test_login(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('email', p_email, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create or replace function test_logout() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claims', '', true); end $$;
