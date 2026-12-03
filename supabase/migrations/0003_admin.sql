-- E-hadir 0003: PIN admin, token dan tindakan urus.
set search_path = public, extensions;

create or replace function log_admin(p_action text, p_new jsonb default null, p_student uuid default null, p_class uuid default null, p_old jsonb default null)
returns void language sql security definer set search_path = public as $$
  insert into change_log(action, class_id, student_id, old, new, source) values (p_action, p_class, p_student, p_old, p_new, 'admin') $$;

create or replace function admin_login(p_pin text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare v_tok uuid;
begin
  perform require_school();
  if (select count(*) from admin_login_attempts where not ok and at > now() - interval '15 minutes') >= 5 then
    raise exception 'cuba lagi selepas 15 minit';
  end if;
  if crypt(coalesce(p_pin, ''), setting('admin_pin_hash')#>>'{}') = setting('admin_pin_hash')#>>'{}' then
    insert into admin_login_attempts(ok) values (true);
    delete from admin_tokens where expires_at < now();
    insert into admin_tokens(expires_at) values (now() + interval '8 hours') returning token into v_tok;
    return v_tok;
  end if;
  insert into admin_login_attempts(ok) values (false);
  return null;
end $$;

create or replace function admin_logout(p_token uuid) returns void
language sql security definer set search_path = public as $$ delete from admin_tokens where token = p_token $$;

create or replace function admin_status_pin(p_token uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return coalesce((setting('admin_pin_is_default'))::boolean, false);
end $$;

create or replace function admin_change_pin(p_token uuid, p_old text, p_new text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform require_admin(p_token);
  if crypt(coalesce(p_old, ''), setting('admin_pin_hash')#>>'{}') <> setting('admin_pin_hash')#>>'{}' then return false; end if;
  if p_new !~ '^[0-9]{6,8}$' then raise exception 'PIN mesti 6 hingga 8 digit'; end if;
  update settings set value = to_jsonb(crypt(p_new, gen_salt('bf'))) where key = 'admin_pin_hash';
  update settings set value = 'false'::jsonb where key = 'admin_pin_is_default';
  perform log_admin('change_pin');
  return true;
end $$;

create or replace function admin_set_school_password(p_token uuid, p_new text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform require_admin(p_token);
  if length(coalesce(p_new, '')) < 8 then return false; end if;
  update auth.users set encrypted_password = crypt(p_new, gen_salt('bf'))
   where lower(email) = lower(setting('school_email')#>>'{}');
  -- Log keluar semua peranti lama.
  delete from auth.refresh_tokens where user_id in (select id::text from auth.users where lower(email) = lower(setting('school_email')#>>'{}'));
  delete from auth.sessions where user_id in (select id from auth.users where lower(email) = lower(setting('school_email')#>>'{}'));
  perform log_admin('change_school_password');
  return true;
end $$;

create or replace function admin_upsert_student(p_token uuid, p_id uuid, p_name text, p_class_id uuid, p_gender text, p_race text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_old students;
begin
  perform require_admin(p_token);
  if p_id is null then
    insert into students(name, class_id, gender, race) values (upper(trim(p_name)), p_class_id, p_gender, p_race) returning id into v_id;
    perform log_admin('add_student', jsonb_build_object('name', upper(trim(p_name))), v_id, p_class_id);
  else
    select * into v_old from students where id = p_id;
    update students set name = upper(trim(p_name)), gender = p_gender, race = p_race where id = p_id returning id into v_id;
    if v_old.class_id is distinct from p_class_id then perform admin_move_student(p_token, p_id, p_class_id); end if;
    perform log_admin('edit_student', jsonb_build_object('name', upper(trim(p_name)), 'gender', p_gender, 'race', p_race), p_id, p_class_id,
                      jsonb_build_object('name', v_old.name, 'gender', v_old.gender, 'race', v_old.race));
  end if;
  return v_id;
end $$;

create or replace function admin_move_student(p_token uuid, p_id uuid, p_class_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_old uuid; v_today date := today_my();
begin
  perform require_admin(p_token);
  select class_id into v_old from students where id = p_id;
  if v_old = p_class_id then return; end if;
  -- Keahlian lama tamat semalam; keahlian baharu bermula hari ini.
  delete from student_classes where student_id = p_id and valid_from >= v_today;
  update student_classes set valid_to = v_today - 1 where student_id = p_id and valid_to is null;
  insert into student_classes(student_id, class_id, valid_from) values (p_id, p_class_id, v_today);
  update students set class_id = p_class_id where id = p_id;
  update absences set class_id = p_class_id where student_id = p_id and date >= v_today;
  perform log_admin('move_student', jsonb_build_object('class_id', p_class_id), p_id, p_class_id, jsonb_build_object('class_id', v_old));
end $$;

create or replace function admin_deactivate_student(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  update students set active = false where id = p_id;
  update student_classes set valid_to = greatest(valid_from, today_my() - 1) where student_id = p_id and valid_to is null;
  perform log_admin('deactivate_student', null, p_id);
end $$;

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
    from jsonb_array_elements(p_rows) r join classes c on upper(c.name) = upper(trim(r->>'class_name'));
  get diagnostics v_n = row_count;
  perform log_admin('import_students', jsonb_build_object('count', v_n));
  return v_n;
end $$;

create or replace function admin_upsert_class(p_token uuid, p_id uuid, p_form smallint, p_name text, p_sort smallint) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform require_admin(p_token);
  insert into classes(id, form, name, sort) values (coalesce(p_id, gen_random_uuid()), p_form, upper(trim(p_name)), coalesce(p_sort, 0))
  on conflict (id) do update set form = excluded.form, name = excluded.name, sort = excluded.sort
  returning id into v_id;
  perform log_admin('upsert_class', jsonb_build_object('name', upper(trim(p_name))), null, v_id);
  return v_id;
end $$;

create or replace function admin_deactivate_class(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  update classes set active = false where id = p_id;
  perform log_admin('deactivate_class', null, null, p_id);
end $$;

create or replace function admin_set_holidays(p_token uuid, p_from date, p_to date, p_label text) returns int
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  perform require_admin(p_token);
  if p_to < p_from then raise exception 'Tarikh mula mesti sebelum tarikh akhir'; end if;
  insert into holidays(date, label)
  select d::date, p_label from generate_series(p_from, p_to, interval '1 day') d
  on conflict (date) do update set label = excluded.label;
  get diagnostics v_n = row_count;
  perform log_admin('set_holidays', jsonb_build_object('from', p_from, 'to', p_to, 'label', p_label));
  return v_n;
end $$;

create or replace function admin_delete_holiday(p_token uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  delete from holidays where date = p_date;
  perform log_admin('delete_holiday', jsonb_build_object('date', p_date));
end $$;

create or replace function list_holidays(p_year int) returns table(date date, label text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_school();
  return query select h.date, h.label from holidays h where extract(year from h.date) = p_year order by h.date;
end $$;

create or replace function admin_set_setting(p_token uuid, p_key text, p_value jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  if p_key not in ('lock_days','attention_consecutive','attention_total','alert_email','logo_data_url','school_name') then
    raise exception 'Tetapan % tidak boleh diubah', p_key;
  end if;
  if p_key = 'logo_data_url' and length(p_value#>>'{}') > 300 * 1024 then raise exception 'Logo melebihi 300 KB'; end if;
  if p_key = 'lock_days' and not (jsonb_typeof(p_value) = 'number' and (p_value#>>'{}')::numeric between 0 and 60 and (p_value#>>'{}')::numeric = trunc((p_value#>>'{}')::numeric)) then
    raise exception 'Hari kunci mesti nombor bulat 0 hingga 60'; end if;
  if p_key in ('attention_consecutive','attention_total') and not (jsonb_typeof(p_value) = 'number' and (p_value#>>'{}')::numeric between 1 and 200 and (p_value#>>'{}')::numeric = trunc((p_value#>>'{}')::numeric)) then
    raise exception 'Had perhatian mesti nombor bulat 1 hingga 200'; end if;
  if p_key = 'alert_email' and not (p_value = 'null'::jsonb or (jsonb_typeof(p_value) = 'string' and p_value#>>'{}' ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')) then
    raise exception 'Emel amaran tidak sah'; end if;
  if p_key = 'school_name' and not (p_value = 'null'::jsonb or (jsonb_typeof(p_value) = 'string' and length(p_value#>>'{}') <= 120)) then
    raise exception 'Nama sekolah tidak sah'; end if;
  update settings set value = p_value where key = p_key;
  perform log_admin('set_setting', jsonb_build_object('key', p_key));
end $$;

create or replace function admin_get_settings(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return (select jsonb_object_agg(key, value) from settings
           where key in ('lock_days','attention_consecutive','attention_total','alert_email','school_name'));
end $$;

create or replace function admin_delete_dummy(p_token uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  perform require_admin(p_token);
  delete from absences where student_id in (select id from students where is_dummy) or class_id in (select id from classes where is_dummy);
  delete from class_days where class_id in (select id from classes where is_dummy);
  delete from sync_conflicts where class_id in (select id from classes where is_dummy);
  delete from students where is_dummy;
  get diagnostics v_n = row_count;
  delete from student_classes where class_id in (select id from classes where is_dummy);
  delete from classes where is_dummy;
  perform log_admin('delete_dummy', jsonb_build_object('students', v_n));
  return v_n;
end $$;

create or replace function admin_search_students(p_token uuid, p_q text)
returns table(student_id uuid, name text, class_name text, active boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return query select s.id, s.name, c.name, s.active from students s join classes c on c.id = s.class_id
   where s.name ilike '%' || trim(p_q) || '%' order by s.active desc, s.name limit 30;
end $$;

create or replace function admin_list_students(p_token uuid, p_class uuid)
returns table(student_id uuid, name text, gender text, race text, active boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return query select s.id, s.name, s.gender, s.race, s.active from students s where s.class_id = p_class order by s.active desc, s.name;
end $$;

create or replace function admin_student_history(p_token uuid, p_student uuid)
returns table(date date, absent boolean, reason text, note text, class_name text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return query
  select cd.date, a.student_id is not null, a.reason, a.note, c.name
    from student_classes sc
    join class_days cd on cd.class_id = sc.class_id and cd.date >= sc.valid_from and (sc.valid_to is null or cd.date <= sc.valid_to)
    join classes c on c.id = sc.class_id
    left join absences a on a.student_id = sc.student_id and a.date = cd.date
   where sc.student_id = p_student and extract(year from cd.date) = extract(year from today_my()) and is_school_day(cd.date)
   order by cd.date desc;
end $$;

create or replace function admin_change_log(p_token uuid, p_from date, p_to date)
returns table(at timestamptz, action text, class_name text, student_name text, date date, old jsonb, new jsonb, source text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return query
  select l.at, l.action, c.name, s.name, l.date, l.old, l.new, l.source
    from change_log l left join classes c on c.id = l.class_id left join students s on s.id = l.student_id
   where (l.at at time zone 'Asia/Kuala_Lumpur')::date between p_from and p_to
   order by l.at desc limit 1000;
end $$;

create or replace function get_branding() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_school();
  return jsonb_build_object('logo_data_url', setting('logo_data_url'), 'school_name', setting('school_name'));
end $$;

-- Pemutihan kebenaran
revoke execute on function log_admin(text, jsonb, uuid, uuid, jsonb) from public, authenticated, anon;
