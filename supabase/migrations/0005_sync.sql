-- E-hadir 0005: RPC penyegerakan untuk Apps Script (backup malam dan bawa balik).
set search_path = public, extensions;

create or replace function require_sync(p_secret text) returns void
language plpgsql stable security definer set search_path = public, extensions as $$
declare h text := setting('sync_secret_hash')#>>'{}';
begin
  if h is null or p_secret is null or crypt(p_secret, h) <> h then
    raise exception 'rahsia sync salah' using errcode = '42501';
  end if;
end $$;

create or replace function admin_rotate_sync_secret(p_token uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v text := encode(gen_random_bytes(24), 'hex');
begin
  perform require_admin(p_token);
  update settings set value = to_jsonb(crypt(v, gen_salt('bf'))) where key = 'sync_secret_hash';
  perform log_admin('rotate_sync_secret');
  return v;
end $$;

create or replace function sync_export(p_secret text, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_sync(p_secret);
  return jsonb_build_object(
    'classes', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'form', form, 'name', name, 'sort', sort) order by form, sort, name) from classes where active), '[]'),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'class_id', class_id, 'active', active)) from students), '[]'),
    'memberships', coalesce((select jsonb_agg(jsonb_build_object('student_id', student_id, 'class_id', class_id, 'valid_from', valid_from, 'valid_to', valid_to))
                               from student_classes where valid_from <= p_to and (valid_to is null or valid_to >= p_from)), '[]'),
    'class_days', coalesce((select jsonb_agg(jsonb_build_object('class_id', class_id, 'date', date)) from class_days where date between p_from and p_to), '[]'),
    'absences', coalesce((select jsonb_agg(jsonb_build_object('student_id', student_id, 'date', date, 'class_id', class_id)) from absences where date between p_from and p_to), '[]'),
    'holidays', coalesce((select jsonb_agg(date order by date) from holidays where extract(year from date) between extract(year from p_from) and extract(year from p_to)), '[]')
  );
end $$;

create or replace function sync_import(p_secret text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; v_class uuid; v_date date; v_ids uuid[]; v_imp int := 0; v_conf int := 0; v_n int; v_err jsonb := '[]'::jsonb;
begin
  perform require_sync(p_secret);
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    begin
      v_class := (r->>'class_id')::uuid;
      v_date := (r->>'date')::date;
      v_ids := array(select (x#>>'{}')::uuid from jsonb_array_elements(coalesce(r->'absent_ids', '[]'::jsonb)) x);
      if v_class is null or v_date is null then raise exception 'kelas atau tarikh kosong'; end if;
      if not exists (select 1 from classes where id = v_class) then raise exception 'kelas tidak wujud'; end if;
      if v_date > today_my() or not is_school_day(v_date) then continue; end if;
      if not exists (select 1 from class_days where class_id = v_class and date = v_date) then
        insert into class_days(class_id, date, updated_at, source) values (v_class, v_date, now(), 'sheet');
        insert into absences(student_id, date, class_id)
        select m.student_id, v_date, v_class from class_members(v_class, v_date) m where m.student_id = any(v_ids)
        on conflict (student_id, date) do update set class_id = excluded.class_id;
        insert into change_log(action, class_id, date, new, source)
        values ('sheet_import', v_class, v_date, jsonb_build_object('absent', cardinality(v_ids)), 'sheet');
        v_imp := v_imp + 1;
      else
        insert into sync_conflicts(class_id, date, student_id, app_absent, sheet_absent)
        select v_class, v_date, m.student_id,
               exists (select 1 from absences a where a.student_id = m.student_id and a.date = v_date),
               m.student_id = any(v_ids)
          from class_members(v_class, v_date) m
         where exists (select 1 from absences a where a.student_id = m.student_id and a.date = v_date) <> (m.student_id = any(v_ids))
           -- Jangan ulang konflik yang sama (termasuk yang sudah diselesaikan admin).
           and not exists (select 1 from sync_conflicts sc where sc.student_id = m.student_id and sc.date = v_date
                             and (not sc.resolved or sc.sheet_absent = (m.student_id = any(v_ids))));
        get diagnostics v_n = row_count;
        v_conf := v_conf + v_n;
      end if;
    exception when others then
      v_err := v_err || jsonb_build_array(jsonb_build_object('class_id', r->>'class_id', 'date', r->>'date', 'error', sqlerrm));
    end;
  end loop;
  return jsonb_build_object('imported', v_imp, 'conflicts', v_conf, 'errors', v_err);
end $$;

create or replace function sync_report(p_secret text, p_ok boolean, p_message text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_sync(p_secret);
  update settings set value = to_jsonb(now()) where key = 'last_backup_at';
  update settings set value = to_jsonb(p_ok) where key = 'last_backup_ok';
  insert into change_log(action, new, source) values ('backup', jsonb_build_object('ok', p_ok, 'message', left(p_message, 500)), 'sheet');
end $$;

create or replace function sync_alert_email(p_secret text) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_sync(p_secret);
  return setting('alert_email')#>>'{}';
end $$;

create or replace function admin_conflicts(p_token uuid)
returns table(id bigint, class_name text, date date, student_name text, app_absent boolean, sheet_absent boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return query select sc.id, c.name, sc.date, s.name, sc.app_absent, sc.sheet_absent
    from sync_conflicts sc join classes c on c.id = sc.class_id join students s on s.id = sc.student_id
   where not sc.resolved order by sc.date desc, c.name, s.name;
end $$;

create or replace function admin_resolve_conflict(p_token uuid, p_id bigint, p_use_sheet boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v sync_conflicts;
begin
  perform require_admin(p_token);
  select * into v from sync_conflicts where id = p_id and not resolved for update;
  if not found then return; end if;
  if p_use_sheet then
    if v.sheet_absent then
      insert into absences(student_id, date, class_id) values (v.student_id, v.date, v.class_id) on conflict do nothing;
    else
      delete from absences where student_id = v.student_id and date = v.date;
    end if;
  end if;
  update sync_conflicts set resolved = true where id = p_id;
  insert into change_log(action, class_id, student_id, date, old, new, source)
  values ('resolve_conflict', v.class_id, v.student_id, v.date,
          jsonb_build_object('absent', v.app_absent), jsonb_build_object('absent', case when p_use_sheet then v.sheet_absent else v.app_absent end), 'admin');
end $$;

create or replace function admin_status(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_at timestamptz := (setting('last_backup_at')#>>'{}')::timestamptz;
begin
  perform require_admin(p_token);
  return jsonb_build_object(
    'last_backup_at', v_at,
    'last_backup_ok', (setting('last_backup_ok')#>>'{}')::boolean,
    'stale', v_at is null or v_at < now() - interval '26 hours',
    'conflicts', (select count(*) from sync_conflicts where not resolved),
    'sync_ready', setting('sync_secret_hash')#>>'{}' is not null);
end $$;

grant execute on function sync_export(text, date, date), sync_import(text, jsonb), sync_report(text, boolean, text), sync_alert_email(text) to anon;
