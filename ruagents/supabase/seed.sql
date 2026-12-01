-- =====================================================================
-- RUAGENTS — data awal
-- 1) Buat dulu 2 user di Supabase → Authentication → Users → "Add user"
--    (centang "Auto Confirm User").
-- 2) GANTI dua email di bawah dengan email yang kamu pakai.
-- 3) Jalankan file ini di SQL Editor.
-- =====================================================================

-- ↓↓↓ GANTI 'kiranamhrrr@gmail.com' dan chirooan@gmail.com' di dua insert ini ↓↓↓
insert into public.profiles (id, name, avatar, role, device)
select id, 'Kira', 'kira', 'owner', 'ios' from auth.users where email = 'kiranamhrrr@gmail.com'
on conflict (id) do update set name = excluded.name, avatar = excluded.avatar, role = excluded.role, device = excluded.device;

insert into public.profiles (id, name, avatar, role, device)
select id, 'Nofri', 'nofri', 'member', 'android' from auth.users where email = 'chirooan@gmail.com'
on conflict (id) do update set name = excluded.name, avatar = excluded.avatar, role = excluded.role, device = excluded.device;

-- Brand awal (warna bisa diubah nanti di aplikasi)
with k as (select id from public.profiles where name = 'Kira' limit 1),
     n as (select id from public.profiles where name = 'Nofri' limit 1)
insert into public.brands (name, ink, bg, schedule, target_min, target_max,
                           default_creator, default_talent, default_uploader,
                           default_deadline, default_shoot, sort)
select v.name, v.ink, v.bg, v.schedule, v.tmin, v.tmax,
       case v.creator when 'K' then (select id from k) else (select id from n) end,
       case v.talent  when 'N' then (select id from n) when 'K' then (select id from k) else null end,
       case v.uploader when 'K' then (select id from k) else (select id from n) end,
       v.deadline::time, v.shoot::time, v.sort
from (values
  ('Joki Proyek', '#D35F27', '#FFE1CF', 'daily',  3, 3, 'K', '-', 'K', '19:00', null,    1),
  ('Solvely',     '#4F5FE0', '#DDE2FF', 'daily',  1, 2, 'K', 'N', 'N', '18:00', '10:30', 2),
  ('Goprep',      '#1A8259', '#D3F2E3', 'daily',  1, 2, 'K', '-', 'K', '20:00', null,    3),
  ('CSCA ID',     '#7E4FCC', '#E8DDFA', 'weekly', 1, 1, 'K', '-', 'K', '19:00', null,    4),
  ('Omongin ID',  '#B23F82', '#F7DCEC', 'flex',   3, 4, 'K', 'N', 'K', '21:00', '14:30', 5),
  ('Fabs Co',     '#8A6600', '#FBEFB8', 'flex',   5, 5, 'K', '-', 'K', '19:00', null,    6),
  ('Picsart',     '#157F8A', '#D2F1F4', 'daily',  1, 2, 'K', '-', 'K', '17:00', null,    7),
  ('Yope',        '#D23F46', '#FFDADB', 'daily',  2, 2, 'N', '-', 'N', '21:00', null,    8)
) as v(name, ink, bg, schedule, tmin, tmax, creator, talent, uploader, deadline, shoot, sort)
where not exists (select 1 from public.brands b where b.name = v.name);

-- Bikin tugas hari ini
select public.generate_tasks();
