-- =====================================================================
-- RUAGENTS — database schema
-- Jalankan seluruh file ini di Supabase → SQL Editor (sekali saja).
-- Zona waktu aplikasi: Asia/Jakarta (WIB).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- PROFILES (Kira & Nofri) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  avatar text not null default 'kira' check (avatar in ('kira','nofri')),
  role text not null default 'member' check (role in ('owner','member')),
  device text check (device in ('ios','android','desktop')),
  warmup_minutes int not null default 30,
  reminder_times jsonb not null default '{
    "brief":  {"on": true, "time": "08:00"},
    "start":  {"on": true, "time": "09:00"},
    "check":  {"on": true, "time": "12:00"},
    "remain": {"on": true, "time": "17:00"},
    "eod":    {"on": true, "time": "21:00"}
  }'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid())
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'owner')
$$;

-- ---------- BRANDS ----------
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  ink text not null default '#4F7300',
  bg text not null default '#E6F6BC',
  schedule text not null default 'daily' check (schedule in ('daily','weekly','flex')),
  target_min int not null default 1 check (target_min >= 1),
  target_max int not null default 1,
  default_creator uuid references public.profiles(id),
  default_talent uuid references public.profiles(id),
  default_uploader uuid references public.profiles(id),
  default_deadline time not null default '20:00',
  default_shoot time,
  deal_until date,
  status text not null default 'active' check (status in ('active','archived','deleted')),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  constraint target_range check (target_max >= target_min)
);

-- ---------- TASKS ----------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references public.brands(id) on delete cascade,
  title text not null,
  date date not null,                      -- hari rencana (bisa dipindah di kalender)
  due_date date not null,                  -- batas akhir; lewat ini = Overdue
  due_time time not null default '20:00',
  shoot_time time,                         -- jam shooting kalau ada talent
  creator_id uuid references public.profiles(id),
  talent_id uuid references public.profiles(id),
  uploader_id uuid references public.profiles(id),
  status text not null default 'todo' check (status in ('todo','in_progress','ready','done')),
  notes text not null default '',
  drive_url text not null default '',
  reference_url text not null default '',
  published_url text not null default '',
  is_custom boolean not null default false,
  gen_key text unique,                     -- mencegah tugas otomatis dobel
  completed_at timestamptz,
  due_notified_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_date_idx on public.tasks(date);
create index if not exists tasks_due_idx on public.tasks(due_date);
create index if not exists tasks_status_idx on public.tasks(status);

-- ---------- TALENT REMINDERS (otomatis dari tasks.talent_id) ----------
create table if not exists public.talent_reminders (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  person_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('warmup','shooting','upload')),
  remind_at timestamptz not null,
  done boolean not null default false,
  pushed_at timestamptz,
  unique (task_id, kind)
);
create index if not exists tr_remind_idx on public.talent_reminders(remind_at);

-- ---------- MESSAGES (reminder yang dikirim Kira ⇄ Nofri) ----------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles(id),
  to_id uuid not null references public.profiles(id),
  task_id uuid references public.tasks(id) on delete set null,
  kind text not null default 'custom',
  body text not null,
  send_at timestamptz not null default now(),
  repeat_minutes int,
  acked_at timestamptz,
  push_count int not null default 0,
  last_pushed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists messages_to_idx on public.messages(to_id, send_at);

-- ---------- PUSH SUBSCRIPTIONS ----------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- log notifikasi terjadwal (biar nggak dobel)
create table if not exists public.notify_log (
  user_id uuid not null references public.profiles(id) on delete cascade,
  key text not null,
  day date not null,
  primary key (user_id, key, day)
);

-- =====================================================================
-- TRIGGERS
-- =====================================================================

-- status → completed_at, updated_at
create or replace function public.tasks_before_write() returns trigger
language plpgsql as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  if new.due_date < new.date and tg_op = 'UPDATE' and new.date is distinct from old.date then
    new.due_date := new.date;             -- pindah ke depan → deadline ikut
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tasks_before_write on public.tasks;
create trigger tasks_before_write before insert or update on public.tasks
for each row execute function public.tasks_before_write();

-- buat / sinkron reminder talent (Warm-up, Shooting, Upload)
create or replace function public.sync_talent_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'Asia/Jakarta';
  shoot timestamptz;
  wm int;
begin
  if new.talent_id is null then
    delete from talent_reminders where task_id = new.id and not done;
    return new;
  end if;

  select warmup_minutes into wm from profiles where id = new.talent_id;
  shoot := ((new.date + coalesce(new.shoot_time, (new.due_time - interval '4 hours')::time))::timestamp at time zone tz);

  insert into talent_reminders (task_id, person_id, kind, remind_at) values
    (new.id, new.talent_id, 'warmup',   shoot - make_interval(mins => coalesce(wm, 30))),
    (new.id, new.talent_id, 'shooting', shoot)
  on conflict (task_id, kind) do update
    set person_id = excluded.person_id,
        remind_at = excluded.remind_at,
        pushed_at = case when talent_reminders.remind_at <> excluded.remind_at then null else talent_reminders.pushed_at end;

  if new.uploader_id = new.talent_id then
    insert into talent_reminders (task_id, person_id, kind, remind_at)
    values (new.id, new.talent_id, 'upload', ((new.due_date + new.due_time)::timestamp at time zone tz) - interval '30 minutes')
    on conflict (task_id, kind) do update
      set person_id = excluded.person_id,
          remind_at = excluded.remind_at,
          pushed_at = case when talent_reminders.remind_at <> excluded.remind_at then null else talent_reminders.pushed_at end;
  else
    delete from talent_reminders where task_id = new.id and kind = 'upload' and not done;
  end if;
  return new;
end $$;

drop trigger if exists tasks_talent on public.tasks;
create trigger tasks_talent
after insert or update of talent_id, uploader_id, shoot_time, due_time, due_date, date on public.tasks
for each row execute function public.sync_talent_reminders();

-- tugas selesai → reminder upload ikut selesai
create or replace function public.tasks_done_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'done' and old.status <> 'done' then
    update talent_reminders set done = true where task_id = new.id and kind = 'upload';
  end if;
  return new;
end $$;

drop trigger if exists tasks_done on public.tasks;
create trigger tasks_done after update of status on public.tasks
for each row execute function public.tasks_done_reminders();

-- tugas otomatis yang dihapus manual tidak dibuat ulang
create table if not exists public.gen_tombstones (gen_key text primary key, deleted_at timestamptz not null default now());

create or replace function public.tasks_tombstone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.gen_key is not null then
    insert into gen_tombstones (gen_key) values (old.gen_key) on conflict do nothing;
  end if;
  return old;
end $$;

drop trigger if exists tasks_tombstone on public.tasks;
create trigger tasks_tombstone after delete on public.tasks
for each row execute function public.tasks_tombstone();

-- =====================================================================
-- AUTO-GENERATE TUGAS
-- Harian: target_min tugas per hari (Brand – Post 1..n).
-- Mingguan / fleksibel: target_min tugas per minggu, deadline hari Minggu.
-- Aman dipanggil berkali-kali (gen_key unik). Tugas lama TIDAK pernah dihapus.
-- =====================================================================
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
        -- disebar rata dalam seminggu (mis. 3/minggu → Sen, Rab, Jum); bisa digeser di kalender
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
  return n;
end $$;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.tasks enable row level security;
alter table public.talent_reminders enable row level security;
alter table public.messages enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notify_log enable row level security;
alter table public.gen_tombstones enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select using (is_member());
drop policy if exists "profiles update self" on public.profiles;
create policy "profiles update self" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "brands read" on public.brands;
create policy "brands read" on public.brands for select using (is_member());
drop policy if exists "brands owner write" on public.brands;
create policy "brands owner write" on public.brands for all using (is_owner()) with check (is_owner());

drop policy if exists "tasks read" on public.tasks;
create policy "tasks read" on public.tasks for select using (is_member());
drop policy if exists "tasks insert" on public.tasks;
create policy "tasks insert" on public.tasks for insert with check (is_member());
drop policy if exists "tasks update" on public.tasks;
create policy "tasks update" on public.tasks for update using (is_member()) with check (is_member());
drop policy if exists "tasks delete" on public.tasks;
create policy "tasks delete" on public.tasks for delete using (is_owner() or (is_custom and created_by = auth.uid()));

drop policy if exists "tr read" on public.talent_reminders;
create policy "tr read" on public.talent_reminders for select using (is_member());
drop policy if exists "tr update" on public.talent_reminders;
create policy "tr update" on public.talent_reminders for update using (is_member()) with check (is_member());

drop policy if exists "msg read" on public.messages;
create policy "msg read" on public.messages for select using (from_id = auth.uid() or to_id = auth.uid());
drop policy if exists "msg send" on public.messages;
create policy "msg send" on public.messages for insert with check (from_id = auth.uid() and is_member());
drop policy if exists "msg update" on public.messages;
create policy "msg update" on public.messages for update using (from_id = auth.uid() or to_id = auth.uid());

drop policy if exists "push own" on public.push_subscriptions;
create policy "push own" on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- notify_log: tanpa policy → hanya service role (Edge Function)

grant execute on function public.generate_tasks(date) to authenticated;

-- =====================================================================
-- REALTIME
-- =====================================================================
do $$
begin
  begin alter publication supabase_realtime add table public.tasks; exception when others then null; end;
  begin alter publication supabase_realtime add table public.brands; exception when others then null; end;
  begin alter publication supabase_realtime add table public.talent_reminders; exception when others then null; end;
  begin alter publication supabase_realtime add table public.messages; exception when others then null; end;
  begin alter publication supabase_realtime add table public.profiles; exception when others then null; end;
end $$;
