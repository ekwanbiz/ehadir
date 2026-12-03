-- Pembetulan semakan akhir.

-- I4: PIN lalai (123456) awam dalam repo. Semua fungsi admin disekat sehingga PIN ditukar,
-- kecuali semak status PIN, tukar PIN dan log keluar.
create or replace function require_admin_any(p_token uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_school();
  if not admin_token_valid(p_token) then raise exception 'token admin tidak sah' using errcode = '42501'; end if;
end $$;

create or replace function require_admin(p_token uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin_any(p_token);
  if coalesce((setting('admin_pin_is_default'))::boolean, false) then
    raise exception 'PIN lalai mesti ditukar dahulu' using errcode = '42501';
  end if;
end $$;

create or replace function admin_status_pin(p_token uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin_any(p_token);
  return coalesce((setting('admin_pin_is_default'))::boolean, false);
end $$;

create or replace function admin_change_pin(p_token uuid, p_old text, p_new text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform require_admin_any(p_token);
  if crypt(coalesce(p_old, ''), setting('admin_pin_hash')#>>'{}') <> setting('admin_pin_hash')#>>'{}' then return false; end if;
  if p_new !~ '^[0-9]{6,8}$' then raise exception 'PIN mesti 6 hingga 8 digit'; end if;
  if p_new = '123456' then raise exception 'PIN baharu tidak boleh sama dengan PIN asal'; end if;
  update settings set value = to_jsonb(crypt(p_new, gen_salt('bf'))) where key = 'admin_pin_hash';
  update settings set value = 'false'::jsonb where key = 'admin_pin_is_default';
  perform log_admin('change_pin');
  return true;
end $$;

-- I6: import Excel semula tidak menduplikasi murid aktif yang sama nama dalam kelas yang sama.
create or replace function admin_import_students(p_token uuid, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_bad text; v_n int;
begin
  perform require_admin(p_token);
  select string_agg(format('baris %s (%s)', ord, coalesce(r->>'class_name', '?')), ', ') into v_bad
    from jsonb_array_elements(p_rows) with ordinality as x(r, ord)
   where not exists (select 1 from classes c where upper(c.name) = upper(trim(r->>'class_name')))
      or coalesce(r->>'gender', '') not in ('L','P')
      or coalesce(r->>'race', '') not in ('Melayu','Cina','India','Lain-lain')
      or coalesce(trim(r->>'name'), '') = '';
  if v_bad is not null then raise exception 'Data tidak sah: %', v_bad; end if;
  insert into students(name, class_id, gender, race)
  select upper(trim(r->>'name')), c.id, r->>'gender', r->>'race'
    from jsonb_array_elements(p_rows) r join classes c on upper(c.name) = upper(trim(r->>'class_name'))
   where not exists (select 1 from students s where s.active and s.class_id = c.id and s.name = upper(trim(r->>'name')));
  get diagnostics v_n = row_count;
  perform log_admin('import_students', jsonb_build_object('count', v_n, 'skipped', jsonb_array_length(p_rows) - v_n));
  return v_n;
end $$;

revoke all on function require_admin_any(uuid) from public;
