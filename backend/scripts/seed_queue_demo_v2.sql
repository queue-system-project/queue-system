-- LOCAL DEVELOPMENT ONLY. Back up the database and stop API/workers first.
-- Change the expected database name below if your LOCAL database has another name.
-- Existing user accounts, appointments and credentials are preserved.
BEGIN;
SET LOCAL search_path = public, pg_temp;
SET LOCAL TIME ZONE 'Europe/Warsaw';
DO $$ BEGIN
 IF current_database() <> 'queue_system' THEN
   RAISE EXCEPTION 'Expected local queue_system; got %', current_database();
 END IF;
 -- Czysta baza po migracjach nie zawiera kategorii; dodajemy brakujące
 -- bez zmiany istniejących identyfikatorów, nazw i danych zespołu.
 INSERT INTO institution_categories (name, key) VALUES
 ('Healthcare', 'healthcare'),
 ('Banking & Finance', 'banking_finance'),
 ('Government Services', 'government_services'),
 ('Beauty & Wellness', 'beauty_wellness'),
 ('Education', 'education'),
 ('Transport', 'transport'),
 ('Insurance', 'insurance'),
 ('Legal Services', 'legal_services')
 ON CONFLICT (key) DO NOTHING;
 IF (SELECT count(*) FROM institution_categories WHERE key IN ('healthcare','banking_finance','government_services','beauty_wellness','education','transport','insurance','legal_services')) <> 8 THEN
   RAISE EXCEPTION 'Missing demo categories';
 END IF;
 IF EXISTS (SELECT 1 FROM users WHERE email LIKE '%@queue-demo-v2.example') THEN
   RAISE EXCEPTION 'Demo v2 already exists; no changes made';
 END IF;
END $$;
-- Remove only the two exact, unused legacy placeholders. No cascading cleanup.
DELETE FROM institutions i WHERE (i.id,i.name) IN (
 ('70976ebd-0705-424a-90e3-9c04192a6fb3'::uuid,'Warsaw Medical Center'),
 ('0bb937d6-7e85-4a44-9568-b8f3d88d6871'::uuid,'Test Clinic'))
 AND NOT EXISTS (SELECT 1 FROM services x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM institution_employees x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM queue_entries x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM institution_reviews x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM institution_working_hours x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM institution_holidays x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM institution_day_closures x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM last_minute_offers x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM daily_reports x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM system_settings x WHERE x.institution_id=i.id)
 AND NOT EXISTS (SELECT 1 FROM audit_logs x WHERE x.entity_id=i.id);
-- Preserve IDs and history for the two populated original demo institutions.
UPDATE institutions SET name='Przychodnia Zdrowy Punkt', description='Konsultacje i podstawowa diagnostyka. Placówka demonstracyjna.', updated_at=now() AT TIME ZONE 'UTC' WHERE id='30000000-0000-0000-0000-000000000001' AND name='Qast Medical Center';
UPDATE institutions SET name='Punkt Spraw Obywatelskich', description='Obsługa dokumentów i spraw mieszkańców. Placówka demonstracyjna.', updated_at=now() AT TIME ZONE 'UTC' WHERE id='30000000-0000-0000-0000-000000000002' AND name='Qast City Office';
UPDATE services SET name='Konsultacja ogólna' WHERE id='50000000-0000-0000-0000-000000000001' AND name='General Consultation';
UPDATE services SET name='Pobranie krwi' WHERE id='50000000-0000-0000-0000-000000000002' AND name='Blood Test';
UPDATE services SET name='Obsługa dokumentów' WHERE id='50000000-0000-0000-0000-000000000003' AND name='Document Service';
CREATE TEMP TABLE demo_catalog(n integer, category_key text, name text, description text, address text, s1 text, s2 text, s3 text, d1 integer, d2 integer, d3 integer) ON COMMIT DROP;
INSERT INTO demo_catalog VALUES
(1,'healthcare','Centrum Medyczne Nova','Konsultacje lekarskie i diagnostyka ambulatoryjna.','Poznań, Jeżyce','Konsultacja internistyczna','Badanie USG','Pobranie krwi',30,30,15),
(2,'banking_finance','Punkt Finansowy Horyzont','Obsługa rachunków i doradztwo finansowe.','Poznań, Stare Miasto','Otwarcie rachunku','Konsultacja kredytowa','Aktualizacja danych',30,45,15),
(3,'government_services','Centrum Obsługi Mieszkańców Zielona','Pomoc w sprawach administracyjnych i dokumentach.','Poznań, Wilda','Wniosek o dowód osobisty','Sprawy meldunkowe','Wydanie zaświadczenia',30,20,15),
(4,'beauty_wellness','Studio Bella','Usługi fryzjerskie i pielęgnacyjne.','Poznań, Łazarz','Strzyżenie','Manicure klasyczny','Stylizacja włosów',45,45,30),
(5,'education','Akademia Językowa Most','Konsultacje edukacyjne i zapisy na kursy.','Poznań, Grunwald','Test poziomujący','Zapis na kurs','Konsultacja językowa',30,20,30),
(6,'transport','Auto Punkt Rondo','Konsultacje serwisowe i diagnostyka pojazdów.','Poznań, Rataje','Diagnostyka komputerowa','Przegląd sezonowy','Konsultacja serwisowa',30,45,20),
(7,'insurance','Bezpieczny Plan','Doradztwo i obsługa polis ubezpieczeniowych.','Poznań, Winogrady','Ubezpieczenie samochodu','Ubezpieczenie mieszkania','Zgłoszenie szkody',30,30,45),
(8,'legal_services','Kancelaria Lex Nova','Konsultacje prawne i analiza dokumentów.','Poznań, Piątkowo','Konsultacja prawna','Analiza umowy','Porada konsumencka',45,45,30);
-- Synthetic names and emails; no real contact details or photo URLs.
CREATE TEMP TABLE demo_people(n integer, first_name text, last_name text) ON COMMIT DROP;
INSERT INTO demo_people VALUES (1,'Anna','Kowalska'),(2,'Michał','Nowak'),(3,'Julia','Wiśniewska'),(4,'Tomasz','Wójcik'),(5,'Ewa','Kaczmarek'),(6,'Paweł','Lewandowski'),(7,'Karolina','Zielińska'),(8,'Piotr','Szymański'),(9,'Natalia','Dąbrowska'),(10,'Adam','Mazur'),(11,'Zofia','Król'),(12,'Mateusz','Pawlak'),(13,'Alicja','Krawczyk'),(14,'Jakub','Piotrowski'),(15,'Magdalena','Grabowska'),(16,'Kamil','Zając'),(17,'Oliwia','Kubiak'),(18,'Marcin','Wieczorek'),(19,'Weronika','Jankowska'),(20,'Bartosz','Wróbel'),(21,'Monika','Adamczyk'),(22,'Filip','Dudek'),(23,'Joanna','Lis'),(24,'Robert','Walczak');
CREATE TEMP TABLE demo_users AS
 SELECT uuid_generate_v4() id, 'client'::user_role role, 'client'||p.n||'@queue-demo-v2.example' email, p.first_name,p.last_name, p.n person_no, NULL::integer institution_no, NULL::integer staff_no FROM demo_people p
 UNION ALL
 SELECT uuid_generate_v4(), CASE WHEN x=0 THEN 'admin'::user_role ELSE 'employee'::user_role END, CASE WHEN x=0 THEN 'admin'||c.n ELSE 'employee'||c.n||CASE WHEN x=1 THEN 'a' ELSE 'b' END END||'@queue-demo-v2.example', p.first_name,p.last_name,p.n,c.n,x FROM demo_catalog c CROSS JOIN generate_series(0,2) x JOIN demo_people p ON p.n=(c.n-1)*3+x+1;
-- password hashes replaced below by the generator; all are for synthetic accounts only.
CREATE TEMP TABLE demo_hashes(email text PRIMARY KEY, hash text) ON COMMIT DROP;
INSERT INTO demo_hashes VALUES
('client1@queue-demo-v2.example','pbkdf2_sha256$600000$b333fac485eb33430a6c328d01838a56$a6a48dc7dbec7e8926ce4caa51e1a20c738b1bc6359c3dce9756c5d5f1e864fe'),
('client2@queue-demo-v2.example','pbkdf2_sha256$600000$71a89d0fa3f2304f78db8fd2d67396ad$6afd5e7190bb4f2244ae854f88e30b6a612e1322764578dd9e4d03c20fe80c14'),
('client3@queue-demo-v2.example','pbkdf2_sha256$600000$2837167c6a184c05895bba4cf62ce784$386724b73ee143f7e53c72b2dbff7fb6842c7910b4d761a9917779fb0336698e'),
('client4@queue-demo-v2.example','pbkdf2_sha256$600000$f12bd08b876269df5f12463b3d6d7d38$bd0ba261924ffd7915e0c7408156dad15f3cf57759ed150dc7aebf26f4d29e3c'),
('client5@queue-demo-v2.example','pbkdf2_sha256$600000$d40bde7ba286b374028acbce6d4f3717$82ff303048e9bfce882ee6c072f2702b5b2be53893d32defff6e9fe3982a52cf'),
('client6@queue-demo-v2.example','pbkdf2_sha256$600000$e9a68ec9c347292a4f32acc62af3b28f$c5e715424637406f64424f724f65859f3479301ad0e54d4e1877016913f2f93d'),
('client7@queue-demo-v2.example','pbkdf2_sha256$600000$c1d32efe9ccbdff79749700841e35dc7$76cb78a548506f364a5ae88804c7548d35e3e6f4e204a17dbc1fcfe78f333e52'),
('client8@queue-demo-v2.example','pbkdf2_sha256$600000$94bbb3cb67bd1c2bc92fc49d41aba7fd$4d0a2bdc8c5185f26f00b54d9c232ad21aa0fa72a40f33110bcdb9f9e1fb04ad'),
('client9@queue-demo-v2.example','pbkdf2_sha256$600000$0e831f851dc2d0d08f8e0e56fa32716e$8e9000d50a0f5cca142e8858f437cdc1383039c4c2bbe603eeb6d4150ad38b35'),
('client10@queue-demo-v2.example','pbkdf2_sha256$600000$ab4facaaccea1569e1953a60961041fe$a082485b3730cb9ba7d0a047483f654d7864258dde95f1b3b3b49b692c1dd963'),
('client11@queue-demo-v2.example','pbkdf2_sha256$600000$49244bf9aae9315067fe89bf6b43305e$44fce5413b4802d12458f71bd39c1ee1c81968a1f2b11274055d76769381fc36'),
('client12@queue-demo-v2.example','pbkdf2_sha256$600000$ecd7a0022e37446efc859630749d690d$b9119b7c244bd262ba0c05bbc17b503c7b67dba86d479a27e749a073921d3334'),
('client13@queue-demo-v2.example','pbkdf2_sha256$600000$c365e1475c5bf71799e8484915835297$f5ffbc87230127338287e21db2ab46561fb41d1222d22d6187760e8f468c3406'),
('client14@queue-demo-v2.example','pbkdf2_sha256$600000$4364c636408b0d2036e8c0d72ad05731$839f92672b4131c0083016f677755db3c23a0f9fb7fb9d6dc937e1736993515a'),
('client15@queue-demo-v2.example','pbkdf2_sha256$600000$0322da26476a63534eaaded0d11a4543$64effb42ce1b74f09bdb615013f175b2d36916f72e59d22e34f541d42ee0b6d3'),
('client16@queue-demo-v2.example','pbkdf2_sha256$600000$36461cd9541dbc1fd283971f11e46ff0$2317f29be2114052f50befaa53b80d160e0823fc4c493bff0aced6a97f8791b0'),
('client17@queue-demo-v2.example','pbkdf2_sha256$600000$dc4271cb1b581c37c0ba98df1318e09b$2dfa053cfcd3e4f9e3a0728a019f31e541a220e3d83e0720aad00fd6cc007961'),
('client18@queue-demo-v2.example','pbkdf2_sha256$600000$c00d05ef630d9a096899a3ecde8194dd$42cfb792337d3fcfcea39d9042ecfb2db430f58e144e0cafe4b998505361d315'),
('client19@queue-demo-v2.example','pbkdf2_sha256$600000$8c566c5b844bcf6a0c9504af07699c3e$f66ec0db2016e4ec2d733cf2110c7131e1dea4b03a911df78566c4c9571c3a23'),
('client20@queue-demo-v2.example','pbkdf2_sha256$600000$09a4efd4025b4a2d52d44f6c21fe4da5$98deae5d2121de5261c116b5fd4a491b0632507f5ea03616326e5267c684b57f'),
('client21@queue-demo-v2.example','pbkdf2_sha256$600000$90c0a84d05a68e7980488904e47e7b77$5fb869787a7715940e3d3fabbdf6b0abcc71519afe8476a6de5e0b8e8932b962'),
('client22@queue-demo-v2.example','pbkdf2_sha256$600000$38af1f06cd78c3a13ee0a685423aeb68$e4d976832180d121cc1972d0a9d1b8f210d5b25fbe42ed4fc38820ee2576661e'),
('client23@queue-demo-v2.example','pbkdf2_sha256$600000$383aed566ddbc8e7feb7cba8a8677c72$e82eecd60c4baf74076c2b47f34c5c1f105d949cb61ad432a52796d2f6b0ea77'),
('client24@queue-demo-v2.example','pbkdf2_sha256$600000$05b0fd49e550e607f24ce5ea64d3ce1d$1971ae851fb311a2fcc5959a5865de962e8926a253dc8f77bfd5108e519f6dad'),
('admin1@queue-demo-v2.example','pbkdf2_sha256$600000$937aa47a69d7efdef790d92bbcb3a6fa$068068c3534bd09ac9e3ea2a16aa11076d17b4f343b17542363570c00364a1eb'),
('employee1a@queue-demo-v2.example','pbkdf2_sha256$600000$f24c95bea9a98384d726da1feac8e4bb$39d60ae1063f900ece19c64906c7d30346dd31d0a9711f1096b00c03e50cf720'),
('employee1b@queue-demo-v2.example','pbkdf2_sha256$600000$a9ce4604e1c9af3ede87cc56567d8d33$9bcc952f3a80adbea2f012f3d10cdd778b035d223f87583756cbfb138ab12f26'),
('admin2@queue-demo-v2.example','pbkdf2_sha256$600000$33c31f75f844544d375b776e9ef1c364$a2de762be9933db6e4049a65ca8899be5c2c5f2a807bbaeaac4a5a9781ea55b3'),
('employee2a@queue-demo-v2.example','pbkdf2_sha256$600000$ae0be7a7c2abcbd4f436b332297ed905$d6605b7781aa798c9366a467db558790df9480bf9fa4fde5899e30bd2d9ecda0'),
('employee2b@queue-demo-v2.example','pbkdf2_sha256$600000$56d85e00344beeee648e9bb780b0f240$2a087064220fbdfbeb06615d9e69f8741fc577c4e809d37584d8c1c62e2277c0'),
('admin3@queue-demo-v2.example','pbkdf2_sha256$600000$5388c5d9ae83c565b1ecae876a9e69f1$039dec4309425c005431d3101a8e59e9f77e094ac7a0fd78dd6e8f89ed5e3644'),
('employee3a@queue-demo-v2.example','pbkdf2_sha256$600000$f2ac5e2fcc53d014aa60862cfdf48c12$1ab46296b50b5689640ac1dc1e5c00eee589e0e2bb4f0ddd11c8c82b15d2d1c6'),
('employee3b@queue-demo-v2.example','pbkdf2_sha256$600000$229ce37b137b9ae3d9c79655cd15b9ab$3d90cc63c157ca3d2907f6a0927a3fcc85fcf5222f40976a7b682bbf49a40ca3'),
('admin4@queue-demo-v2.example','pbkdf2_sha256$600000$86c733ca310beced5724e8173379d9a4$24f13c8d6821ec2a8360f9c30244af6c1bef2c109dc002a6ae909a3030f15cb4'),
('employee4a@queue-demo-v2.example','pbkdf2_sha256$600000$3956ca43a4e0f7cc84e2ea2f0980f31e$55d3a4915ae19b946f3c0ebfe9efcd6d4c4fb8b05da48dfb177e821a359ca855'),
('employee4b@queue-demo-v2.example','pbkdf2_sha256$600000$3fabc1dc9a4a676269811ccdf5f3a6e9$ca48602876c21492174e767f87a2b24211e56ee298291361720ce0eabdacf7c3'),
('admin5@queue-demo-v2.example','pbkdf2_sha256$600000$8ceb073d0d92204807885694f0712a37$561b7184671f7e5dc002bccbc4bf8e2326dc8fa16050e2ffadd29dc455ab8376'),
('employee5a@queue-demo-v2.example','pbkdf2_sha256$600000$b7fbd5f588290b7c61f96cffd0a101d0$a411bcd7e68512665ed2ad98b4346db308e0001f0c586fa4dc19467afa55b6be'),
('employee5b@queue-demo-v2.example','pbkdf2_sha256$600000$a5fd9845645a04c372d39b1157597286$da3e8d7246ce4947139b63de1785935ae3c80b7532df9bcd727a5c8b77f9baf5'),
('admin6@queue-demo-v2.example','pbkdf2_sha256$600000$4a33c526f78a9b5d92ff94d65c2aa79c$4a8af3e5ef0b1c6208c674f7f42ff4c3fefce9fba86b7a1ae6fc9c66bce34d8d'),
('employee6a@queue-demo-v2.example','pbkdf2_sha256$600000$fa49e47e6c8d2cb72b54376242f6ba58$43cbffec3390a672aba42abab25b185ec0fd4c94b15053cc27d52e0e5e428945'),
('employee6b@queue-demo-v2.example','pbkdf2_sha256$600000$4f08ca560a63097e114228430a53c1fb$7abd68b5568294b2a76894d16d596d8921579fdadb31576b9d4fb0c041899497'),
('admin7@queue-demo-v2.example','pbkdf2_sha256$600000$02ae2e16eb08a1a395ca5bc15069f1d0$fbd90f932ccc0385a791175e659c2808e35f7dc0129dec268dd7998a6117b311'),
('employee7a@queue-demo-v2.example','pbkdf2_sha256$600000$518c42a990c40527bdad7f1b22c4c568$acc84b1539bbb141f3778ed68607966ba9a06e3eda6fb241ec7b2a78d5d1b9a9'),
('employee7b@queue-demo-v2.example','pbkdf2_sha256$600000$63373a4eb778e32bc00183266406fb04$045ae406828a7537bbc8d76f7ed6207b4b895efd18edb66c8b2484391e94883d'),
('admin8@queue-demo-v2.example','pbkdf2_sha256$600000$36431fbe3a59dc61e4735baeb379d777$4e99f01ccdb07b3640168d514850e34bfe552548002339766bf3058227c8f175'),
('employee8a@queue-demo-v2.example','pbkdf2_sha256$600000$92783662200245b47622603cdbf093d9$cd0582e4273d9a30b241c9780a72c296ee766bed66286feacc3db37a04693dc9'),
('employee8b@queue-demo-v2.example','pbkdf2_sha256$600000$97e7fedc566c7a0594f2f50e8c2d3e8e$c1c66988f54e3e455ab9dd5558c3c09ac818fd3b1d9eed8fa5d90a2168dc6764');
INSERT INTO users(id,email,password_hash,role,first_name,last_name,language,is_verified,is_active)
SELECT u.id,u.email,h.hash,u.role,u.first_name,u.last_name,'pl',true,true FROM demo_users u JOIN demo_hashes h USING(email);
CREATE TEMP TABLE demo_inst AS SELECT uuid_generate_v4() id,c.* FROM demo_catalog c;
INSERT INTO institutions(id,name,description,address,email,category_id,calendar_enabled)
SELECT d.id,d.name,d.description||' Dane demonstracyjne.',d.address,'inst'||d.n||'@queue-demo-v2.example',c.id,true FROM demo_inst d JOIN institution_categories c ON c.key=d.category_key;
INSERT INTO system_settings(institution_id) SELECT id FROM demo_inst;
INSERT INTO institution_working_hours(id,institution_id,day_of_week,start_time,end_time)
SELECT uuid_generate_v4(),id,w,time '08:00',time '17:00' FROM demo_inst CROSS JOIN generate_series(0,4) w;
CREATE TEMP TABLE demo_staff AS SELECT uuid_generate_v4() id,u.id user_id,d.id institution_id,d.n,u.staff_no FROM demo_users u JOIN demo_inst d ON d.n=u.institution_no;
INSERT INTO institution_employees(id,institution_id,user_id,employee_status,room)
SELECT id,institution_id,user_id,'active',CASE WHEN staff_no=0 THEN 'Administracja' ELSE (100+staff_no)::text END FROM demo_staff;
INSERT INTO employee_working_hours(employee_id,day_of_week,start_time,end_time)
SELECT id,w,time '08:00',time '17:00' FROM demo_staff CROSS JOIN generate_series(0,4) w WHERE staff_no>0;
CREATE TEMP TABLE demo_services AS SELECT uuid_generate_v4() id,d.id institution_id,d.n,s.ord,s.name,s.duration FROM demo_inst d CROSS JOIN LATERAL (VALUES (1,d.s1,d.d1),(2,d.s2,d.d2),(3,d.s3,d.d3)) s(ord,name,duration);
INSERT INTO services(id,institution_id,name,description,standard_duration,max_queue_length,is_active)
SELECT id,institution_id,name,'Rezerwacja wizyty: '||name||'.',duration,30,true FROM demo_services;
INSERT INTO employee_services(employee_id,service_id)
SELECT e.id,s.id FROM demo_staff e JOIN demo_services s USING(n) WHERE e.staff_no>0;
-- Six historical visits per institution on recent weekdays; two future bookings.
-- Timestamps are UTC (naive), queue_date is the Warsaw calendar date.
CREATE TEMP TABLE demo_dates AS SELECT
 (SELECT min(d::date) FROM generate_series(CURRENT_DATE+1,CURRENT_DATE+7,interval '1 day') d WHERE extract(isodow FROM d)<=5) future_day,
 (SELECT max(d::date) FROM generate_series(CURRENT_DATE-7,CURRENT_DATE-1,interval '1 day') d WHERE extract(isodow FROM d)<=5) past_day;
CREATE TEMP TABLE demo_entries AS
SELECT uuid_generate_v4() id,s.institution_id,s.id service_id,u.id client_id,e.id employee_id,s.duration,dt.day queue_date,
 ((dt.day + time '09:00' + (k-1)*interval '60 minutes') AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'UTC' AS start_utc,
 CASE WHEN k<=6 THEN 'done'::queue_status ELSE 'waiting'::queue_status END status,k,s.n
FROM demo_inst i CROSS JOIN generate_series(1,8) k
JOIN demo_services s ON s.n=i.n AND s.ord=1+((k-1)%3)
JOIN demo_staff e ON e.n=i.n AND e.staff_no=1+((k-1)%2)
JOIN demo_users u ON u.role='client' AND u.person_no=1+((i.n*3+k-4)%24)
CROSS JOIN demo_dates dd CROSS JOIN LATERAL (SELECT CASE WHEN k<=6 THEN dd.past_day ELSE dd.future_day END "day") dt;
INSERT INTO queue_entries(id,institution_id,service_id,client_id,employee_id,queue_position,status,estimated_wait_time,queue_date,scheduled_at,estimated_start_at,initial_estimated_start_at,eta_updated_at,created_at,updated_at,confirmed_at,arrival_time)
SELECT id,institution_id,service_id,client_id,employee_id,CASE WHEN status='waiting' THEN 1 ELSE NULL END,status,0,queue_date,start_utc,start_utc,start_utc,now() AT TIME ZONE 'UTC',LEAST(start_utc-interval '1 day',now() AT TIME ZONE 'UTC'),now() AT TIME ZONE 'UTC',CASE WHEN status='done' THEN start_utc-interval '10 minutes' END,CASE WHEN status='done' THEN start_utc END FROM demo_entries;
INSERT INTO visits(queue_entry_id,client_id,employee_id,service_id,planned_start,planned_end,actual_start,actual_end,standard_duration,actual_duration,delay_duration,status)
SELECT id,client_id,employee_id,service_id,start_utc,start_utc+duration*interval '1 minute',start_utc,start_utc+duration*interval '1 minute',duration,duration,0,status FROM demo_entries WHERE status='done';
INSERT INTO institution_reviews(id,queue_entry_id,institution_id,client_id,rating,created_at)
SELECT uuid_generate_v4(),id,institution_id,client_id,CASE WHEN (k+n)%7=0 THEN 3 WHEN (k+n)%3=0 THEN 4 ELSE 5 END,(start_utc+duration*interval '1 minute') AT TIME ZONE 'UTC' FROM demo_entries WHERE status='done';
INSERT INTO notifications(user_id,title,message,is_read,created_at,event_key)
SELECT e.client_id,CASE WHEN e.status='done' THEN 'Wizyta zakończona' ELSE 'Rezerwacja wizyty' END,CASE WHEN e.status='done' THEN 'Dziękujemy za wizytę w ' ELSE 'Zarezerwowano wizytę w ' END||i.name||'.',e.status='done',LEAST(e.start_utc+e.duration*interval '1 minute',now() AT TIME ZONE 'UTC'),'demo-v2:'||e.id FROM demo_entries e JOIN demo_inst i ON i.id=e.institution_id;
-- Historical summaries derived from the generated visits.
INSERT INTO employee_statistics(employee_id,statistics_date,clients_served,average_visit_time,total_work_time,idle_time)
SELECT employee_id,queue_date,count(*)::int,round(avg(duration))::int,sum(duration)::int,0 FROM demo_entries WHERE status='done' GROUP BY employee_id,queue_date;
INSERT INTO daily_reports(institution_id,report_date,total_visits,done_visits,average_visit_time,finalized)
SELECT institution_id,queue_date,count(*)::int,count(*)::int,round(avg(duration))::int,true FROM demo_entries WHERE status='done' GROUP BY institution_id,queue_date;
SELECT 'new institutions' AS item,count(*) FROM demo_inst UNION ALL SELECT 'new services',count(*) FROM demo_services UNION ALL SELECT 'new accounts',count(*) FROM demo_users UNION ALL SELECT 'completed visits',count(*) FROM demo_entries WHERE status='done' UNION ALL SELECT 'future queue entries',count(*) FROM demo_entries WHERE status='waiting';
DROP TABLE demo_users,demo_inst,demo_staff,demo_services,demo_dates,demo_entries;
COMMIT;
