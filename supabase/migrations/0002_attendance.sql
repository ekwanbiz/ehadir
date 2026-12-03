-- E-hadir 0002: hantar kehadiran, gambaran kelas dan senarai murid.
set search_path = public, extensions;

create or replace function today_my(p_now timestamptz) returns date
language sql immutable as $$ select (p_now at time zone 'Asia/Kuala_Lumpur')::date $$;

-- Murid aktif yang menjadi ahli kelas pada tarikh tersebut.
create or replace function class_members(p_class uuid, p_date date)
returns table(student_id uuid, name text)
language sql stable security definer set search_path = public as $$
  select s.id, s.name
    from student_classes sc join students s on s.id = sc.student_id
   where sc.class_id = p_class and sc.valid_from <= p_date and (sc.valid_to is null or sc.valid_to >= p_date) $$;

create or replace function submit_class_day(
  p_class uuid, p_date date, p_absences jsonb, p_marked_at timestamptz, p_source text, p_token uuid default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_admin boolean := admin_token_valid(p_token);
  v_existing class_days;
  v_source text := case when admin_token_valid(p_token) then 'admin' when p_source in ('app','offline') then p_source else 'app' end;
  v_marked timestamptz := least(coalesce(p_marked_at, now()), now());
  r record;
begin
  perform require_school();
  if not is_school_day(p_date) then return jsonb_build_object('status', 'holiday'); end if;
  if p_date > today_my() then return jsonb_build_object('status', 'future'); end if;
  if not v_admin and p_date < today_my() - (setting('lock_days')#>>'{}')::int then
    return jsonb_build_object('status', 'locked');
  end if;

  select * into v_existing from class_days where class_id = p_class and date = p_date for update;
  if found and not v_admin and v_existing.updated_at > v_marked then
    return jsonb_build_object('status', 'stale', 'updated_at', v_existing.updated_at);
  end if;

  create temp table if not exists _new_abs(student_id uuid primary key, reason text, note text) on commit drop;
  truncate _new_abs;
  insert into _new_abs
  select (e->>'student_id')::uuid, nullif(e->>'reason', ''), nullif(e->>'note', '')
    from jsonb_array_elements(coalesce(p_absences, '[]'::jsonb)) e
   where (e->>'student_id')::uuid in (select student_id from class_members(p_class, p_date))
  on conflict (student_id) do update set reason = excluded.reason, note = excluded.note;

  -- Log setiap murid yang statusnya berubah.
  for r in
    select coalesce(o.student_id, n.student_id) as sid,
           case when o.student_id is null then null else jsonb_build_object('absent', true, 'reason', o.reason, 'note', o.note) end as old_v,
           case when n.student_id is null then null else jsonb_build_object('absent', true, 'reason', n.reason, 'note', n.note) end as new_v
      from (select * from absences where class_id = p_class and date = p_date) o
      full join _new_abs n on n.student_id = o.student_id
     where o.student_id is null or n.student_id is null
        or o.reason is distinct from n.reason or o.note is distinct from n.note
  loop
    insert into change_log(action, class_id, student_id, date, old, new, source)
    values ('mark', p_class, r.sid, p_date,
            coalesce(r.old_v, '{"absent":false}'::jsonb), coalesce(r.new_v, '{"absent":false}'::jsonb), v_source);
  end loop;

  delete from absences where class_id = p_class and date = p_date;
  -- Murid yang baru berpindah: buang rekod hari ini yang masih tercatat di kelas lama.
  delete from absences where date = p_date and class_id <> p_class
     and student_id in (select student_id from class_members(p_class, p_date));
  insert into absences(student_id, date, class_id, reason, note)
  select student_id, p_date, p_class, reason, note from _new_abs;

  insert into class_days(class_id, date, submitted_at, updated_at, source)
  values (p_class, p_date, now(), v_marked, v_source)
  on conflict (class_id, date) do update set updated_at = excluded.updated_at, source = excluded.source;

  return jsonb_build_object('status', 'saved', 'updated_at', v_marked);
end $$;

create or replace function class_overview(p_date date)
returns table(class_id uuid, name text, form smallint, total int, absent int, taken boolean, submitted_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_school();
  return query
  select c.id, c.name, c.form,
         (select count(*)::int from class_members(c.id, p_date)),
         (select count(*)::int from absences a where a.class_id = c.id and a.date = p_date),
         cd.class_id is not null,
         cd.submitted_at
    from classes c left join class_days cd on cd.class_id = c.id and cd.date = p_date
   where c.active
   order by c.form, c.sort, c.name;
end $$;

create or replace function class_roster(p_class uuid, p_date date)
returns table(student_id uuid, name text, absent boolean, reason text, note text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_school();
  return query
  select m.student_id, m.name, a.student_id is not null, a.reason, a.note
    from class_members(p_class, p_date) m
    left join absences a on a.student_id = m.student_id and a.date = p_date
   order by m.name, m.student_id;
end $$;

revoke execute on function class_members(uuid, date) from public, authenticated, anon;
grant execute on function submit_class_day(uuid, date, jsonb, timestamptz, text, uuid),
  class_overview(date), class_roster(uuid, date), today_my(timestamptz) to authenticated;
