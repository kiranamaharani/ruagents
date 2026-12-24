-- =====================================================================
-- RUAGENTS — jadwal otomatis (jalankan SETELAH Edge Function `send-push` di-deploy)
-- Ganti 2 nilai di bagian "GANTI" lalu jalankan di SQL Editor.
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ↓↓↓ GANTI ↓↓↓
select vault.create_secret('https://PROJECT-REF.supabase.co', 'ruagents_project_url');
select vault.create_secret('CRON_SECRET_YANG_SAMA_DENGAN_DI_EDGE_FUNCTION', 'ruagents_cron_secret');
-- ↑↑↑ GANTI ↑↑↑

-- 00:00 WIB (= 17:00 UTC): generate tugas harian & mingguan
select cron.schedule('ruagents-generate', '0 17 * * *', $$ select public.generate_tasks(); $$);

-- Tiap menit: kirim push (talent reminder, reminder dari pasangan,
-- daily briefing / progress / end-of-day, deadline mendekat)
select cron.schedule('ruagents-push', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'ruagents_project_url') || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'ruagents_cron_secret')
    ),
    body := '{}'::jsonb
  );
$$);

-- Cek jadwal:      select * from cron.job;
-- Cek hasil run:   select * from cron.job_run_details order by start_time desc limit 20;
-- Hapus jadwal:    select cron.unschedule('ruagents-push');
