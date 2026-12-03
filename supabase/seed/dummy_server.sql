-- Data dummy E-hadir dijana terus di pelayan (saiz skrip kecil; peraturan sama seperti generate-dummy.mjs).
-- Semua baris is_dummy = true. Padam melalui Admin → Tetapan → "Padam semua data dummy".
do $$
declare
  sfx text[] := array['KAA','A','B','C','D','E','F','G','H','I','J','K','L','M','N','OP','P','R'];
  mm text[] := array['MUHAMMAD ADAM','AHMAD HAZIQ','AMIRUL HAKIM','MUHAMMAD AQIL','IRFAN DANISH','HARIS IMAN','MUHAMMAD FAREEZ','AIMAN HAKIMI','DANIAL HAIKAL','NAUFAL ZAHIN','MUHAMMAD ARIF','AFIQ IRFAN','HAZIQ ZIKRI','AMMAR ZUHAIR','RAYYAN ISKANDAR','ADIB AFIF','MUHAMMAD HAFIZ','FIKRI AQASHAH','NAJMI DANIAL','ZHAFRAN ARIF'];
  mf text[] := array['NUR AISYAH','AINA SOFEA','DANIA QISTINA','NUR ALYA','HANIS MAISARAH','SITI NUR IMAN','ALYA BATRISYIA','NUR QAISARA','IRDINA SOFIA','AFRINA HUMAIRA','NURUL IZZAH','AQILAH NAJWA','PUTERI DAMIA','NUR FARAHIN','ARISSA ZULAIKHA','SYAZA ADRIANA','NUR HANNAH','AIN NADHIRAH','ZARA ALEESYA','NUR SAFIYYAH'];
  mfa text[] := array['ZULKIFLI','RAHMAN','AZHAR','ISMAIL','ROSLI','FAUZI','JAMAL','SAIFUL','HASHIM','KAMARUDDIN','MOHD NOR','ABDULLAH','OTHMAN','SALLEH','YUSOF','IBRAHIM','RAZAK','HAMZAH','ZAINAL','MUSTAFA'];
  cs text[] := array['TAN','LIM','LEE','WONG','CHONG','NG','CHEAH','ONG','TEH','GOH','LOW','YAP','CHAN','KOH','LAU'];
  cm text[] := array['WEI JIE','JUN HAO','ZHI HAO','KAI XIANG','YI HENG','JIA WEI','CHEN YU','HAO RAN','YU XUAN','ZI HONG'];
  cf text[] := array['WEI LING','XIN YI','JIA XIN','HUI MIN','YU TING','SHU QI','XUE ER','ZI YING','MEI QI','JING WEN'];
  im text[] := array['ARJUN','KAVIN','SHARVIN','DHARSHAN','PRAVIN','THINESH','RISHI','KISHEN','SANJAY','HARISH'];
  ifm text[] := array['KAVITHA','DIVYA','SHALINI','PRIYA','THARSHINI','NIVETHA','KIRTHANA','YAMINI','SARANYA','HARINI'];
  ifa text[] := array['MURUGAN','SELVAM','RAJU','KUMAR','SUBRAMANIAM','RAMASAMY','GOVINDASAMY','KRISHNAN','MUNIANDY','PERUMAL'];
  om text[] := array['JUSTIN ANAK JIMBAU','DANIEL ANAK JOHN','BRYAN MOJUNTIN','AARON GANAU','MICHAEL ANAK LANGAT'];
  ofm text[] := array['GRACE ANAK UNDING','FELICIA JOSEPH','SHERYL ANAK MAWAN','CLARISSA GIMBANG','VANESSA ANAK BALANG'];
  f int; i int; n int; k int; cid uuid; g text; r text; nm text; x float;
  pk text[];
begin
  perform setseed(0.2026);
  if exists (select 1 from classes where is_dummy) then raise exception 'Data dummy sudah wujud'; end if;
  for f in 1..5 loop
    for i in 1..18 loop
      insert into classes(form, name, sort, is_dummy) values (f, f || sfx[i], i, true) returning id into cid;
      n := 27 + floor(random() * 9)::int;
      for k in 1..n loop
        g := case when random() < 0.5 then 'L' else 'P' end;
        x := random();
        r := case when x < 0.785 then 'Melayu' when x < 0.905 then 'Cina' when x < 0.975 then 'India' else 'Lain-lain' end;
        pk := case r when 'Melayu' then case g when 'L' then mm else mf end
                     when 'Cina' then case g when 'L' then cm else cf end
                     when 'India' then case g when 'L' then im else ifm end
                     else case g when 'L' then om else ofm end end;
        nm := pk[1 + floor(random() * array_length(pk, 1))::int];
        nm := case r when 'Melayu' then nm || case g when 'L' then ' BIN ' else ' BINTI ' end || mfa[1 + floor(random() * 20)::int]
                     when 'Cina' then cs[1 + floor(random() * 15)::int] || ' ' || nm
                     when 'India' then nm || case g when 'L' then ' A/L ' else ' A/P ' end || ifa[1 + floor(random() * 10)::int]
                     else nm end;
        insert into students(name, class_id, gender, race, is_dummy) values (nm, cid, g, r, true);
      end loop;
    end loop;
  end loop;

  insert into class_days(class_id, date, source)
  select c.id, d::date, 'app' from classes c, generate_series(date '2026-01-12', today_my(), interval '1 day') d
   where c.is_dummy and extract(isodow from d) between 1 and 5 and not exists (select 1 from holidays h where h.date = d::date);

  -- ~8% murid "berisiko" (25% tidak hadir), lain-lain 8%.
  create temp table _risk on commit drop as select id, case when random() < 0.08 then 0.25 else 0.08 end as p, class_id from students where is_dummy;
  insert into absences(student_id, date, class_id, reason)
  select s.id, cd.date, s.class_id,
         (array['Sakit','Sakit','Sakit','Sakit','Masalah pengangkutan','Urusan keluarga','Tanpa sebab','Lain-lain',null,'Sakit'])[1 + floor(random() * 10)::int]
    from _risk s join class_days cd on cd.class_id = s.class_id
   where random() < s.p;
end $$;
select (select count(*) from classes where is_dummy) kelas, (select count(*) from students where is_dummy) murid,
       (select count(*) from class_days cd join classes c on c.id = cd.class_id where c.is_dummy) hari_kelas,
       (select count(*) from absences a join students s on s.id = a.student_id where s.is_dummy) tidak_hadir;
