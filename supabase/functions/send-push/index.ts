// RUAGENTS — Edge Function `send-push` (v2)
// - Dipanggil tiap menit oleh pg_cron (header x-cron-secret) → kirim semua push yang jatuh tempo.
// - Dipanggil dari aplikasi dengan login user + body {"mode":"test"} → kirim push tes ke HP user itu
//   dan kembalikan hasil per perangkat (buat ngecek push beneran nyampe).
// Web Push dienkripsi pakai WebCrypto bawaan (RFC 8291 + VAPID), tanpa library tambahan.
//
// Secrets (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET
// SUPABASE_URL, SUPABASE_ANON_KEY & SUPABASE_SERVICE_ROLE_KEY otomatis tersedia.

import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const sb = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY') || '';
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY') || '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@ruagents.app';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// ===================== WEB PUSH (WebCrypto) — BEGIN =====================
const enc = new TextEncoder();
function b64uToBytes(s: string): Uint8Array {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64u(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

let vapidKeyPromise: Promise<CryptoKey> | null = null;
function vapidSigningKey(): Promise<CryptoKey> {
  if (!vapidKeyPromise) {
    const pub = b64uToBytes(VAPID_PUBLIC);
    const jwk = { kty: 'EC', crv: 'P-256', d: VAPID_PRIVATE, x: bytesToB64u(pub.slice(1, 33)), y: bytesToB64u(pub.slice(33, 65)), ext: true };
    vapidKeyPromise = crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  }
  return vapidKeyPromise;
}
async function vapidJwt(audience: string, nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const header = bytesToB64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = bytesToB64u(enc.encode(JSON.stringify({ aud: audience, exp: nowSec + 12 * 3600, sub: VAPID_SUBJECT })));
  const unsigned = header + '.' + payload;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await vapidSigningKey(), enc.encode(unsigned)));
  return unsigned + '.' + bytesToB64u(sig);
}
/** Enkripsi payload untuk satu subscription (aes128gcm, RFC 8291) */
async function encryptPayload(p256dh: string, authSecret: string, plaintext: Uint8Array): Promise<Uint8Array> {
  const uaPublic = b64uToBytes(p256dh);
  const auth = b64uToBytes(authSecret);
  const asKeys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asKeys.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asKeys.privateKey, 256));
  const prkKey = await hmac(auth, shared);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(plaintext, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}
async function sendWebPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: string, ttl = 3600) {
  const url = new URL(sub.endpoint);
  const body = await encryptPayload(sub.p256dh, sub.auth, enc.encode(payload));
  const jwt = await vapidJwt(url.origin);
  return fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: String(ttl),
      Urgency: 'high',
      Authorization: `vapid t=${jwt}, k=${VAPID_PUBLIC}`
    },
    body
  });
}
// ===================== WEB PUSH (WebCrypto) — END =======================

const OFFSET = 7 * 3600 * 1000; // WIB
const wib = (d: Date) => new Date(d.getTime() + OFFSET).toISOString();
const KIND: Record<string, string> = { draft: 'Draft / script', warmup: 'Warm-up', shooting: 'Shooting', edit: 'Edit', upload: 'Upload' };
const MAX_REPEAT = 8;
const PLAN_MARK = '⟦plan⟧';
const cleanBody = (b: string) => (b.includes(PLAN_MARK) ? b.slice(0, b.indexOf(PLAN_MARK)).trim() : b);

type Payload = { title: string; body: string; tag?: string; url?: string; sticky?: boolean };
type Result = { device: string; ok: boolean; status?: number; error?: string };

function deviceName(ua: string | null, endpoint: string): string {
  const u = ua || '';
  if (/iphone|ipad/i.test(u) || endpoint.includes('push.apple.com')) return 'iPhone';
  if (/android/i.test(u) || endpoint.includes('fcm.googleapis.com')) return 'Android';
  if (/mac/i.test(u)) return 'Mac';
  if (/windows/i.test(u)) return 'Windows';
  return 'Browser';
}

async function pushTo(userId: string, p: Payload): Promise<Result[]> {
  const { data: subs } = await sb.from('push_subscriptions').select('*').eq('user_id', userId);
  const results: Result[] = [];
  for (const s of (subs ?? []) as any[]) {
    const device = deviceName(s.user_agent, s.endpoint);
    try {
      const res = await sendWebPush(s, JSON.stringify(p));
      if (res.status === 404 || res.status === 410) {
        await sb.from('push_subscriptions').delete().eq('id', s.id);
        results.push({ device, ok: false, status: res.status, error: 'Langganan kedaluwarsa — nyalakan push lagi di HP ini' });
      } else if (res.status >= 400) {
        const t = (await res.text()).slice(0, 200);
        console.error('push failed', res.status, t);
        results.push({ device, ok: false, status: res.status, error: t || res.statusText });
      } else {
        results.push({ device, ok: true, status: res.status });
      }
    } catch (e: any) {
      console.error('push error', e?.message || e);
      results.push({ device, ok: false, error: String(e?.message || e) });
    }
  }
  return results;
}

async function handleTest(req: Request): Promise<Response> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Belum login' }, 401);
  const { data: u, error } = await sb.auth.getUser(token);
  if (error || !u?.user) return json({ error: 'Sesi login tidak valid' }, 401);
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ error: 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY belum diisi di Secrets' }, 500);
  const results = await pushTo(u.user.id, { title: 'Tes dari server ✅', body: 'Kalau ini muncul, push RUAGENTS udah jalan!', tag: 'test-server', url: '/' });
  return json({ ok: results.some((r) => r.ok), devices: results.length, results });
}

async function handleTick(): Promise<Response> {
  const now = new Date();
  const nowIso = now.toISOString();
  const w = wib(now);
  const today = w.slice(0, 10);
  const hm = w.slice(11, 16);
  const log: string[] = [];

  // 1. reminder talent
  const since = new Date(now.getTime() - 2 * 3600e3).toISOString();
  const { data: tr } = await sb.from('talent_reminders')
    .select('id, kind, person_id, remind_at, task:tasks(title, status, deleted_at)')
    .lte('remind_at', nowIso).gte('remind_at', since).is('pushed_at', null).eq('done', false);
  for (const r of (tr ?? []) as any[]) {
    if (r.task && r.task.status !== 'done' && r.task.status !== 'skipped' && !r.task.deleted_at) {
      const res = await pushTo(r.person_id, { title: `${KIND[r.kind]} sekarang!`, body: r.task?.title || '', tag: 'talent-' + r.id, url: '/', sticky: true });
      log.push(`talent ${r.id} → ${res.filter((x) => x.ok).length}/${res.length}`);
    }
    await sb.from('talent_reminders').update({ pushed_at: nowIso }).eq('id', r.id);
  }
  await sb.from('talent_reminders').update({ pushed_at: nowIso }).lt('remind_at', since).is('pushed_at', null);

  // 2. reminder & permintaan dari pasangan
  const { data: ms } = await sb.from('messages')
    .select('*, sender:profiles!messages_from_id_fkey(name), task:tasks(status)')
    .lte('send_at', nowIso).is('acked_at', null).lt('push_count', MAX_REPEAT)
    .gte('send_at', new Date(now.getTime() - 24 * 3600e3).toISOString());
  for (const m of (ms ?? []) as any[]) {
    if (m.from_id === m.to_id && m.kind !== 'test') continue;
    if (m.task?.status === 'done' && m.push_count > 0) continue;
    const last = m.last_pushed_at ? new Date(m.last_pushed_at).getTime() : 0;
    const due = !last || (m.repeat_minutes && now.getTime() - last >= m.repeat_minutes * 60000 - 20000);
    if (!due) continue;
    const isPlan = m.kind === 'plan';
    const res = await pushTo(m.to_id, {
      title: isPlan ? `${m.sender?.name || 'Pasangan'} minta persetujuan` : (m.push_count > 0 ? '🔁 ' : '') + 'Reminder dari ' + (m.sender?.name || 'pasangan'),
      body: cleanBody(m.body), tag: 'msg-' + m.id, url: '/?inbox=1', sticky: true
    });
    await sb.from('messages').update({ push_count: m.push_count + 1, last_pushed_at: nowIso }).eq('id', m.id);
    log.push(`msg ${m.id} → ${res.filter((x) => x.ok).length}/${res.length}`);
  }

  // 3. notifikasi harian
  const { data: profiles } = await sb.from('profiles').select('*');
  for (const p of (profiles ?? []) as any[]) {
    const rt = p.reminder_times || {};
    for (const key of ['brief', 'start', 'check', 'remain', 'eod']) {
      const cfg = rt[key];
      if (!cfg?.on || !cfg.time) continue;
      const [h, mi] = cfg.time.split(':').map(Number);
      const [nh, nm] = hm.split(':').map(Number);
      const diff = nh * 60 + nm - (h * 60 + mi);
      if (diff < 0 || diff > 10) continue;
      const { error: dup } = await sb.from('notify_log').insert({ user_id: p.id, key, day: today });
      if (dup) continue;

      const isOwner = p.role === 'owner';
      let q = sb.from('tasks').select('id,title,status,date,due_date,due_time').lte('date', today).gte('due_date', today).neq('status', 'skipped').is('deleted_at', null);
      if (!isOwner) q = q.or(`creator_id.eq.${p.id},uploader_id.eq.${p.id}`);
      const { data: tl } = await q;
      const list = ((tl ?? []) as any[]).filter((t) => t.date === today || t.status !== 'done');
      let oq = sb.from('tasks').select('id', { count: 'exact', head: true }).lt('due_date', today).neq('status', 'done').neq('status', 'skipped').is('deleted_at', null);
      if (!isOwner) oq = oq.or(`creator_id.eq.${p.id},uploader_id.eq.${p.id}`);
      const { count: overdue } = await oq;
      const dayStart = new Date(Date.parse(today + 'T00:00:00Z') - OFFSET).toISOString();
      const dayEnd = new Date(Date.parse(today + 'T00:00:00Z') - OFFSET + 86400e3).toISOString();
      const { count: shoots } = await sb.from('talent_reminders').select('id', { count: 'exact', head: true })
        .eq('person_id', p.id).eq('kind', 'shooting').gte('remind_at', dayStart).lt('remind_at', dayEnd);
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
      const res = await pushTo(p.id, { ...msg[key], tag: 'daily-' + key, url: '/' });
      log.push(`daily ${key} ${p.name} → ${res.filter((x) => x.ok).length}/${res.length}`);
    }
  }

  // 4. deadline ≤ 60 menit
  const soon = wib(new Date(now.getTime() + 60 * 60000)).slice(11, 16);
  if (soon > hm) {
    const { data: dl } = await sb.from('tasks').select('id,title,due_time,creator_id,uploader_id')
      .eq('due_date', today).neq('status', 'done').neq('status', 'skipped').is('deleted_at', null).is('due_notified_at', null)
      .gte('due_time', hm + ':00').lte('due_time', soon + ':00');
    for (const t of (dl ?? []) as any[]) {
      for (const uid of new Set([t.creator_id, t.uploader_id].filter(Boolean))) {
        await pushTo(uid as string, { title: `Deadline jam ${t.due_time.slice(0, 5)}`, body: t.title, tag: 'due-' + t.id, url: '/?tab=tasks' });
      }
      await sb.from('tasks').update({ due_notified_at: nowIso }).eq('id', t.id);
      log.push('due ' + t.id);
    }
  }

  // 5. deal brand mau habis (7 hari & 1 hari sebelumnya), dikirim ke owner sekali, mulai jam 09:00
  if (hm >= '09:00') {
    const add = (n: number) => new Date(Date.parse(today + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
    const { data: ending } = await sb.from('brands').select('id,name,deal_until').eq('status', 'active').in('deal_until', [add(7), add(1)]);
    const owners = ((profiles ?? []) as any[]).filter((p) => p.role === 'owner');
    for (const b of (ending ?? []) as any[]) {
      for (const o of owners) {
        const { error: dup } = await sb.from('notify_log').insert({ user_id: o.id, key: 'deal-' + b.id, day: today });
        if (dup) continue;
        const days = b.deal_until === add(1) ? 'besok' : '7 hari lagi';
        await pushTo(o.id, { title: `Deal ${b.name} habis ${days}`, body: 'Saatnya follow up perpanjangan.', tag: 'deal-' + b.id, url: '/' });
        log.push('deal ' + b.name);
      }
    }
  }

  return json({ ok: true, at: w, log });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const secret = Deno.env.get('CRON_SECRET');
  const fromCron = secret && req.headers.get('x-cron-secret') === secret;
  if (!fromCron) {
    let body: any = {};
    try { body = await req.json(); } catch { /* kosong */ }
    if (body?.mode === 'test') return handleTest(req);
    return json({ error: 'forbidden' }, 403);
  }
  try {
    return await handleTick();
  } catch (e: any) {
    console.error('tick error', e?.message || e);
    return json({ ok: false, error: String(e?.message || e) }, 500);
  }
});
