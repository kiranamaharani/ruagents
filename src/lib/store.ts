import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sb } from './supabase';
import { addDays, today } from './date';
import type { Brand, Currency, EarnBrand, EarnHistory, EarnStatus, Idea, Message, Profile, TalentReminder, Task } from './types';

type Row = { id: string };
function upsert<T extends Row>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row];
  const next = list.slice();
  next[i] = { ...next[i], ...row };
  return next;
}
const remove = <T extends Row>(list: T[], id: string) => list.filter((x) => x.id !== id);
export const round2 = (n: number) => Math.round(n * 100) / 100;
/** konversi USD ⇄ IDR pakai kurs tersimpan */
export function convert(n: number, from: Currency, to: Currency, rate: number) {
  if (from === to) return n;
  return to === 'IDR' ? Math.round(n * rate) : round2(n / rate);
}
const numEarn = (x: any): EarnBrand => ({ ...x, amount: Number(x.amount) || 0 });
const numHist = (x: any): EarnHistory => ({ ...x, amount: Number(x.amount) || 0, paid_amount: Number(x.paid_amount) || 0, after: Number(x.after) || 0 });

export interface Store {
  ready: boolean;
  error: string | null;
  me: Profile | null;
  other: Profile | null;
  profiles: Profile[];
  brands: Brand[];
  tasks: Task[];
  reminders: TalentReminder[];
  messages: Message[];
  day: string;
  /** database sudah di-update ke v2 (Duit, ide, tempat sampah, tahapan) */
  v2: boolean;
  trash: Task[];
  ideas: Idea[];
  earnBrands: EarnBrand[];
  earnHistory: EarnHistory[];
  usdRate: number;
  reload: () => Promise<void>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<boolean>;
  toggleDone: (t: Task) => Promise<boolean>;
  createTask: (t: Partial<Task>) => Promise<Task | null>;
  deleteTask: (id: string) => Promise<boolean>;
  deleteTasks: (ids: string[]) => Promise<boolean>;
  restoreTasks: (ids: string[]) => Promise<boolean>;
  purgeTasks: (ids: string[]) => Promise<boolean>;
  saveIdea: (i: Partial<Idea>, id?: string) => Promise<Idea | null>;
  deleteIdea: (id: string) => Promise<boolean>;
  saveEarnBrand: (b: Partial<EarnBrand>, id?: string) => Promise<EarnBrand | null>;
  deleteEarnBrand: (id: string) => Promise<EarnBrand | null>;
  restoreEarnBrand: (b: EarnBrand) => Promise<boolean>;
  addIncome: (earnId: string, paid: number, paidCur: Currency, status?: EarnStatus) => Promise<boolean>;
  undoIncome: (h: EarnHistory) => Promise<boolean>;
  setUsdRate: (n: number) => Promise<boolean>;
  toggleReminder: (r: TalentReminder) => Promise<void>;
  sendMessage: (m: Partial<Message>) => Promise<Message | null>;
  ackMessage: (id: string) => Promise<void>;
  saveBrand: (b: Partial<Brand>, id?: string) => Promise<Brand | null>;
  setBrandStatus: (id: string, status: Brand['status']) => Promise<boolean>;
  updateProfile: (patch: Partial<Profile>) => Promise<boolean>;
}

export function useStore(session: Session | null, onError: (msg: string) => void): Store {
  const uid = session?.user.id ?? null;
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reminders, setReminders] = useState<TalentReminder[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [v2, setV2] = useState(false);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [earnBrands, setEarnBrands] = useState<EarnBrand[]>([]);
  const [earnHistory, setEarnHistory] = useState<EarnHistory[]>([]);
  const [usdRate, setRate] = useState(18438);
  const [day, setDay] = useState(today());
  const errRef = useRef(onError);
  errRef.current = onError;

  const fail = (e: { message?: string } | null | undefined, fallback = 'Gagal menyimpan') => {
    if (e) errRef.current(e.message || fallback);
    return !e;
  };

  const reload = useCallback(async () => {
    if (!uid) return;
    try {
      await sb.rpc('generate_tasks');
      const from = addDays(today(), -190);
      const fromIso = new Date(Date.now() - 190 * 86400000).toISOString();
      const [p, b, t, r, m] = await Promise.all([
        sb.from('profiles').select('*'),
        sb.from('brands').select('*').neq('status', 'deleted').order('sort').order('created_at'),
        sb.from('tasks').select('*').or(`date.gte.${from},status.neq.done`).order('date').limit(6000),
        sb.from('talent_reminders').select('*').gte('remind_at', fromIso).limit(6000),
        sb.from('messages').select('*').gte('send_at', new Date(Date.now() - 45 * 86400000).toISOString()).order('send_at')
      ]);
      const firstErr = [p, b, t, r, m].find((x) => x.error)?.error;
      if (firstErr) throw firstErr;
      setProfiles((p.data as Profile[]) || []);
      setBrands((b.data as Brand[]) || []);
      setTasks((t.data as Task[]) || []);
      setReminders((r.data as TalentReminder[]) || []);
      setMessages((m.data as Message[]) || []);
      setError(null);
      // tabel v2 (kalau SQL update belum dijalankan, fitur ini diam-diam nonaktif)
      const [i, eb, eh, es] = await Promise.all([
        sb.from('ideas').select('*').order('created_at', { ascending: false }).limit(500),
        sb.from('earn_brands').select('*').order('created_at'),
        sb.from('earn_history').select('*').order('created_at', { ascending: false }).limit(3000),
        sb.from('earn_settings').select('*').eq('id', 1).maybeSingle()
      ]);
      const ok = ![i, eb, eh, es].some((x) => x.error);
      setV2(ok);
      if (ok) {
        setIdeas((i.data as Idea[]) || []);
        setEarnBrands(((eb.data as EarnBrand[]) || []).map(numEarn));
        setEarnHistory(((eh.data as EarnHistory[]) || []).map(numHist));
        if ((es.data as any)?.usd_rate) setRate(Number((es.data as any).usd_rate));
      }
    } catch (e: any) {
      setError(e?.message || 'Gagal memuat data');
    } finally {
      setReady(true);
    }
  }, [uid]);

  useEffect(() => {
    setReady(false);
    reload();
  }, [reload]);

  // ganti hari → generate tugas baru (tugas lama tetap ada sebagai overdue)
  useEffect(() => {
    const check = () => {
      const t = today();
      setDay((d) => {
        if (d !== t) { reload(); return t; }
        return d;
      });
    };
    const iv = window.setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(iv); document.removeEventListener('visibilitychange', check); };
  }, [reload]);

  // realtime: perubahan dari HP pasangan langsung muncul
  useEffect(() => {
    if (!uid) return;
    const handle = <T extends Row>(set: React.Dispatch<React.SetStateAction<T[]>>) => (payload: any) => {
      if (payload.eventType === 'DELETE') set((l) => remove(l, payload.old.id));
      else set((l) => upsert(l, payload.new as T));
    };
    const ch = sb
      .channel('ruagents')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, handle(setTasks))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'talent_reminders' }, handle(setReminders))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, handle(setMessages))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, handle(setProfiles))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ideas' }, handle(setIdeas))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'earn_brands' }, (payload: any) => {
        if (payload.eventType === 'DELETE') setEarnBrands((l) => remove(l, payload.old.id));
        else setEarnBrands((l) => upsert(l, numEarn(payload.new)));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'earn_history' }, (payload: any) => {
        if (payload.eventType === 'DELETE') setEarnHistory((l) => remove(l, payload.old.id));
        else setEarnHistory((l) => upsert(l, numHist(payload.new)).sort((a, b) => b.created_at.localeCompare(a.created_at)));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'earn_settings' }, (payload: any) => { if (payload.new?.usd_rate) setRate(Number(payload.new.usd_rate)); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'brands' }, (payload: any) => {
        if (payload.eventType === 'DELETE' || payload.new?.status === 'deleted') setBrands((l) => remove(l, payload.old?.id || payload.new.id));
        else setBrands((l) => upsert(l, payload.new as Brand));
      })
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [uid]);

  const me = useMemo(() => profiles.find((p) => p.id === uid) || null, [profiles, uid]);
  const other = useMemo(() => profiles.find((p) => p.id !== uid) || null, [profiles, uid]);

  const updateTask = useCallback(async (id: string, patch: Partial<Task>) => {
    setTasks((l) => l.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    const { data, error } = await sb.from('tasks').update(patch).eq('id', id).select().single();
    if (error) { fail(error); reload(); return false; }
    setTasks((l) => upsert(l, data as Task));
    // reminder talent bisa berubah karena trigger
    if ('talent_id' in patch || 'creator_id' in patch || 'uploader_id' in patch || 'date' in patch || 'due_time' in patch || 'shoot_time' in patch || 'due_date' in patch || 'status' in patch) {
      const r = await sb.from('talent_reminders').select('*').eq('task_id', id);
      if (!r.error) setReminders((l) => [...l.filter((x) => x.task_id !== id), ...((r.data as TalentReminder[]) || [])]);
    }
    return true;
  }, [reload]);

  const toggleDone = useCallback((t: Task) => updateTask(t.id, { status: t.status === 'done' ? 'todo' : 'done' }), [updateTask]);

  const createTask = useCallback(async (t: Partial<Task>) => {
    const { data, error } = await sb.from('tasks').insert({ ...t, created_by: uid }).select().single();
    if (error) { fail(error); return null; }
    setTasks((l) => upsert(l, data as Task));
    const r = await sb.from('talent_reminders').select('*').eq('task_id', (data as Task).id);
    if (!r.error) setReminders((l) => [...l, ...((r.data as TalentReminder[]) || [])]);
    return data as Task;
  }, [uid]);

  // v2: hapus = masuk tempat sampah 7 hari (bisa dibalikin). Sebelum v2: hapus permanen.
  const deleteTasks = useCallback(async (ids: string[]) => {
    if (!ids.length) return true;
    const at = new Date().toISOString();
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100);
      const { error } = v2 ? await sb.from('tasks').update({ deleted_at: at }).in('id', part) : await sb.from('tasks').delete().in('id', part);
      if (error) return fail(error);
      setTasks((l) => (v2 ? l.map((t) => (part.includes(t.id) ? { ...t, deleted_at: at } : t)) : l.filter((t) => !part.includes(t.id))));
      setReminders((l) => l.filter((r) => !part.includes(r.task_id) || r.done));
    }
    return true;
  }, [v2]);
  const deleteTask = useCallback((id: string) => deleteTasks([id]), [deleteTasks]);

  const restoreTasks = useCallback(async (ids: string[]) => {
    if (!ids.length) return true;
    const { error } = await sb.from('tasks').update({ deleted_at: null }).in('id', ids);
    if (error) return fail(error);
    setTasks((l) => l.map((t) => (ids.includes(t.id) ? { ...t, deleted_at: null } : t)));
    const r = await sb.from('talent_reminders').select('*').in('task_id', ids);
    if (!r.error) setReminders((l) => [...l.filter((x) => !ids.includes(x.task_id)), ...((r.data as TalentReminder[]) || [])]);
    return true;
  }, []);

  const purgeTasks = useCallback(async (ids: string[]) => {
    if (!ids.length) return true;
    const { error } = await sb.from('tasks').delete().in('id', ids);
    if (error) return fail(error);
    setTasks((l) => l.filter((t) => !ids.includes(t.id)));
    return true;
  }, []);

  // ---------- bank ide ----------
  const saveIdea = useCallback(async (i: Partial<Idea>, id?: string) => {
    const q = id ? sb.from('ideas').update(i).eq('id', id) : sb.from('ideas').insert({ ...i, created_by: uid });
    const { data, error } = await q.select().single();
    if (error) { fail(error); return null; }
    setIdeas((l) => (id ? upsert(l, data as Idea) : [data as Idea, ...l.filter((x) => x.id !== (data as Idea).id)]));
    return data as Idea;
  }, [uid]);
  const deleteIdea = useCallback(async (id: string) => {
    const { error } = await sb.from('ideas').delete().eq('id', id);
    if (error) return fail(error);
    setIdeas((l) => remove(l, id));
    return true;
  }, []);

  // ---------- duit ----------
  const saveEarnBrand = useCallback(async (b: Partial<EarnBrand>, id?: string) => {
    const old = id ? earnBrands.find((x) => x.id === id) : undefined;
    const q = id ? sb.from('earn_brands').update(b).eq('id', id) : sb.from('earn_brands').insert({ owner_id: uid, ...b });
    const { data, error } = await q.select().single();
    if (error) { fail(error); return null; }
    const row = numEarn(data);
    setEarnBrands((l) => upsert(l, row));
    // catat perubahan nominal di riwayat
    const delta = old ? round2(row.amount - (old.currency === row.currency ? old.amount : convert(old.amount, old.currency, row.currency, usdRate))) : row.amount;
    if (!old || delta) {
      const h = await sb.from('earn_history').insert({ earn_brand_id: row.id, kind: old ? 'edit' : 'new', amount: delta, paid_amount: delta, paid_currency: row.currency, currency: row.currency, after: row.amount, status: row.status, created_by: uid }).select().single();
      if (!h.error) setEarnHistory((l) => [numHist(h.data), ...l]);
    }
    return row;
  }, [uid, earnBrands, usdRate]);

  const deleteEarnBrand = useCallback(async (id: string) => {
    const b = earnBrands.find((x) => x.id === id);
    if (!b) return null;
    const { error } = await sb.from('earn_brands').delete().eq('id', id);
    if (error) { fail(error); return null; }
    setEarnBrands((l) => remove(l, id));
    return b;
  }, [earnBrands]);
  const restoreEarnBrand = useCallback(async (b: EarnBrand) => {
    const { data, error } = await sb.from('earn_brands').insert(b).select().single();
    if (error) return fail(error);
    setEarnBrands((l) => upsert(l, numEarn(data)));
    return true;
  }, []);

  const addIncome = useCallback(async (earnId: string, paid: number, paidCur: Currency, status?: EarnStatus) => {
    const b = earnBrands.find((x) => x.id === earnId);
    if (!b || !(paid > 0)) return false;
    const x = convert(paid, paidCur, b.currency, usdRate);
    const after = round2(b.amount + x);
    const patch: Partial<EarnBrand> = { amount: after, ...(status ? { status } : {}) };
    const { error } = await sb.from('earn_brands').update(patch).eq('id', b.id);
    if (error) return fail(error);
    setEarnBrands((l) => l.map((e) => (e.id === b.id ? { ...e, ...patch } : e)));
    const h = await sb.from('earn_history').insert({ earn_brand_id: b.id, kind: 'add', amount: x, paid_amount: paid, paid_currency: paidCur, currency: b.currency, after, status: status || b.status, created_by: uid }).select().single();
    if (!h.error) setEarnHistory((l) => [numHist(h.data), ...l]);
    return true;
  }, [earnBrands, usdRate, uid]);

  const undoIncome = useCallback(async (h: EarnHistory) => {
    const b = earnBrands.find((x) => x.id === h.earn_brand_id);
    const del = await sb.from('earn_history').delete().eq('id', h.id);
    if (del.error) return fail(del.error);
    setEarnHistory((l) => remove(l, h.id));
    if (b && h.kind !== 'new') {
      const amount = Math.max(0, round2(b.amount - convert(h.amount, h.currency, b.currency, usdRate)));
      const { error } = await sb.from('earn_brands').update({ amount }).eq('id', b.id);
      if (error) return fail(error);
      setEarnBrands((l) => l.map((e) => (e.id === b.id ? { ...e, amount } : e)));
    }
    return true;
  }, [earnBrands, usdRate]);

  const setUsdRate = useCallback(async (n: number) => {
    if (!(n > 0)) return false;
    const old = usdRate;
    setRate(n);
    const { error } = await sb.from('earn_settings').upsert({ id: 1, usd_rate: n });
    if (error) { setRate(old); return fail(error); }
    return true;
  }, [usdRate]);

  const toggleReminder = useCallback(async (r: TalentReminder) => {
    setReminders((l) => l.map((x) => (x.id === r.id ? { ...x, done: !r.done } : x)));
    const { error } = await sb.from('talent_reminders').update({ done: !r.done }).eq('id', r.id);
    if (error) { fail(error); reload(); }
  }, [reload]);

  const sendMessage = useCallback(async (m: Partial<Message>) => {
    const { data, error } = await sb.from('messages').insert({ ...m, from_id: uid }).select().single();
    if (error) { fail(error, 'Gagal mengirim'); return null; }
    setMessages((l) => upsert(l, data as Message));
    return data as Message;
  }, [uid]);

  const ackMessage = useCallback(async (id: string) => {
    const acked_at = new Date().toISOString();
    setMessages((l) => l.map((x) => (x.id === id ? { ...x, acked_at } : x)));
    const { error } = await sb.from('messages').update({ acked_at }).eq('id', id);
    if (error) fail(error);
  }, []);

  const saveBrand = useCallback(async (b: Partial<Brand>, id?: string) => {
    const q = id ? sb.from('brands').update(b).eq('id', id) : sb.from('brands').insert(b);
    const { data, error } = await q.select().single();
    if (error) { fail(error); return null; }
    setBrands((l) => upsert(l, data as Brand));
    await sb.rpc('generate_tasks');
    await reload();
    return data as Brand;
  }, [reload]);

  const setBrandStatus = useCallback(async (id: string, status: Brand['status']) => {
    const { error } = await sb.from('brands').update({ status }).eq('id', id);
    if (error) return fail(error);
    if (status === 'deleted') {
      // hapus permanen: tugas brand ini ikut dihapus
      await sb.from('tasks').delete().eq('brand_id', id);
      setBrands((l) => remove(l, id));
      setTasks((l) => l.filter((t) => t.brand_id !== id));
    } else if (status === 'archived') {
      // lepas dari board: tugas yang belum beres ikut hilang, yang sudah beres tetap jadi riwayat
      await sb.from('tasks').delete().eq('brand_id', id).neq('status', 'done').neq('status', 'skipped');
      setBrands((l) => l.map((x) => (x.id === id ? { ...x, status } : x)));
      setTasks((l) => l.filter((t) => !(t.brand_id === id && t.status !== 'done' && t.status !== 'skipped')));
    } else {
      setBrands((l) => l.map((x) => (x.id === id ? { ...x, status } : x)));
      if (status === 'active') { await sb.rpc('generate_tasks'); await reload(); }
    }
    return true;
  }, [reload]);

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    if (!uid) return false;
    setProfiles((l) => l.map((p) => (p.id === uid ? { ...p, ...patch } : p)));
    const { error } = await sb.from('profiles').update(patch).eq('id', uid);
    return fail(error);
  }, [uid]);

  const visible = useMemo(() => tasks.filter((t) => !t.deleted_at), [tasks]);
  const trash = useMemo(() => tasks.filter((t) => t.deleted_at).sort((a, b) => (b.deleted_at || '').localeCompare(a.deleted_at || '')), [tasks]);

  return {
    ready, error, me, other, profiles, brands, tasks: visible, reminders, messages, day, reload,
    v2, trash, ideas, earnBrands, earnHistory, usdRate,
    updateTask, toggleDone, createTask, deleteTask, deleteTasks, restoreTasks, purgeTasks, toggleReminder, sendMessage, ackMessage,
    saveBrand, setBrandStatus, updateProfile,
    saveIdea, deleteIdea, saveEarnBrand, deleteEarnBrand, restoreEarnBrand, addIncome, undoIncome, setUsdRate
  };
}
