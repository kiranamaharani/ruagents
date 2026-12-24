import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sb } from './supabase';
import { addDays, today } from './date';
import type { Brand, Message, Profile, TalentReminder, Task } from './types';

type Row = { id: string };
function upsert<T extends Row>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row];
  const next = list.slice();
  next[i] = { ...next[i], ...row };
  return next;
}
const remove = <T extends Row>(list: T[], id: string) => list.filter((x) => x.id !== id);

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
  reload: () => Promise<void>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<boolean>;
  toggleDone: (t: Task) => Promise<boolean>;
  createTask: (t: Partial<Task>) => Promise<Task | null>;
  deleteTask: (id: string) => Promise<boolean>;
  deleteTasks: (ids: string[]) => Promise<boolean>;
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
    if ('talent_id' in patch || 'uploader_id' in patch || 'date' in patch || 'due_time' in patch || 'shoot_time' in patch || 'due_date' in patch || 'status' in patch) {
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

  const deleteTask = useCallback(async (id: string) => {
    const { error } = await sb.from('tasks').delete().eq('id', id);
    if (error) return fail(error);
    setTasks((l) => remove(l, id));
    setReminders((l) => l.filter((r) => r.task_id !== id));
    return true;
  }, []);

  const deleteTasks = useCallback(async (ids: string[]) => {
    if (!ids.length) return true;
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100);
      const { error } = await sb.from('tasks').delete().in('id', part);
      if (error) return fail(error);
      setTasks((l) => l.filter((t) => !part.includes(t.id)));
      setReminders((l) => l.filter((r) => !part.includes(r.task_id)));
    }
    return true;
  }, []);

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
      await sb.from('tasks').delete().eq('brand_id', id).neq('status', 'done');
      setBrands((l) => l.map((x) => (x.id === id ? { ...x, status } : x)));
      setTasks((l) => l.filter((t) => !(t.brand_id === id && t.status !== 'done')));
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

  return {
    ready, error, me, other, profiles, brands, tasks, reminders, messages, day, reload,
    updateTask, toggleDone, createTask, deleteTask, deleteTasks, toggleReminder, sendMessage, ackMessage,
    saveBrand, setBrandStatus, updateProfile
  };
}
