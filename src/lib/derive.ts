import type { Brand, EffStatus, Profile, Stage, TalentReminder, Task } from './types';
import { addDays, fromWib, hm, monthStart, today, tsDate, weekStart } from './date';

export const INTERNAL = { id: '', name: 'Internal', ink: '#6E6384', bg: '#EDE8F4' };

export const STATUS_LABEL: Record<EffStatus, string> = {
  todo: 'To Do', in_progress: 'In Progress', ready: 'Ready', done: 'Done', skipped: 'Skip', overdue: 'Overdue'
};
export const STATUS_STYLE: Record<EffStatus, [string, string]> = {
  todo: ['#EDE8F4', '#3E2F59'],
  in_progress: ['#FCFBFB', '#3A49C9'],
  ready: ['#3E2F59', '#FCFBFB'],
  done: ['#C6ED58', '#3E2F59'],
  skipped: ['#F3EFF7', '#6E6384'],
  overdue: ['#FFE0E0', '#B4232A']
};
export const KIND_LABEL: Record<TalentReminder['kind'], string> = { draft: 'Draft', warmup: 'Warm-up', shooting: 'Shooting', edit: 'Edit', upload: 'Upload' };
export const KIND_BG: Record<TalentReminder['kind'], string> = { draft: '#E8DDFA', warmup: '#FBEFB8', shooting: '#F7DCEC', edit: '#D3F2E3', upload: '#DDE2FF' };
export const KIND_ORDER: TalentReminder['kind'][] = ['draft', 'warmup', 'shooting', 'edit', 'upload'];
/** peran orang di tiap langkah timeline */
export const KIND_ROLE: Record<TalentReminder['kind'], string> = { draft: 'Pembuat', warmup: 'Talent', shooting: 'Talent', edit: 'Pembuat', upload: 'Uploader' };

// ---------- tahapan konten ----------
export const STAGES: { k: Stage; l: string; short: string }[] = [
  { k: 'script', l: 'Script / draft', short: 'Script' },
  { k: 'shooting', l: 'Shooting', short: 'Shooting' },
  { k: 'edit', l: 'Editing', short: 'Edit' },
  { k: 'review', l: 'Review Kira', short: 'Review' },
  { k: 'brand_review', l: 'Nunggu approval brand', short: 'Approval brand' },
  { k: 'revision', l: 'Revisi', short: 'Revisi' },
  { k: 'upload', l: 'Siap upload', short: 'Upload' }
];
export const STAGE_LABEL = Object.fromEntries(STAGES.map((x) => [x.k, x.short])) as Record<Stage, string>;
/** status ikut tahapan biar statistik lama tetap jalan */
export const stageStatus = (st: Stage | null): Task['status'] => (st === 'upload' ? 'ready' : st ? 'in_progress' : 'todo');

export const COLORS: [string, string][] = [
  ['#D35F27', '#FFE1CF'], ['#4F5FE0', '#DDE2FF'], ['#1A8259', '#D3F2E3'], ['#7E4FCC', '#E8DDFA'],
  ['#B23F82', '#F7DCEC'], ['#8A6600', '#FBEFB8'], ['#157F8A', '#D2F1F4'], ['#D23F46', '#FFDADB'],
  ['#4F7300', '#E6F6BC'], ['#1F6FA8', '#D6EAF8']
];

export function effStatus(t: Task, day = today()): EffStatus {
  if (t.status === 'done') return 'done';
  if (t.status === 'skipped') return 'skipped';
  if (t.due_date < day) return 'overdue';
  return t.status;
}
export const isOverdue = (t: Task, day = today()) => t.status !== 'done' && t.status !== 'skipped' && t.due_date < day;
export const isClosed = (t: Task) => t.status === 'done' || t.status === 'skipped';

export function initials(name: string): string {
  return name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}

export function brandOf(brands: Brand[], id: string | null) {
  return (id && brands.find((b) => b.id === id)) || null;
}
export function brandLook(brands: Brand[], id: string | null) {
  const b = brandOf(brands, id);
  return b ? { name: b.name, ink: b.ink, bg: b.bg } : INTERNAL;
}

export const involves = (t: Task, uid: string) => t.creator_id === uid || t.uploader_id === uid || t.talent_id === uid;
export const assigned = (t: Task, uid: string) => t.creator_id === uid || t.uploader_id === uid;

export function roleLabel(t: Task, uid: string): string {
  const c = t.creator_id === uid, u = t.uploader_id === uid;
  if (c && u) return 'Create + upload';
  if (c) return 'Create';
  if (u) return 'Upload';
  if (t.talent_id === uid) return 'Talent';
  return '';
}
export function whoLabel(t: Task, profiles: Profile[]): string {
  const n = (id: string | null) => profiles.find((p) => p.id === id)?.name || '—';
  return t.creator_id === t.uploader_id ? n(t.creator_id) : n(t.creator_id) + ' → ' + n(t.uploader_id);
}

export function scheduleLabel(b: Pick<Brand, 'schedule' | 'target_min' | 'target_max'>): string {
  const r = b.target_min === b.target_max ? String(b.target_min) : b.target_min + '–' + b.target_max;
  if (b.schedule === 'daily') return 'Harian · ' + r + '/hari';
  if (b.schedule === 'weekly') return 'Mingguan · ' + r + '/minggu';
  return 'Fleksibel · ' + r + '/minggu';
}
export function weeklyTarget(b: Brand): [number, number] {
  return b.schedule === 'daily' ? [b.target_min * 7, b.target_max * 7] : [b.target_min, b.target_max];
}

export function sortTasks(a: Task, b: Task) {
  return (a.date + hm(a.due_time)).localeCompare(b.date + hm(b.due_time));
}

/** Kuota minggu ini per brand */
export function weekQuota(b: Brand, tasks: Task[], day = today()) {
  const ws = weekStart(day), we = addDays(ws, 6);
  const done = tasks.filter((t) => t.brand_id === b.id && t.status === 'done' && t.date >= ws && t.date <= we).length;
  const [min, max] = weeklyTarget(b);
  return { done, min, max, label: min === max ? String(min) : min + '–' + max, pct: Math.min(100, Math.round((done / Math.max(1, min)) * 100)) };
}

export function reminderAt(r: TalentReminder) { return new Date(r.remind_at); }

// ---------------- STATISTIK ----------------
export function computeStats(tasks: Task[], brands: Brand[], profiles: Profile[], reminders: TalentReminder[], day = today()) {
  const content = tasks.filter((t) => t.brand_id);
  const ms = monthStart(day);
  const prevMs = monthStart(addDays(ms, -1));
  const doneIn = (from: string, to: string) => content.filter((t) => t.completed_at && tsDate(t.completed_at) >= from && tsDate(t.completed_at) <= to);
  const monthDone = doneIn(ms, day);
  const prevDone = doneIn(prevMs, addDays(prevMs, Number(day.slice(8, 10)) - 1));
  const change = prevDone.length ? Math.round(((monthDone.length - prevDone.length) / prevDone.length) * 100) : null;

  // grafik harian bulan ini
  const days: string[] = [];
  for (let d = ms; d <= day; d = addDays(d, 1)) days.push(d);
  const daily = days.map((d) => monthDone.filter((t) => tsDate(t.completed_at!) === d).length);

  // completion & on-time bulan ini
  const dueThisMonth = content.filter((t) => t.due_date >= ms && t.due_date <= day && (t.due_date < day || t.status === 'done'));
  const completion = dueThisMonth.length ? Math.round((dueThisMonth.filter((t) => t.status === 'done').length / dueThisMonth.length) * 100) : 0;
  const onTimeOf = (list: Task[]) => {
    const d = list.filter((t) => t.status === 'done' && t.completed_at);
    if (!d.length) return 0;
    return Math.round((d.filter((t) => new Date(t.completed_at!) <= fromWib(t.due_date, hm(t.due_time))).length / d.length) * 100);
  };
  const onTime = onTimeOf(monthDone);

  // streak: hari berturut-turut semua tugas yang deadline-nya hari itu beres
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = addDays(day, -i);
    const due = content.filter((t) => t.due_date === d);
    if (!due.length) { if (i === 0) continue; else break; }
    const allDone = due.every((t) => t.status === 'done');
    if (i === 0 && !allDone) continue;
    if (!allDone) break;
    streak++;
  }

  // mingguan (6 minggu)
  const ws = weekStart(day);
  const weekly = [5, 4, 3, 2, 1, 0].map((k) => {
    const s = addDays(ws, -7 * k), e = addDays(s, 6);
    return { label: k === 0 ? 'Minggu ini' : Number(s.slice(8)) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(s.slice(5, 7)) - 1], v: doneIn(s, e).length, current: k === 0 };
  });
  const weekTarget = brands.filter((b) => b.status === 'active').reduce((a, b) => a + weeklyTarget(b)[0], 0);

  // per orang
  const people = profiles.map((p) => {
    const mine = monthDone;
    const asCreator = mine.filter((t) => t.creator_id === p.id).length;
    const uploads = mine.filter((t) => t.uploader_id === p.id).length;
    const talent = reminders.filter((r) => r.person_id === p.id && r.kind === 'shooting' && tsDate(r.remind_at) >= ms && tsDate(r.remind_at) <= day
      && (r.done || tasks.find((t) => t.id === r.task_id)?.status === 'done')).length;
    const onTimeP = onTimeOf(mine.filter((t) => t.creator_id === p.id || t.uploader_id === p.id));
    return { p, asCreator, uploads, talent, onTime: onTimeP };
  });

  // per brand
  const perBrand = brands.map((b) => ({ b, n: monthDone.filter((t) => t.brand_id === b.id).length })).filter((x) => x.n > 0 || x.b.status === 'active').sort((a, b) => b.n - a.n);

  // heatmap 5 minggu
  const hs = addDays(ws, -28);
  const heatDays = Array.from({ length: 35 }, (_, i) => addDays(hs, i));
  const counts = heatDays.map((d) => (d > day ? -1 : content.filter((t) => t.completed_at && tsDate(t.completed_at) === d).length));
  const maxC = Math.max(1, ...counts);
  const heat = heatDays.map((d, i) => ({ d, n: counts[i], lv: counts[i] < 0 ? -1 : counts[i] === 0 ? 0 : counts[i] < maxC * 0.4 ? 1 : counts[i] < maxC * 0.75 ? 2 : 3, today: d === day }));

  const skipped = content.filter((t) => t.status === 'skipped' && t.due_date >= ms && t.due_date <= day).length;
  return { monthDone: monthDone.length, change, daily, completion, onTime, streak, weekly, weekTarget, people, perBrand, heat, skipped };
}
