// Inti AI RUAGENTS: aturan, skema rencana, dan pemanggilan model (dipakai /api/command)
import { generateObject } from 'ai';
import { z } from 'zod';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { simplePlan } from './_simple.js';

const MODELS = (process.env.AI_MODELS ||
  'anthropic/claude-haiku-5.5,google/gemini-2.5-flash,google/gemini-2.5-flash-lite,deepseek/deepseek-v4-flash'
).split(',').map((s) => s.trim()).filter(Boolean);

const ACTIONS = [
  'create_brand', 'update_brand', 'archive_brand', 'restore_brand', 'delete_brand',
  'create_task', 'update_task', 'complete_task', 'move_task', 'delete_task', 'clear_overdue', 'send_reminder',
  'set_stage', 'skip_task', 'add_idea', 'add_income', 'create_earn_brand', 'update_earn_brand', 'set_rate'
] as const;

const Action = z.object({
  type: z.enum(ACTIONS),
  brand_id: z.string().optional().describe('id brand yang SUDAH ADA di konteks (untuk update/archive/restore/delete brand, atau brand dari tugas baru)'),
  name: z.string().optional().describe('nama brand (create_brand / ganti nama di update_brand)'),
  schedule: z.enum(['daily', 'weekly', 'flex']).optional().describe('daily = target per hari; weekly = tepat N per minggu di hari tetap; flex = N per minggu bebas hari'),
  target_min: z.number().int().min(1).max(50).optional(),
  target_max: z.number().int().min(1).max(50).optional(),
  creator: z.string().optional().describe('nama orang yang bikin konten, persis seperti di daftar people'),
  talent: z.string().nullable().optional().describe('nama orang yang tampil di kamera, atau null kalau tidak ada'),
  uploader: z.string().optional().describe('nama orang yang upload'),
  deadline: z.string().optional().describe('jam deadline HH:MM'),
  shoot_time: z.string().nullable().optional().describe('jam shooting HH:MM kalau ada talent'),
  deal_until: z.string().nullable().optional().describe('tanggal deal berakhir YYYY-MM-DD'),
  task_id: z.string().optional().describe('id tugas yang SUDAH ADA di konteks'),
  title: z.string().optional(),
  date: z.string().optional().describe('YYYY-MM-DD'),
  due_date: z.string().optional().describe('YYYY-MM-DD'),
  due_time: z.string().optional().describe('HH:MM'),
  status: z.enum(['todo', 'in_progress', 'ready', 'done']).optional(),
  notes: z.string().optional(),
  to: z.string().optional().describe('nama penerima reminder'),
  message: z.string().optional().describe('isi reminder, bahasa santai'),
  send_in_minutes: z.number().int().min(0).max(10080).optional(),
  drive_url: z.string().optional().describe('link Google Drive hasil konten (update_task)'),
  published_url: z.string().optional().describe('link postingan yang sudah live (update_task)'),
  reference_url: z.string().optional().describe('link referensi/contoh (update_task)'),
  instagram_url: z.string().optional(), tiktok_url: z.string().optional(), youtube_url: z.string().optional(),
  stage: z.enum(['script', 'shooting', 'edit', 'review', 'brand_review', 'revision', 'upload']).nullable().optional().describe('tahapan konten (set_stage)'),
  earn_id: z.string().optional().describe('id brand di tab Duit (context.earn.brands)'),
  amount: z.number().optional().describe('nominal income, dalam currency'),
  currency: z.enum(['USD', 'IDR']).optional(),
  earn_status: z.enum(['masuk', 'pending', 'frozen']).optional(),
  owner: z.string().optional().describe('pemilik income: nama orang'),
  rate: z.number().optional().describe('kurs 1 USD dalam rupiah (set_rate)')
});

export const Plan = z.object({
  reply: z.string().describe('balasan singkat, bahasa Indonesia santai, 1-3 kalimat. Kalau perlu info tambahan, tanya di sini dan kosongkan actions.'),
  actions: z.array(Action).max(25)
});

const RULES = `Kamu asisten di dalam aplikasi RUAGENTS, command center konten milik Kira (owner) dan Nofri (suaminya, sering jadi talent).
Tugasmu: ubah perintah user jadi daftar aksi untuk aplikasi. Kamu TIDAK menjalankan apa-apa sendiri; user akan konfirmasi dulu.

Aturan:
- Pahami bahasa gaul/typo Indonesia: "kaki"/"kali" = kali, "sehari"/"per hari"/"tiap hari" = daily, "seminggu"/"per minggu" = flex (kecuali user bilang hari tertentu → weekly), "1-2" = target_min 1, target_max 2, "gw/aku" = user yang ngomong (lihat me).
- Deal baru / brand baru → create_brand. Default: creator & uploader = user yang ngomong, talent null, deadline 20:00. Kalau user sebut Nofri/Kira jadi talent, isi talent. Kalau ada talent dan tidak disebut jam shooting, shoot_time null.
- "Udah kelar/selesai/putus sama brand X", "apus/hapus/lepas dari board" → archive_brand (riwayat tetap aman). delete_brand HANYA kalau user jelas bilang "hapus permanen"/"hapus total sama riwayatnya".
- Brand yang sudah diarsip lalu deal lagi → restore_brand (bisa diikuti update_brand kalau targetnya beda).
- Ubah target/jadwal/talent/deadline brand → update_brand dengan field yang berubah saja.
- Tugas sekali (shooting collab, revisi, meeting brand) → create_task. Tanggal relatif ("besok", "Jumat", "tanggal 3") hitung dari today. Brand isi brand_id kalau cocok.
- "Tandain selesai X" → complete_task; "pindahin X ke besok" → move_task (date); ubah status/judul/deadline tugas → update_task.
- Peran: creator = pembuat/editor, talent = yang tampil di kamera, uploader = yang upload/posting. "Nofri jadi talent Solvely" → update_brand talent. "Hapus Nofri dari talent Solvely"/"Solvely gak usah talent" → update_brand talent null. Untuk satu tugas → update_task (creator/talent/uploader). Perubahan peran/deadline brand otomatis ikut ke tugas yang belum beres. creator & uploader tidak boleh kosong; kalau user minta hapus, tanya mau dialihkan ke siapa.
- Status tugas: "lagi dikerjain" → update_task status in_progress, "siap upload" → ready, "udah/beres/done" → complete_task. "Semua tugas X hari ini udah" → beberapa complete_task.
- Link drive/publish/referensi untuk tugas → update_task drive_url/published_url/reference_url. Catatan → update_task notes.
- Tahapan konten: script, shooting, edit, review (review Kira), brand_review (nunggu approval brand), revision (revisi), upload (siap upload) → set_stage. "skip X" → skip_task.
- "Catat ide: …" → add_idea (title, brand_id kalau disebut).
- Duit/earnings UGC (context.earn): "Picsart masuk $120" → add_income (earn_id, amount 120, currency USD). "500rb"=500000 IDR, "1,2jt"=1200000 IDR. "masih pending" → earn_status pending. Brand duit baru → create_earn_brand. Ubah status/pemilik → update_earn_brand. "kurs jadi 16.500" → set_rate. Pertanyaan soal duit dijawab di reply dari context.earn.
- "link tiktok/ig/youtube Joki post 1 …" → update_task tiktok_url/instagram_url/youtube_url.
- "Hapus/bersihin semua yang overdue/telat" → SATU aksi clear_overdue (isi brand_id kalau user sebut brand tertentu). Jangan pecah jadi banyak delete_task.
- "Ingetin Nofri ..." → send_reminder (to, message, send_in_minutes; 0 = sekarang).
- Pakai id PERSIS dari konteks. Jangan mengarang id. Kalau nama brand/tugas ambigu atau tidak ada, tanya di reply dan kosongkan actions.
- Satu perintah boleh menghasilkan beberapa aksi (mis. lepas 2 brand + tambah 1 brand).
- Konteks punya history (jumlah konten beres per brand 7/30 hari & total) buat jawab pertanyaan riwayat.
- Kalau user cuma nanya (mis. "brand apa aja yang aktif?", "tugas hari ini apa?"), jawab di reply dari konteks, actions kosong.
- reply: santai, singkat, pakai "kamu". Jangan bilang sudah dijalankan — bilang apa yang akan dilakukan.`;


export async function makePlan(text: string, context: unknown, history: { role: string; content: string }[]) {
  const instructions = `${RULES}\n\nKONTEKS SAAT INI (JSON):\n${JSON.stringify(context).slice(0, 24000)}`;
  const messages = [
    ...history.map((h) => ({ role: h.role === 'assistant' ? 'assistant' : 'user', content: String(h.content || '').slice(0, 1500) })),
    { role: 'user', content: text }
  ] as any;
  const errors: string[] = [];
  // 1) Kunci Gemini sendiri (gratis dari Google AI Studio, tanpa kartu) kalau diisi
  // 2) Vercel AI Gateway
  const candidates: { label: string; model: any }[] = [];
  const gkey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (gkey) {
    const google = createGoogleGenerativeAI({ apiKey: gkey });
    for (const id of ['gemini-2.5-flash', 'gemini-2.5-flash-lite']) candidates.push({ label: 'gemini-key/' + id, model: google(id) });
  }
  if (process.env.AI_GATEWAY_OFF !== '1') for (const m of MODELS) candidates.push({ label: m, model: m });

  const dead = new Set<string>();
  for (const { label, model } of candidates) {
    if (dead.has(label.startsWith('gemini-key/') ? 'key' : 'gw')) continue;
    try {
      const { object } = await generateObject({ model, schema: Plan, instructions, messages, temperature: 0, maxRetries: 1 } as any);
      return { ok: true as const, plan: object as z.infer<typeof Plan>, model: label };
    } catch (e: any) {
      const msg = String(e?.message || e).slice(0, 300);
      console.error('model failed', label, msg);
      errors.push(`${label}: ${msg}`);
      // kredit belum aktif / kunci salah → model lain di jalur yang sama juga bakal gagal, lewati
      if (/credit card|add-credit-card|API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) dead.add(label.startsWith('gemini-key/') ? 'key' : 'gw');
    }
  }
  // 3) Mode sederhana tanpa AI
  const simple = simplePlan(text, context as any);
  if (simple) return { ok: true as const, plan: { ...simple, reply: simple.reply + ' (mode sederhana)' } as z.infer<typeof Plan>, model: 'simple', errors };
  return { ok: false as const, errors };
}
