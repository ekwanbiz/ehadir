-- E-hadir 0004: statistik kehadiran dan murid perlu perhatian.
set search_path = public, extensions;

create or replace function stats_attendance(p_from date, p_to date, p_scope text, p_scope_id text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  perform require_school();
  if p_to < p_from then raise exception 'Tarikh mula mesti sebelum tarikh akhir'; end if;
  with days as (
    select d::date as date from generate_series(p_from, p_to, interval '1 day') d where is_school_day(d::date)
  ), cls as (
    select * from classes c
     where c.active and case p_scope when 'semua' then true
                                    when 'tingkatan' then c.form = p_scope_id::smallint
                                    when 'kelas' then upper(c.name) = upper(p_scope_id) end
  ), taken as (
    select cd.class_id, cd.date from class_days cd join cls on cls.id = cd.class_id join days using (date)
  ), mem as (
    select t.class_id, t.date, count(sc.student_id) as members
      from taken t
      left join student_classes sc on sc.class_id = t.class_id and sc.valid_from <= t.date
                                  and (sc.valid_to is null or sc.valid_to >= t.date)
     group by t.class_id, t.date
  ), abs_ as (
    select a.class_id, a.date, count(*) as absent
      from absences a join taken t on t.class_id = a.class_id and t.date = a.date
     group by a.class_id, a.date
  ), per as (
    select m.class_id, m.date, m.members, coalesce(x.absent, 0) as absent
      from mem m left join abs_ x on x.class_id = m.class_id and x.date = m.date
  ), bars as (
    select case p_scope when 'semua' then 'T' || c.form when 'tingkatan' then c.name else to_char(p.date, 'DD/MM') end as label,
           min(case p_scope when 'semua' then c.form when 'tingkatan' then c.sort else 0 end) as k1,
           min(case p_scope when 'kelas' then p.date end) as k2,
           round(100.0 * sum(p.members - p.absent) / nullif(sum(p.members), 0), 1) as pct
      from per p join cls c on c.id = p.class_id
     group by 1
  )
  select jsonb_build_object(
    'school_days', (select count(*) from days),
    'students', (select count(*) from students s join cls on cls.id = s.class_id where s.active),
    'avg_present_pct', (select round(100.0 * sum(members - absent) / nullif(sum(members), 0), 1) from per),
    'avg_absent', (select round(sum(absent)::numeric / nullif(count(distinct date), 0)) from per),
    'classes_taken', (select count(*) from taken where date = p_to),
    'classes_total', (select count(*) from cls),
    'bars', coalesce((select jsonb_agg(jsonb_build_object('label', label, 'pct', pct) order by k1, k2, label) from bars), '[]'::jsonb)
  ) into v;
  return v;
end $$;

create or replace function stats_students(p_form smallint)
returns table(class_name text, total int, l int, p int, melayu int, cina int, india int, lain int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_school();
  return query
  select c.name,
         count(s.id)::int,
         count(s.id) filter (where s.gender = 'L')::int,
         count(s.id) filter (where s.gender = 'P')::int,
         count(s.id) filter (where s.race = 'Melayu')::int,
         count(s.id) filter (where s.race = 'Cina')::int,
         count(s.id) filter (where s.race = 'India')::int,
         count(s.id) filter (where s.race = 'Lain-lain')::int
    from classes c left join students s on s.class_id = c.id and s.active
   where c.active and c.form = p_form
   group by c.id, c.name, c.sort
   order by c.sort, c.name;
end $$;

create or replace function admin_attention_list(p_token uuid)
returns table(student_id uuid, name text, class_name text, consecutive int, total int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return query
  with sd as (
    select sc.student_id, cd.date,
           (a.student_id is not null and (a.reason is null or a.reason = 'Tanpa sebab')) as bad
      from student_classes sc
      join students s on s.id = sc.student_id and s.active
      join class_days cd on cd.class_id = sc.class_id and cd.date >= sc.valid_from
                        and (sc.valid_to is null or cd.date <= sc.valid_to)
                        and extract(year from cd.date) = extract(year from today_my())
                        and is_school_day(cd.date)
      left join absences a on a.student_id = sc.student_id and a.date = cd.date
  ), r as (
    select sd.student_id, sd.bad, row_number() over (partition by sd.student_id order by sd.date desc) as rn from sd
  ), agg as (
    select r.student_id,
           (coalesce(min(rn) filter (where not bad), max(rn) + 1) - 1)::int as consecutive,
           (count(*) filter (where bad))::int as total
      from r group by r.student_id
  )
  select agg.student_id, s.name, c.name, agg.consecutive, agg.total
    from agg join students s on s.id = agg.student_id join classes c on c.id = s.class_id
   where agg.consecutive >= (setting('attention_consecutive')#>>'{}')::int
      or agg.total >= (setting('attention_total')#>>'{}')::int
   order by agg.consecutive desc, agg.total desc, s.name;
end $$;

create or replace function admin_absent_list(p_token uuid, p_date date)
returns table(name text, class_name text, reason text, note text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin(p_token);
  return query select s.name, c.name, a.reason, a.note
    from absences a join students s on s.id = a.student_id join classes c on c.id = a.class_id
   where a.date = p_date order by c.form, c.sort, s.name;
end $$;
