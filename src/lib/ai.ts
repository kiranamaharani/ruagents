import { DEMO, demoAsk } from '@demo';
import { localAnswer } from './ask';
import { sb } from './supabase';
import { addDays, fmtShort, hm, relDay, today, wibHM, dayOfWeek } from './date';
import { COLORS, STAGE_LABEL, isOverdue, scheduleLabel, stageStatus } from './derive';
import { EARN_LABEL, money, parseAmount } from './money';
import { convert } from './store';
import type { Store } from './store';
import type { Brand, Currency, EarnStatus, Schedule, Stage, Task } from './types';

export type AiAction = {
  type: 'create_brand' | 'update_brand' | 'archive_brand' | 'restore_brand' | 'delete_brand'
    | 'create_task' | 'update_task' | 'complete_task' | 'move_task' | 'delete_task' | 'clear_overdue' | 'send_reminder'
    | 'set_stage' | 'skip_task' | 'add_idea' | 'add_income' | 'create_earn_brand' | 'update_earn_brand' | 'set_rate';
  brand_id?: string; name?: string; schedule?: Schedule; target_min?: number; target_max?: number;
  creator?: string; talent?: string | null; uploader?: string; deadline?: string; shoot_time?: string | null; deal_until?: string | null;
  task_id?: string; title?: string; date?: string; due_date?: string; due_time?: string; status?: Task['status']; notes?: string;
  to?: string; message?: string; send_in_minutes?: number;
  drive_url?: string; published_url?: string; reference_url?: string;
  instagram_url?: string; tiktok_url?: string; youtube_url?: string;
  stage?: Stage | null;
  earn_id?: string; amount?: number | string; currency?: Currency; earn_status?: EarnStatus; owner?: string; rate?: number;
};
export type AiPlan = { reply: string; actions: AiAction[]; model?: string };
export type HistoryItem = { role: 'user' | 'assistant'; content: string };

export const PLAN_MARK = '⟦plan⟧';
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BRAND_ACTIONS = new Set(['create_brand', 'update_brand', 'archive_brand', 'restore_brand', 'delete_brand']);

export function buildContext(s: Store) {
  const day = today();
  const name = (id: string | null) => s.profiles.find((p) => p.id === id)?.name || null;
  const bname = (id: string | null) => s.brands.find((b) => b.id === id)?.name || 'Internal';
  const horizon = addDays(day, 14);
  const tasks = s.tasks
    .filter((t) => (t.status !== 'done' && t.date <= horizon) || (t.date >= addDays(day, -2) && t.date <= day))
    .sort((a, b) => (a.date + a.due_time).localeCompare(b.date + b.due_time))
    .slice(0, 90)
    .map((t) => ({ id: t.id, title: t.title, brand: bname(t.brand_id), date: t.date, due: t.due_date + ' ' + hm(t.due_time), status: isOverdue(t, day) ? 'overdue' : t.status, creator: name(t.creator_id), talent: name(t.talent_id), uploader: name(t.uploader_id) }));
  return {
    today: day, weekday: HARI[dayOfWeek(day)], now: wibHM(),
    me: { name: s.me?.name, role: s.me?.role },
    people: s.profiles.map((p) => ({ name: p.name, role: p.role })),
    brands: s.brands.filter((b) => b.status !== 'deleted').map((b) => ({ id: b.id, name: b.name, status: b.status, schedule: b.schedule, target_min: b.target_min, target_max: b.target_max, creator: name(b.default_creator), talent: name(b.default_talent), uploader: name(b.default_uploader), deadline: hm(b.default_deadline), shoot_time: hm(b.default_shoot), deal_until: b.deal_until })),
    tasks,
    earn: s.v2 ? {
      usd_rate: s.usdRate,
      brands: s.earnBrands.map((e) => ({ id: e.id, name: e.name, amount: e.amount, currency: e.currency, status: e.status, owner: name(e.owner_id), board_brand: e.brand_id ? bname(e.brand_id) : null }))
    } : undefined,
    ideas: s.v2 ? s.ideas.filter((i) => !i.used_task_id).slice(0, 20).map((i) => ({ title: i.title, brand: i.brand_id ? bname(i.brand_id) : null })) : undefined,
    history: s.brands.filter((b) => b.status !== 'deleted').map((b) => {
      const d = s.tasks.filter((t) => t.brand_id === b.id && t.status === 'done');
      return { brand: b.name, done_7d: d.filter((t) => t.date >= addDays(day, -6)).length, done_30d: d.filter((t) => t.date >= addDays(day, -29)).length, done_total: d.length, last_done: d.map((t) => t.date).sort().pop() || null };
    })
  };
}

export async function askAi(s: Store, text: string, history: HistoryItem[]): Promise<AiPlan> {
  const local = localAnswer(s, text);
  if (local) return { reply: local, actions: [], model: 'local' };
  if (DEMO) return (await demoAsk(text, buildContext(s))) as unknown as AiPlan;
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token;
  let res: Response;
  try {
    res = await fetch('/api/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ text, history, context: buildContext(s) })
    });
  } catch {
    throw new Error('Nggak ada koneksi internet.');
  }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'AI error ' + res.status);
  return { reply: out.reply || '', actions: Array.isArray(out.actions) ? out.actions : [], model: out.model };
}

// ---------- tampilan aksi ----------
function personId(s: Store, n?: string | null): string | null {
  if (!n) return null;
  const x = n.trim().toLowerCase();
  if (/^(gw|gue|gua|aku|saya|me|w)$/.test(x)) return s.me?.id || null;
  if (/^(-|none|null|tidak ada|nggak ada|ga ada|kosong)$/.test(x)) return null;
  return s.profiles.find((p) => p.name.toLowerCase() === x || p.name.toLowerCase().startsWith(x))?.id || null;
}
const brandById = (s: Store, id?: string) => s.brands.find((b) => b.id === id);
const taskById = (s: Store, id?: string) => s.tasks.find((t) => t.id === id);

export type Described = { icon: string; title: string; detail: string; danger?: boolean; problem?: string };

export const openOf = (s: Store, brandId: string) => s.tasks.filter((t) => t.brand_id === brandId && t.status !== 'done' && t.date >= today());
export const overdueOf = (s: Store, brandId?: string) => s.tasks.filter((t) => isOverdue(t, today()) && (!brandId || t.brand_id === brandId));

export function describe(s: Store, a: AiAction): Described {
  const b = brandById(s, a.brand_id);
  const t = taskById(s, a.task_id);
  const sched = (x: Partial<Brand>) => scheduleLabel({ schedule: (x.schedule || 'daily') as Schedule, target_min: x.target_min || 1, target_max: Math.max(x.target_min || 1, x.target_max || x.target_min || 1) });
  switch (a.type) {
    case 'create_brand':
      return {
        icon: 'plus', title: `Tambah brand ${a.name || '(tanpa nama)'}`,
        detail: [sched(a as any), a.creator && 'creator ' + a.creator, a.talent && 'talent ' + a.talent, a.uploader && 'upload ' + a.uploader, a.deal_until && 'deal s/d ' + fmtShort(a.deal_until)].filter(Boolean).join(' · '),
        problem: !a.name ? 'Nama brand kosong' : s.brands.some((x) => x.status !== 'deleted' && x.name.toLowerCase() === a.name!.trim().toLowerCase()) ? 'Brand dengan nama ini sudah ada' : undefined
      };
    case 'update_brand': {
      const ch = [a.name && 'nama → ' + a.name, (a.schedule || a.target_min || a.target_max) && 'target → ' + sched({ ...b, ...a } as any), a.talent !== undefined && 'talent → ' + (a.talent || 'tidak ada'), a.creator && 'creator → ' + a.creator, a.uploader && 'upload → ' + a.uploader, a.deadline && 'deadline → ' + a.deadline, a.deal_until !== undefined && 'deal s/d → ' + (a.deal_until ? fmtShort(a.deal_until) : 'tanpa batas')].filter(Boolean);
      const cascade = (a.creator || a.uploader || a.talent !== undefined || a.deadline || a.shoot_time !== undefined) && b ? openOf(s, b.id).length : 0;
      return { icon: 'edit', title: `Ubah ${b?.name || 'brand'}`, detail: (ch.join(' · ') || 'tanpa perubahan') + (cascade ? ` · ${cascade} tugas yang belum beres ikut diupdate` : ''), problem: !b ? 'Brand tidak ditemukan' : a.creator && !personId(s, a.creator) ? 'Orang tidak dikenal: ' + a.creator : a.uploader && !personId(s, a.uploader) ? 'Orang tidak dikenal: ' + a.uploader : a.talent && !personId(s, a.talent) ? 'Orang tidak dikenal: ' + a.talent : undefined };
    }
    case 'archive_brand':
      return { icon: 'tag', title: `Lepas ${b?.name || 'brand'} dari board`, detail: 'Tugas yang belum beres ikut hilang dari board. Riwayat & statistik tetap aman (bisa diaktifkan lagi).', problem: !b ? 'Brand tidak ditemukan' : b.status === 'archived' ? 'Sudah diarsip' : undefined };
    case 'restore_brand':
      return { icon: 'tag', title: `Aktifkan lagi ${b?.name || 'brand'}`, detail: 'Tugas otomatis jalan lagi mulai hari ini.', problem: !b ? 'Brand tidak ditemukan' : b.status === 'active' ? 'Sudah aktif' : undefined };
    case 'delete_brand':
      return { icon: 'trash', title: `Hapus permanen ${b?.name || 'brand'}`, detail: 'Semua tugas & riwayatnya ikut hilang. Tidak bisa dibatalkan.', danger: true, problem: !b ? 'Brand tidak ditemukan' : undefined };
    case 'create_task':
      return { icon: 'plus', title: `Tugas baru: ${a.title || '(tanpa judul)'}`, detail: [brandById(s, a.brand_id)?.name, a.date && relDay(a.date), a.due_time && 'deadline ' + a.due_time, a.creator && 'creator ' + a.creator, a.talent && 'talent ' + a.talent].filter(Boolean).join(' · '), problem: !a.title ? 'Judul kosong' : undefined };
    case 'update_task':
      return { icon: 'edit', title: `Ubah ${t?.title || 'tugas'}`, detail: [a.title && 'judul → ' + a.title, a.status && 'status → ' + ({ todo: 'belum', in_progress: 'lagi dikerjain', ready: 'siap upload', done: 'selesai' } as Record<string, string>)[a.status],
        a.creator && 'pembuat → ' + a.creator, a.talent !== undefined && 'talent → ' + (a.talent || 'tidak ada'), a.uploader && 'upload → ' + a.uploader, a.shoot_time && 'shooting → ' + a.shoot_time,
        a.drive_url && 'link drive', a.published_url && 'link publish', a.reference_url && 'link referensi', a.instagram_url && 'link IG', a.tiktok_url && 'link TikTok', a.youtube_url && 'link YouTube', a.due_time && 'deadline → ' + a.due_time, a.date && 'tanggal → ' + relDay(a.date), a.notes && 'catatan'].filter(Boolean).join(' · '), problem: !t ? 'Tugas tidak ditemukan' : undefined };
    case 'complete_task':
      return { icon: 'check', title: `Tandai selesai: ${t?.title || 'tugas'}`, detail: t ? relDay(t.date) : '', problem: !t ? 'Tugas tidak ditemukan' : undefined };
    case 'move_task':
      return { icon: 'cal', title: `Pindah ${t?.title || 'tugas'}`, detail: a.date ? 'ke ' + relDay(a.date) + ' (' + fmtShort(a.date) + ')' : '', problem: !t ? 'Tugas tidak ditemukan' : !a.date ? 'Tanggal kosong' : undefined };
    case 'delete_task':
      return { icon: 'trash', title: `Hapus tugas ${t?.title || ''}`, detail: 'Tidak bisa dibatalkan.', danger: true, problem: !t ? 'Tugas tidak ditemukan' : undefined };
    case 'clear_overdue': {
      const n = overdueOf(s, a.brand_id).length;
      return { icon: 'trash', title: `Hapus semua tugas overdue${b ? ' ' + b.name : ''} (${n})`, detail: 'Tugas yang telat dan belum beres dihapus permanen, nggak bakal dibuat ulang. Nggak bisa dibatalkan.', danger: true,
        problem: a.brand_id && !b ? 'Brand tidak ditemukan' : s.me?.role !== 'owner' ? 'Cuma Kira yang bisa hapus tugas' : n === 0 ? 'Nggak ada yang overdue' : undefined };
    }
    case 'set_stage':
      return { icon: 'edit', title: `${t?.title || 'Tugas'} → ${a.stage ? STAGE_LABEL[a.stage] : 'tanpa tahapan'}`, detail: a.stage === 'revision' ? 'Hitungan revisi nambah 1' : '', problem: !s.v2 ? 'Butuh update database v2' : !t ? 'Tugas tidak ditemukan' : undefined };
    case 'skip_task':
      return { icon: 'x', title: `Skip ${t?.title || 'tugas'}`, detail: 'Tetap kecatat di statistik', problem: !s.v2 ? 'Butuh update database v2' : !t ? 'Tugas tidak ditemukan' : undefined };
    case 'add_idea':
      return { icon: 'bulb', title: `Catat ide: ${a.title || ''}`, detail: b ? b.name : 'Bank ide', problem: !s.v2 ? 'Butuh update database v2' : !a.title ? 'Idenya kosong' : undefined };
    case 'add_income': {
      const e = s.earnBrands.find((x) => x.id === a.earn_id);
      const cur = (a.currency || e?.currency || 'USD') as Currency;
      const n = typeof a.amount === 'number' ? a.amount : parseAmount(String(a.amount || ''), cur);
      const x = e ? convert(n || 0, cur, e.currency, s.usdRate) : 0;
      return { icon: 'wallet', title: `${e?.name || 'Brand'} +${money(n || 0, cur)}${a.earn_status ? ' · ' + EARN_LABEL[a.earn_status] : ''}`, detail: e ? `Total jadi ${money(Math.round((e.amount + x) * 100) / 100, e.currency)}` : '', problem: !s.v2 ? 'Butuh update database v2' : !e ? 'Brand di tab Duit tidak ditemukan' : !(n > 0) ? 'Nominal kosong' : undefined };
    }
    case 'create_earn_brand':
      return { icon: 'wallet', title: `Brand duit baru: ${a.name || ''}`, detail: [a.amount ? money(Number(a.amount) || 0, (a.currency || 'USD') as Currency) : '', a.earn_status ? EARN_LABEL[a.earn_status] : '', a.owner ? 'punya ' + a.owner : ''].filter(Boolean).join(' · '), problem: !s.v2 ? 'Butuh update database v2' : !a.name ? 'Nama kosong' : s.earnBrands.some((e) => e.name.toLowerCase() === (a.name || '').toLowerCase()) ? 'Sudah ada di tab Duit' : undefined };
    case 'update_earn_brand': {
      const e = s.earnBrands.find((x) => x.id === a.earn_id);
      return { icon: 'wallet', title: `Ubah ${e?.name || 'brand duit'}`, detail: [a.earn_status && 'status → ' + EARN_LABEL[a.earn_status], a.owner && 'punya → ' + a.owner, a.name && 'nama → ' + a.name].filter(Boolean).join(' · '), problem: !e ? 'Brand di tab Duit tidak ditemukan' : undefined };
    }
    case 'set_rate':
      return { icon: 'swap', title: `Kurs jadi Rp${Math.round(a.rate || 0).toLocaleString('id-ID')}/USD`, detail: '', problem: !(Number(a.rate) > 0) ? 'Kurs kosong' : undefined };
    case 'send_reminder':
      return { icon: 'send', title: `Kirim reminder ke ${a.to || '?'}`, detail: `“${a.message || ''}”` + (a.send_in_minutes ? ` · ${a.send_in_minutes} menit lagi` : ' · sekarang'), problem: !personId(s, a.to) ? 'Penerima tidak dikenal' : !a.message ? 'Pesan kosong' : undefined };
  }
}

// ---------- eksekusi ----------
function pickColor(s: Store): [string, string] {
  const used = new Set(s.brands.filter((b) => b.status === 'active').map((b) => b.ink));
  return COLORS.find(([ink]) => !used.has(ink)) || COLORS[s.brands.length % COLORS.length];
}
const timeOk = (x?: string | null) => (x && /^\d{1,2}:\d{2}$/.test(x) ? x.padStart(5, '0') : null);
const dateOk = (x?: string | null) => (x && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null);

export async function runAction(s: Store, a: AiAction): Promise<string | null> {
  const me = s.me!.id;
  switch (a.type) {
    case 'create_brand': {
      const [ink, bg] = pickColor(s);
      const min = Math.max(1, a.target_min || 1);
      const talent = personId(s, a.talent);
      const r = await s.saveBrand({
        name: (a.name || '').trim(), ink, bg, schedule: a.schedule || 'daily', target_min: min, target_max: Math.max(min, a.target_max || min),
        default_creator: personId(s, a.creator) || me, default_talent: talent, default_uploader: personId(s, a.uploader) || personId(s, a.creator) || me,
        default_deadline: timeOk(a.deadline) || '20:00', default_shoot: talent ? timeOk(a.shoot_time) || '10:00' : null,
        deal_until: dateOk(a.deal_until), sort: s.brands.length + 1
      });
      return r ? null : 'gagal disimpan';
    }
    case 'update_brand': {
      const b = brandById(s, a.brand_id);
      if (!b) return 'brand tidak ditemukan';
      const p: Partial<Brand> = {};
      if (a.name) p.name = a.name.trim();
      if (a.schedule) p.schedule = a.schedule;
      if (a.target_min) p.target_min = a.target_min;
      if (a.target_min || a.target_max) p.target_max = Math.max(a.target_min || b.target_min, a.target_max || (a.target_min ? a.target_min : b.target_max));
      if (a.creator) p.default_creator = personId(s, a.creator);
      if (a.uploader) p.default_uploader = personId(s, a.uploader);
      if (a.talent !== undefined) p.default_talent = personId(s, a.talent);
      if (a.deadline && timeOk(a.deadline)) p.default_deadline = timeOk(a.deadline)!;
      if (a.shoot_time !== undefined) p.default_shoot = timeOk(a.shoot_time);
      if (a.deal_until !== undefined) p.deal_until = dateOk(a.deal_until);
      if (!(await s.saveBrand(p, b.id))) return 'gagal disimpan';
      // peran & jam baru ikut ke tugas yang belum beres (hari ini ke depan)
      const tp: Partial<Task> = {};
      if ('default_creator' in p && p.default_creator) tp.creator_id = p.default_creator;
      if ('default_uploader' in p && p.default_uploader) tp.uploader_id = p.default_uploader;
      if ('default_talent' in p) { tp.talent_id = p.default_talent ?? null; if (!p.default_talent) tp.shoot_time = null; else if (!b.default_talent) tp.shoot_time = p.default_shoot ?? b.default_shoot ?? '10:00'; }
      if (p.default_deadline) tp.due_time = p.default_deadline;
      if ('default_shoot' in p && p.default_shoot) tp.shoot_time = p.default_shoot;
      if (Object.keys(tp).length) {
        const res = await Promise.all(openOf(s, b.id).map((t) => s.updateTask(t.id, tp)));
        if (res.some((x) => !x)) return 'brand tersimpan, tapi sebagian tugas gagal diupdate';
      }
      return null;
    }
    case 'archive_brand': return a.brand_id && (await s.setBrandStatus(a.brand_id, 'archived')) ? null : 'gagal';
    case 'restore_brand': return a.brand_id && (await s.setBrandStatus(a.brand_id, 'active')) ? null : 'gagal';
    case 'delete_brand': return a.brand_id && (await s.setBrandStatus(a.brand_id, 'deleted')) ? null : 'gagal';
    case 'create_task': {
      const d = dateOk(a.date) || today();
      const b = brandById(s, a.brand_id);
      // talent brand cuma ikut kalau tugasnya memang konten/shooting (bukan meeting, revisi, dll)
      const talent = a.talent !== undefined ? personId(s, a.talent) : /(post|konten|video|reel|shoot|syuting|take|tiktok|feed)/i.test(a.title || '') ? b?.default_talent || null : null;
      const t = await s.createTask({
        brand_id: b?.id || null, title: (a.title || 'Tugas baru').trim(), date: d, due_date: [dateOk(a.due_date), d].filter(Boolean).sort().pop()!,
        due_time: timeOk(a.due_time) || (b ? hm(b.default_deadline) : '20:00'), shoot_time: talent ? timeOk(a.shoot_time) || (b?.default_shoot ? hm(b.default_shoot) : null) : null,
        creator_id: personId(s, a.creator) || b?.default_creator || me, talent_id: talent, uploader_id: personId(s, a.uploader) || b?.default_uploader || me,
        notes: a.notes || '', is_custom: true, status: 'todo'
      });
      return t ? null : 'gagal dibuat';
    }
    case 'update_task': {
      const t = taskById(s, a.task_id);
      if (!t) return 'tugas tidak ditemukan';
      const p: Partial<Task> = {};
      if (a.title) p.title = a.title;
      if (a.status) p.status = a.status;
      if (timeOk(a.due_time)) p.due_time = timeOk(a.due_time)!;
      if (dateOk(a.date)) { p.date = a.date!; if (t.due_date < a.date!) p.due_date = a.date!; }
      if (dateOk(a.due_date)) p.due_date = a.due_date!;
      if (a.notes) p.notes = t.notes ? t.notes + '\n' + a.notes : a.notes;
      if (a.creator && personId(s, a.creator)) p.creator_id = personId(s, a.creator);
      if (a.uploader && personId(s, a.uploader)) p.uploader_id = personId(s, a.uploader);
      if (a.talent !== undefined) { p.talent_id = personId(s, a.talent); if (!p.talent_id) p.shoot_time = null; else if (!t.shoot_time) p.shoot_time = timeOk(a.shoot_time) || hm(brandById(s, t.brand_id || undefined)?.default_shoot || '') || '10:00'; }
      if (timeOk(a.shoot_time)) p.shoot_time = timeOk(a.shoot_time);
      if (a.drive_url) p.drive_url = a.drive_url;
      if (a.published_url) p.published_url = a.published_url;
      if (a.reference_url) p.reference_url = a.reference_url;
      if (s.v2 && (a.instagram_url || a.tiktok_url || a.youtube_url || a.published_url)) {
        p.links = { ...(t.links || {}), ...(a.instagram_url ? { instagram: a.instagram_url } : {}), ...(a.tiktok_url ? { tiktok: a.tiktok_url } : {}), ...(a.youtube_url ? { youtube: a.youtube_url } : {}), ...(a.published_url && !a.instagram_url && !a.tiktok_url && !a.youtube_url ? { other: a.published_url } : {}) };
        delete p.published_url;
      }
      if (!Object.keys(p).length) return 'nggak ada yang diubah';
      return (await s.updateTask(t.id, p)) ? null : 'gagal';
    }
    case 'complete_task': return a.task_id && (await s.updateTask(a.task_id, { status: 'done' })) ? null : 'gagal';
    case 'move_task': {
      const t = taskById(s, a.task_id);
      const d = dateOk(a.date);
      if (!t || !d) return 'data kurang';
      return (await s.updateTask(t.id, { date: d, ...(t.due_date < d ? { due_date: d } : {}) })) ? null : 'gagal';
    }
    case 'delete_task': return a.task_id && (await s.deleteTask(a.task_id)) ? null : 'gagal';
    case 'clear_overdue': return (await s.deleteTasks(overdueOf(s, a.brand_id).map((t) => t.id))) ? null : 'gagal';
    case 'set_stage': {
      const t = taskById(s, a.task_id);
      if (!t) return 'tugas tidak ditemukan';
      const st = (a.stage || null) as Stage | null;
      return (await s.updateTask(t.id, { stage: st, status: stageStatus(st), ...(st === 'revision' && t.stage !== 'revision' ? { revisions: (t.revisions || 0) + 1 } : {}) })) ? null : 'gagal';
    }
    case 'skip_task': return a.task_id && (await s.updateTask(a.task_id, { status: 'skipped' })) ? null : 'gagal';
    case 'add_idea': return (await s.saveIdea({ title: (a.title || '').trim(), notes: a.notes || '', brand_id: a.brand_id || null })) ? null : 'gagal';
    case 'add_income': {
      const e = s.earnBrands.find((x) => x.id === a.earn_id);
      if (!e) return 'brand tidak ditemukan';
      const cur = (a.currency || e.currency) as Currency;
      const n = typeof a.amount === 'number' ? a.amount : parseAmount(String(a.amount || ''), cur);
      return (await s.addIncome(e.id, n, cur, a.earn_status)) ? null : 'gagal';
    }
    case 'create_earn_brand': {
      const cur = (a.currency || 'USD') as Currency;
      const n = typeof a.amount === 'number' ? a.amount : parseAmount(String(a.amount || '0'), cur) || 0;
      const link = s.brands.find((b) => b.status !== 'deleted' && b.name.toLowerCase().replace(/[^a-z0-9]/g, '') === (a.name || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
      return (await s.saveEarnBrand({ name: (a.name || '').trim(), amount: n, currency: cur, status: a.earn_status || 'masuk', owner_id: personId(s, a.owner) || me, brand_id: link?.id || null })) ? null : 'gagal';
    }
    case 'update_earn_brand': {
      const e = s.earnBrands.find((x) => x.id === a.earn_id);
      if (!e) return 'brand tidak ditemukan';
      return (await s.saveEarnBrand({ ...(a.earn_status ? { status: a.earn_status } : {}), ...(a.owner && personId(s, a.owner) ? { owner_id: personId(s, a.owner) } : {}), ...(a.name ? { name: a.name } : {}) }, e.id)) ? null : 'gagal';
    }
    case 'set_rate': return (await s.setUsdRate(Number(a.rate))) ? null : 'gagal';
    case 'send_reminder': {
      const to = personId(s, a.to);
      if (!to || !a.message) return 'penerima/pesan kosong';
      const at = new Date(Date.now() + (a.send_in_minutes || 0) * 60000);
      const m = await s.sendMessage({ to_id: to, body: a.message, kind: 'Custom', send_at: at.toISOString(), repeat_minutes: 15, task_id: a.task_id || null });
      return m ? null : 'gagal dikirim';
    }
  }
  return 'aksi tidak dikenal';
}

export async function runPlan(s: Store, actions: AiAction[]): Promise<{ a: AiAction; err: string | null }[]> {
  const out: { a: AiAction; err: string | null }[] = [];
  for (const a of actions) {
    try { out.push({ a, err: await runAction(s, a) }); } catch (e: any) { out.push({ a, err: e?.message || 'error' }); }
  }
  return out;
}

// ---------- permintaan persetujuan (Nofri → Kira) ----------
export function encodePlanMessage(summary: string, actions: AiAction[]) {
  return summary + '\n\n' + PLAN_MARK + JSON.stringify(actions);
}
export function splitPlan(body: string): { text: string; actions: AiAction[] | null } {
  const i = body.indexOf(PLAN_MARK);
  if (i < 0) return { text: body, actions: null };
  try { return { text: body.slice(0, i).trim(), actions: JSON.parse(body.slice(i + PLAN_MARK.length)) }; } catch { return { text: body.slice(0, i).trim(), actions: null }; }
}
