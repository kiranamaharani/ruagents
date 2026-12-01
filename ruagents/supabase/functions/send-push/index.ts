// RUAGENTS — Edge Function `send-push`
// Dipanggil tiap menit oleh pg_cron (lihat supabase/cron.sql).
// Mengirim Web Push ke HP Kira (iPhone) & Nofri (Android):
//   1. Reminder talent (Warm-up / Shooting / Upload)
//   2. Reminder yang dikirim Kira ⇄ Nofri (+ ulang tiap X menit sampai "Siap!")
//   3. Notifikasi harian: briefing, mulai kerja, progress, sisa tugas, review malam
//   4. Deadline ≤ 60 menit lagi
//
// Secrets yang perlu diisi (Edge Functions → Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mis. mailto:kamu@email.com), CRON_SECRET
// SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY sudah otomatis tersedia.

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false }
});
webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@ruagents.app',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!
);

const OFFSET = 7 * 3600 * 1000; // WIB
const wib = (d: Date) => new Date(d.getTime() + OFFSET).toISOString();
const KIND: Record<string, string> = { warmup: 'Warm-up', shooting: 'Shooting', upload: 'Upload' };
const MAX_REPEAT = 8;

type Payload = { title: string; body: string; tag?: string; url?: string; sticky?: boolean };

async function pushTo(userId: string, p: Payload): Promise<number> {
  const { data: subs } = await sb.from('push_subscriptions').select('*').eq('user_id', userId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(p),
        { TTL: 3600, urgency: 'high' }
      );
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from('push_subscriptions').delete().eq('id', s.id);
      else console.error('push error', e?.statusCode, e?.body || e?.message);
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (secret && req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });

  const now = new Date();
  const nowIso = now.toISOString();
  const w = wib(now);
  const today = w.slice(0, 10);
  const hm = w.slice(11, 16);
  const log: string[] = [];

  // ---------- 1. reminder talent ----------
  const since = new Date(now.getTime() - 2 * 3600e3).toISOString();
  const { data: tr } = await sb
    .from('talent_reminders')
    .select('id, kind, person_id, remind_at, task:tasks(title, status)')
    .lte('remind_at', nowIso).gte('remind_at', since)
    .is('pushed_at', null).eq('done', false);
  for (const r of (tr ?? []) as any[]) {
    if (r.task?.status !== 'done') {
      await pushTo(r.person_id, { title: `${KIND[r.kind]} sekarang!`, body: r.task?.title || '', tag: 'talent-' + r.id, url: '/', sticky: true });
      log.push('talent ' + r.id);
    }
    await sb.from('talent_reminders').update({ pushed_at: nowIso }).eq('id', r.id);
  }
  // yang kelewat lama (mis. cron mati) jangan dikirim mundur
  await sb.from('talent_reminders').update({ pushed_at: nowIso }).lt('remind_at', since).is('pushed_at', null);

  // ---------- 2. reminder dari pasangan ----------
  const { data: ms } = await sb
    .from('messages')
    .select('*, sender:profiles!messages_from_id_fkey(name), task:tasks(status)')
    .lte('send_at', nowIso).is('acked_at', null).lt('push_count', MAX_REPEAT)
    .gte('send_at', new Date(now.getTime() - 24 * 3600e3).toISOString());
  for (const m of (ms ?? []) as any[]) {
    if (m.task?.status === 'done' && m.push_count > 0) continue;
    const last = m.last_pushed_at ? new Date(m.last_pushed_at).getTime() : 0;
    const due = !last || (m.repeat_minutes && now.getTime() - last >= m.repeat_minutes * 60000 - 20000);
    if (!due) continue;
    await pushTo(m.to_id, {
      title: (m.push_count > 0 ? '🔁 ' : '') + 'Reminder dari ' + (m.sender?.name || 'pasangan'),
      body: m.body, tag: 'msg-' + m.id, url: '/?inbox=1', sticky: true
    });
    await sb.from('messages').update({ push_count: m.push_count + 1, last_pushed_at: nowIso }).eq('id', m.id);
    log.push('msg ' + m.id);
  }

  // ---------- 3. notifikasi harian ----------
  const { data: profiles } = await sb.from('profiles').select('*');
  for (const p of (profiles ?? []) as any[]) {
    const rt = p.reminder_times || {};
    for (const key of ['brief', 'start', 'check', 'remain', 'eod']) {
      const cfg = rt[key];
      if (!cfg?.on || !cfg.time) continue;
      // jalan kalau jamnya sudah lewat ≤ 10 menit & belum dikirim hari ini
      const [h, mi] = cfg.time.split(':').map(Number);
      const [nh, nm] = hm.split(':').map(Number);
      const diff = nh * 60 + nm - (h * 60 + mi);
      if (diff < 0 || diff > 10) continue;
      const { error: dup } = await sb.from('notify_log').insert({ user_id: p.id, key, day: today });
      if (dup) continue; // sudah dikirim

      const isOwner = p.role === 'owner';
      let q = sb.from('tasks').select('id,title,status,date,due_date,due_time,talent_id').lte('date', today).gte('due_date', today);
      if (!isOwner) q = q.or(`creator_id.eq.${p.id},uploader_id.eq.${p.id}`);
      const { data: tl } = await q;
      const list = (tl ?? []) as any[];
      let oq = sb.from('tasks').select('id', { count: 'exact', head: true }).lt('due_date', today).neq('status', 'done');
      if (!isOwner) oq = oq.or(`creator_id.eq.${p.id},uploader_id.eq.${p.id}`);
      const { count: overdue } = await oq;
      const { count: shoots } = await sb.from('talent_reminders').select('id', { count: 'exact', head: true })
        .eq('person_id', p.id).eq('kind', 'shooting')
        .gte('remind_at', new Date(Date.parse(today + 'T00:00:00Z') - OFFSET).toISOString())
        .lt('remind_at', new Date(Date.parse(today + 'T00:00:00Z') - OFFSET + 86400e3).toISOString());
      const done = list.filter((t) => t.status === 'done').length;
      const left = list.length - done;
      const first = list.filter((t) => t.status !== 'done').sort((a, b) => a.due_time.localeCompare(b.due_time))[0];
      const od = overdue || 0;
      const msg: Record<string, Payload> = {
        brief: { title: `Pagi, ${p.name}! ☀️`, body: `${list.length} tugas hari ini${od ? ` · ${od} overdue` : ''}${shoots ? ` · ${shoots} sesi talent` : ''}` },
        start: { title: 'Waktunya mulai!', body: first ? `Pertama: ${first.title} (deadline ${first.due_time.slice(0, 5)})` : 'Belum ada tugas terbuka. Santai dulu!' },
        check: { title: 'Progress check', body: `${done} dari ${list.length} beres. ${left ? 'Semangat!' : 'Mantap, semua beres!'}` },
        remain: { title: 'Sisa tugas hari ini', body: left ? `Masih ${left} lagi${first ? `, mulai dari ${first.title}` : ''}.` : 'Semua beres. Keren!' },
        eod: { title: 'Review malam', body: `${done}/${list.length} beres hari ini.${left ? ` ${left} yang belum bakal pindah ke Overdue besok.` : ' Istirahat yang cukup!'}` }
      };
      if ((key === 'remain' || key === 'check') && list.length === 0) continue;
      await pushTo(p.id, { ...msg[key], tag: 'daily-' + key, url: '/' });
      log.push(`daily ${key} ${p.name}`);
    }
  }

  // ---------- 4. deadline ≤ 60 menit ----------
  const soon = wib(new Date(now.getTime() + 60 * 60000)).slice(11, 16);
  if (soon > hm) {
    const { data: dl } = await sb.from('tasks').select('id,title,due_time,creator_id,uploader_id')
      .eq('due_date', today).neq('status', 'done').is('due_notified_at', null)
      .gte('due_time', hm + ':00').lte('due_time', soon + ':00');
    for (const t of (dl ?? []) as any[]) {
      const to = new Set([t.creator_id, t.uploader_id].filter(Boolean));
      for (const uid of to) await pushTo(uid as string, { title: `Deadline jam ${t.due_time.slice(0, 5)}`, body: t.title, tag: 'due-' + t.id, url: '/?tab=tasks' });
      await sb.from('tasks').update({ due_notified_at: nowIso }).eq('id', t.id);
      log.push('due ' + t.id);
    }
  }

  return new Response(JSON.stringify({ ok: true, at: w, log }), { headers: { 'Content-Type': 'application/json' } });
});
