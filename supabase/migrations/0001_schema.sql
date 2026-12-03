-- E-hadir 0001: skema, kekangan, helper tarikh dan RLS.
create extension if not exists pgcrypto with schema extensions;
set search_path = public, extensions;

-- ---------- Jadual ----------
create table classes (
  id uuid primary key default gen_random_uuid(),
  form smallint not null check (form between 1 and 5),
  name text not null unique,
  sort smallint not null default 0,
  active boolean not null default true,
  is_dummy boolean not null default false
);

create table students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  class_id uuid not null references classes(id),
  gender text not null check (gender in ('L','P')),
  race text not null check (race in ('Melayu','Cina','India','Lain-lain')),
  active boolean not null default true,
  is_dummy boolean not null default false,
  created_at timestamptz not null default now()
);
create index students_class_idx on students(class_id) where active;

-- Sejarah keahlian kelas (pindah kelas tidak mengubah laporan lama).
create table student_classes (
  student_id uuid not null references students(id) on delete cascade,
  class_id uuid not null references classes(id),
  valid_from date not null,
  valid_to date,
  primary key (student_id, valid_from),
  check (valid_to is null or valid_to >= valid_from)
);
create index student_classes_class_idx on student_classes(class_id);

create table class_days (
  class_id uuid not null references classes(id) on delete cascade,
  date date not null,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  source text not null check (source in ('app','offline','sheet','admin')),
  primary key (class_id, date)
);
create index class_days_date_idx on class_days(date);

create table absences (
  student_id uuid not null references students(id) on delete cascade,
  date date not null,
  class_id uuid not null references classes(id) on delete cascade,
  reason text check (reason in ('Sakit','Masalah pengangkutan','Urusan keluarga','Tanpa sebab','Lain-lain')),
  note text,
  primary key (student_id, date)
);
create index absences_class_date_idx on absences(class_id, date);
create index absences_date_idx on absences(date);

create table holidays (
  date date primary key,
  label text not null
);

create table settings (
  key text primary key,
  value jsonb not null
);

create table admin_tokens (
  token uuid primary key default gen_random_uuid(),
  expires_at timestamptz not null
);

create table admin_login_attempts (
  at timestamptz not null default now(),
  ok boolean not null
);

create table change_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  action text not null,
  class_id uuid,
  student_id uuid,
  date date,
  old jsonb,
  new jsonb,
  source text
);
create index change_log_at_idx on change_log(at);

create table sync_conflicts (
  id bigserial primary key,
  class_id uuid not null,
  date date not null,
  student_id uuid not null,
  app_absent boolean not null,
  sheet_absent boolean not null,
  resolved boolean not null default false
);

-- ---------- Tetapan lalai ----------
insert into settings(key, value) values
  ('school_email', to_jsonb('sekolah@ehadir.local'::text)),
  ('admin_pin_hash', to_jsonb(extensions.crypt('123456', extensions.gen_salt('bf')))),
  ('admin_pin_is_default', 'true'::jsonb),
  ('sync_secret_hash', 'null'::jsonb),
  ('lock_days', '7'::jsonb),
  ('attention_consecutive', '3'::jsonb),
  ('attention_total', '10'::jsonb),
  ('alert_email', 'null'::jsonb),
  ('last_backup_at', 'null'::jsonb),
  ('last_backup_ok', 'null'::jsonb),
  ('logo_data_url', 'null'::jsonb),
  ('school_name', 'null'::jsonb);

-- ---------- Helper ----------
create or replace function setting(p_key text) returns jsonb
language sql stable security definer set search_path = public as $$
  select value from settings where key = p_key $$;

create or replace function today_my() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kuala_Lumpur')::date $$;

create or replace function is_school_day(d date) returns boolean
language sql stable security definer set search_path = public as $$
  select extract(isodow from d) between 1 and 5
     and not exists (select 1 from holidays h where h.date = d) $$;

create or replace function is_school() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'email', '') <> ''
     and lower(auth.jwt()->>'email') = lower(setting('school_email')#>>'{}') $$;

create or replace function require_school() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_school() then raise exception 'bukan akaun sekolah' using errcode = '42501'; end if;
end $$;

create or replace function admin_token_valid(p_token uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_token is not null and exists (select 1 from admin_tokens where token = p_token and expires_at > now()) $$;

create or replace function require_admin(p_token uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  perform require_school();
  if not admin_token_valid(p_token) then raise exception 'token admin tidak sah' using errcode = '42501'; end if;
end $$;

-- Kelas murid pada tarikh tertentu (ikut sejarah keahlian).
create or replace function class_of(p_student uuid, p_date date) returns uuid
language sql stable security definer set search_path = public as $$
  select class_id from student_classes
   where student_id = p_student and valid_from <= p_date and (valid_to is null or valid_to >= p_date)
   order by valid_from desc limit 1 $$;

-- Cipta baris keahlian awal secara automatik untuk murid baharu.
create or replace function students_init_membership() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into student_classes(student_id, class_id, valid_from) values (new.id, new.class_id, date '2000-01-01')
  on conflict do nothing;
  return new;
end $$;
create trigger students_membership after insert on students
for each row execute function students_init_membership();

-- ---------- RLS ----------
alter table classes enable row level security;
alter table students enable row level security;
alter table student_classes enable row level security;
alter table class_days enable row level security;
alter table absences enable row level security;
alter table holidays enable row level security;
alter table settings enable row level security;
alter table admin_tokens enable row level security;
alter table admin_login_attempts enable row level security;
alter table change_log enable row level security;
alter table sync_conflicts enable row level security;

create policy classes_school_read on classes for select to authenticated using (is_school());
-- Nama murid hanya dibaca melalui RPC (class_roster / fungsi admin), bukan jadual terus.

grant usage on schema public to authenticated, anon;
grant select on classes to authenticated;
revoke all on students from authenticated, anon;
revoke all on student_classes, class_days, absences, holidays, settings, admin_tokens,
  admin_login_attempts, change_log, sync_conflicts from authenticated, anon;
revoke execute on function setting(text), class_of(uuid, date), students_init_membership() from public, authenticated, anon;
grant execute on function today_my(), is_school_day(date), is_school() to authenticated;
