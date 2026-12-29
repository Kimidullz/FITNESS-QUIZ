-- For the load test (load.k6.js), ONLY on an empty test copy, never on the real project. 1,000 made-up members: 800 in 10 groups, 200 personal clients of 5 coaches.
-- Give the copy its own admin PIN first: insert into wdt.settings values ('admin_name', 'Kimi'), ('admin_pin', '<six numbers>') on conflict (name) do update set value = excluded.value;
do $$ begin if exists (select 1 from wdt.clients) then raise exception 'Not empty: this file is only for an empty test copy'; end if; end $$;
insert into wdt.coaches(name,pin,role) select 'Ujian '||chr(64+i),translate(left(md5(gen_random_uuid()::text),8),'abcdef','123456'),'coach' from generate_series(1,5) i;
insert into wdt.groups(code,name,coach,start,every,show,days) select 'UJIAN'||lpad(g::text,2,'0'),'Kumpulan Ujian '||g,'Kimi',(current_date-interval '100 days')::date,5,case when g=10 then 'pct' else 'kg' end,case when g%3=0 then null else '3,7,11,15|18,22,26,30' end from generate_series(1,10) g;
insert into wdt.clients(key,name,coach,start,"end",sex,height,goal,"goalWeight","group",under,phone,active,kcal,protein,"startWeight","startMonth")
 select 'MEMBER'||lpad(i::text,4,'0'),(array['Aina','Budi','Siti Aminah','Tan Mei','Kumar','Nur Iman','Farid','Haslina','O''Brien <b>','Wong'])[1+i%10]||' '||(array['Rahman','Lee','Salleh','Devi','Yusof','Osman','Lim'])[1+i%7]||' '||i,
 case when i>800 then 'Ujian '||chr(65+(i%5)) end, case when i>800 then current_date-(20+i%70) end, case when i>800 then current_date+(i%60)-10 end,
 case when i%3=0 then 'm' else 'f' end,150+i%35,case when i%40=0 then 'naik berat' else 'turun berat' end,case when i>800 then (60+i%20)::text end,
 case when i<=800 then 'UJIAN'||lpad((1+i%10)::text,2,'0') end,case when i<=800 then 'Coach Ujian' end,'6019'||(1000000+i),case when i%100=99 then 'no' else 'yes' end,
 case when i>800 then '1500' end,case when i>800 then '100' end,case when i%8=0 then 110 end,case when i%8=0 then '2026-05' end from generate_series(1,1000) i;
insert into wdt.weekly(key,date,weight,height,waist,hip,chest,arm,thigh,"coachNote") select c.key,current_date-d*4,round((95-(c.n%25)-(24-d)*(0.05+(c.n%9)*0.05)+((d*7+c.n)%5)*0.1)::numeric,1),c.height,round((100-(24-d)*0.3)::numeric,1),round((108-(24-d)*0.2)::numeric,1),round((104-(24-d)*0.2)::numeric,1),32,58,case when d%6=0 then 'Teruskan' end
 from (select *,row_number() over(order by key) as rn from wdt.clients) c, generate_series(0,23) d where (c.n+d)%7<>0;
insert into wdt.daily(key,date,shakes,water,steps,workout,sleep,energy,hunger,weight,lunch) select c.key,current_date-d,1+d%2,2,6000+(d*137)%4000,case when d%2=0 then 'yes' else 'no' end,7,4,2,round((90-(60-d)*0.05)::numeric,1),'nasi separuh' from wdt.clients c,generate_series(0,59) d where c.coach is not null and (c.n+d)%3<>0;
insert into wdt.meals(key,date,text,kcal,protein,items,by) select c.key,current_date-d,'nasi',1400+(d*31)%300,90,'[]','Kimi' from wdt.clients c,generate_series(0,29) d where c.coach is not null;
analyze;
select (select count(*) from wdt.clients) c,(select count(*) from wdt.weekly) w,(select count(*) from wdt.daily) d,(select count(*) from wdt.meals) m;
