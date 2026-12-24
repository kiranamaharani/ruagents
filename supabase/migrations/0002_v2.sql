-- =====================================================================
-- RUAGENTS v2 — jalankan SEKALI di Supabase → SQL Editor (aman dijalankan ulang)
-- Isi: Draft & Edit di timeline, tahapan konten, Skip otomatis, brief brand,
-- link per platform, bank ide, tempat sampah 7 hari, tab Duit + data UGC Earnings Tracker
-- =====================================================================

-- ---------- 1. Timeline: Draft, Warm-up, Shooting, Edit, Upload ----------
alter table public.profiles add column if not exists draft_minutes int not null default 120;  -- draft H-? menit sebelum shooting
alter table public.profiles add column if not exists edit_minutes  int not null default 60;   -- edit ? menit setelah shooting

alter table public.talent_reminders drop constraint if exists talent_reminders_kind_check;
alter table public.talent_reminders add constraint talent_reminders_kind_check
  check (kind in ('draft','warmup','shooting','edit','upload'));

create or replace function public.sync_talent_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'Asia/Jakarta';
  shoot timestamptz;
  wm int; dm int; em int;
  done_ boolean := new.status in ('done','skipped');
begin
  if new.talent_id is null or new.deleted_at is not null then
    delete from talent_reminders where task_id = new.id and not done;
    return new;
  end if;

  select warmup_minutes into wm from profiles where id = new.talent_id;
  select draft_minutes, edit_minutes into dm, em from profiles where id = coalesce(new.creator_id, new.talent_id);
  shoot := ((new.date + coalesce(new.shoot_time, (new.due_time - interval '4 hours')::time))::timestamp at time zone tz);

  insert into talent_reminders (task_id, person_id, kind, remind_at, done) values
    (new.id, coalesce(new.creator_id, new.talent_id), 'draft', shoot - make_interval(mins => coalesce(dm, 120)), done_),
    (new.id, new.talent_id, 'warmup',   shoot - make_interval(mins => coalesce(wm, 30)), done_),
    (new.id, new.talent_id, 'shooting', shoot, done_),
    (new.id, coalesce(new.creator_id, new.talent_id), 'edit', shoot + make_interval(mins => coalesce(em, 60)), done_),
    (new.id, coalesce(new.uploader_id, new.talent_id), 'upload', ((new.due_date + new.due_time)::timestamp at time zone tz) - interval '30 minutes', done_)
  on conflict (task_id, kind) do update
    set person_id = excluded.person_id,
        remind_at = excluded.remind_at,
        pushed_at = case when talent_reminders.remind_at <> excluded.remind_at then null else talent_reminders.pushed_at end;
  return new;
end $$;

-- ---------- 2. Tugas: Skip, tahapan, revisi, link per platform, tempat sampah ----------
alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check check (status in ('todo','in_progress','ready','done','skipped'));
alter table public.tasks add column if not exists stage text check (stage in ('script','shooting','edit','review','brand_review','revision','upload'));
alter table public.tasks add column if not exists revisions int not null default 0;
alter table public.tasks add column if not exists links jsonb not null default '{}'::jsonb;
alter table public.tasks add column if not exists deleted_at timestamptz;
create index if not exists tasks_deleted_idx on public.tasks(deleted_at);

drop trigger if exists tasks_talent on public.tasks;
create trigger tasks_talent
after insert or update of talent_id, uploader_id, creator_id, shoot_time, due_time, due_date, date, deleted_at on public.tasks
for each row execute function public.sync_talent_reminders();

create or replace function public.tasks_done_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('done','skipped') and old.status not in ('done','skipped') then
    update talent_reminders set done = true where task_id = new.id and not done;
  end if;
  return new;
end $$;

-- ---------- 3. Brand: brief & skip otomatis ----------
alter table public.brands add column if not exists brief jsonb not null default '{}'::jsonb;
alter table public.brands add column if not exists skip_missed boolean;
update public.brands set skip_missed = (schedule = 'daily') where skip_missed is null;
alter table public.brands alter column skip_missed set default true;
alter table public.brands alter column skip_missed set not null;

-- generate_tasks: + skip tugas harian yang kelewat, + kosongin tempat sampah > 7 hari
create or replace function public.generate_tasks(p_day date default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  d date := coalesce(p_day, (now() at time zone 'Asia/Jakarta')::date);
  wk_start date := date_trunc('week', d)::date;
  wk_end date := date_trunc('week', d)::date + 6;
  b record;
  i int;
  k text;
  n int := 0;
begin
  if auth.uid() is not null and not is_member() then
    raise exception 'not a member';
  end if;

  for b in
    select * from brands
    where status = 'active' and (deal_until is null or deal_until >= d)
  loop
    for i in 1..b.target_min loop
      if b.schedule = 'daily' then
        k := b.id || ':' || d || ':' || i;
        insert into tasks (brand_id, title, date, due_date, due_time, shoot_time,
                           creator_id, talent_id, uploader_id, gen_key)
        select b.id, b.name || ' – Post ' || i, d, d, b.default_deadline, b.default_shoot,
               b.default_creator, b.default_talent, b.default_uploader, k
        where not exists (select 1 from gen_tombstones g where g.gen_key = k)
        on conflict (gen_key) do nothing;
      else
        k := b.id || ':w' || wk_start || ':' || i;
        insert into tasks (brand_id, title, date, due_date, due_time, shoot_time,
                           creator_id, talent_id, uploader_id, gen_key)
        select b.id, b.name || ' – Post ' || i,
               greatest(d, wk_start + ((i - 1) * 7 / b.target_min)), wk_end, b.default_deadline, b.default_shoot,
               b.default_creator, b.default_talent, b.default_uploader, k
        where not exists (select 1 from gen_tombstones g where g.gen_key = k)
        on conflict (gen_key) do nothing;
      end if;
      if found then n := n + 1; end if;
    end loop;
  end loop;

  -- tugas otomatis yang lewat deadline di brand "skip otomatis" → Skip (tetap kecatat di statistik)
  update tasks t set status = 'skipped'
  from brands br
  where t.brand_id = br.id and br.skip_missed and not t.is_custom
    and t.status not in ('done','skipped') and t.deleted_at is null and t.due_date < d;

  -- tempat sampah: hapus permanen setelah 7 hari
  delete from tasks where deleted_at is not null and deleted_at < now() - interval '7 days';
  return n;
end $$;

-- ---------- 4. Bank ide ----------
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text not null default '',
  brand_id uuid references public.brands(id) on delete set null,
  used_task_id uuid references public.tasks(id) on delete set null,
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- 5. Duit (UGC earnings) ----------
create table if not exists public.earn_brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount numeric(14,2) not null default 0,
  currency text not null default 'USD' check (currency in ('USD','IDR')),
  status text not null default 'masuk' check (status in ('masuk','pending','frozen')),
  owner_id uuid references public.profiles(id),
  brand_id uuid references public.brands(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.earn_history (
  id uuid primary key default gen_random_uuid(),
  earn_brand_id uuid not null references public.earn_brands(id) on delete cascade,
  kind text not null default 'add' check (kind in ('add','edit','new')),
  amount numeric(14,2) not null,          -- perubahan, dalam mata uang brand
  paid_amount numeric(14,2) not null,     -- nominal yang diketik
  paid_currency text not null check (paid_currency in ('USD','IDR')),
  currency text not null check (currency in ('USD','IDR')),
  after numeric(14,2) not null,
  status text check (status in ('masuk','pending','frozen')),
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists earn_history_brand_idx on public.earn_history(earn_brand_id, created_at desc);
create table if not exists public.earn_settings (
  id int primary key default 1 check (id = 1),
  usd_rate numeric(12,2) not null default 18438
);
insert into public.earn_settings (id, usd_rate) values (1, 18438) on conflict (id) do nothing;

-- ---------- 6. RLS & realtime tabel baru ----------
alter table public.ideas enable row level security;
alter table public.earn_brands enable row level security;
alter table public.earn_history enable row level security;
alter table public.earn_settings enable row level security;
drop policy if exists "ideas all" on public.ideas;
create policy "ideas all" on public.ideas for all using (is_member()) with check (is_member());
drop policy if exists "earn brands all" on public.earn_brands;
create policy "earn brands all" on public.earn_brands for all using (is_member()) with check (is_member());
drop policy if exists "earn history all" on public.earn_history;
create policy "earn history all" on public.earn_history for all using (is_member()) with check (is_member());
drop policy if exists "earn settings all" on public.earn_settings;
create policy "earn settings all" on public.earn_settings for all using (is_member()) with check (is_member());
-- soft delete tugas lewat update (member boleh update tugas), hapus permanen tetap owner
do $$
begin
  begin alter publication supabase_realtime add table public.ideas; exception when others then null; end;
  begin alter publication supabase_realtime add table public.earn_brands; exception when others then null; end;
  begin alter publication supabase_realtime add table public.earn_history; exception when others then null; end;
  begin alter publication supabase_realtime add table public.earn_settings; exception when others then null; end;
end $$;

-- ---------- 7. Pindahin data UGC Earnings Tracker (sekali, nggak dobel) ----------
do $$
declare
  kira uuid := (select id from profiles where role = 'owner' order by created_at limit 1);
  r record;
  eid uuid;
begin
  if exists (select 1 from earn_brands) then return; end if;
  for r in select * from (values
    ('Astra AI + JobStep', 1513.67, 'USD', 10),
    ('Picsart',            907,     'USD', 9),
    ('Varenchat',          25,      'USD', 8),
    ('Kaleidly',           84,      'USD', 7),
    ('GoPrep',             48,      'USD', 6),
    ('Bleam AI',           1090000, 'IDR', 5),
    ('Omongin.id',         357000,  'IDR', 4),
    ('CSCA.ID',            1200000, 'IDR', 3),
    ('Fabs & Co',          500000,  'IDR', 2),
    ('Solvely',            27,      'USD', 1)
  ) as v(name, amt, cur, ord)
  loop
    insert into earn_brands (name, amount, currency, status, owner_id, brand_id, created_at)
    values (r.name, r.amt, r.cur, 'masuk', kira,
            (select b.id from brands b where b.status <> 'deleted'
               and regexp_replace(lower(b.name), '[^a-z0-9]', '', 'g') = regexp_replace(lower(r.name), '[^a-z0-9]', '', 'g') limit 1),
            timestamptz '2026-12-16 21:00+07' + make_interval(mins => r.ord))
    returning id into eid;
  end loop;
  -- riwayat dari tracker lama
  insert into earn_history (earn_brand_id, kind, amount, paid_amount, paid_currency, currency, after, status, created_by, created_at)
  select e.id, h.kind, h.x, h.n, h.pc, h.cur, h.after, 'masuk', kira, h.at
  from (values
    ('Picsart', 'add', 27, 27, 'USD', 'USD', 833, timestamptz '2026-12-16 21:33:13+07'),
    ('Astra AI + JobStep', 'add', 61.83, 61.83, 'USD', 'USD', 1448.59, timestamptz '2026-12-16 21:33:36+07'),
    ('Picsart', 'edit', 74, 74, 'USD', 'USD', 907, timestamptz '2026-12-20 16:30:17+07'),
    ('Kaleidly', 'edit', 36, 36, 'USD', 'USD', 84, timestamptz '2026-12-20 16:31:49+07'),
    ('Astra AI + JobStep', 'add', 65.08, 1200000, 'IDR', 'USD', 1513.67, timestamptz '2026-12-20 16:33:48+07')
  ) as h(name, kind, x, n, pc, cur, after, at)
  join earn_brands e on e.name = h.name;
end $$;

-- Cek: select name, amount, currency, brand_id is not null as nyambung from earn_brands order by created_at desc;

-- ---------- 8. Terapkan ke data yang ada ----------
-- bikin ulang timeline (Draft/Edit) buat tugas yang belum beres mulai hari ini
update public.tasks set talent_id = talent_id
where talent_id is not null and status not in ('done','skipped') and deleted_at is null
  and date >= (now() at time zone 'Asia/Jakarta')::date;
-- jalanin skip otomatis sekarang (overdue lama di brand harian jadi Skip)
select public.generate_tasks();
