// RUAGENTS — /api/command
// Terima perintah bahasa sehari-hari ("ada deal sama brand X, 2 post per hari"),
// ubah jadi rencana aksi terstruktur pakai AI (Vercel AI Gateway).
// Aksi TIDAK dijalankan di sini: aplikasi menampilkan rencananya dulu, lalu
// user tap "Oke" dan aplikasi menjalankannya dengan izin akun user itu sendiri.

import { makePlan } from './_plan.js';

export const config = { maxDuration: 30 };

async function verifyUser(token: string): Promise<boolean> {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key || !token) return false;
  try {
    const r = await fetch(url.replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + token } });
    return r.ok;
  } catch {
    return false;
  }
}

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

export async function POST(request: Request): Promise<Response> {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!(await verifyUser(token))) return json({ error: 'Sesi login tidak valid, coba login ulang.' }, 401);

  let body: any;
  try { body = await request.json(); } catch { return json({ error: 'Body tidak valid' }, 400); }
  const text = String(body?.text || '').slice(0, 1500).trim();
  if (!text) return json({ error: 'Perintahnya kosong' }, 400);
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];

  const r = await makePlan(text, body?.context ?? {}, history);
  if (r.ok) return json({ ...r.plan, model: r.model });
  const noCredit = r.errors.some((e) => /credit card/i.test(e));
  return json({
    reply: (noCredit
      ? 'AI-nya belum aktif (kredit gratis Vercel AI Gateway butuh kartu terdaftar, atau isi GEMINI_API_KEY). '
      : 'AI lagi nggak bisa dihubungi. ') +
      'Sementara aku tetap bisa jawab soal data (brand, tugas, overdue, riwayat) dan ngerti perintah kayak: "deal sama brand Glowly 2 post per hari", "udah kelar sama Picsart, apus dari board", "Yope balik lagi", "Fabs Co jadi 3 post seminggu", "hapus semua yang overdue".',
    actions: [], model: 'none', details: r.errors
  });
}
