// PROTOTYPE ONLY: pengganti Supabase yang jalan di browser (data contoh, disimpan di HP sendiri).
// Dipakai lewat alias di vite.config.ts saat build `--mode demo`.

export type Session = { user: { id: string; email: string }; access_token: string };

const KIRA = 'u-kira';
const NOFRI = 'u-nofri';
const KEY = 'ruagents-demo-v2';

type Row = Record<string, any>;
type DB = { profiles: Row[]; brands: Row[]; tasks: Row[]; talent_reminders: Row[]; messages: Row[]; push_subscriptions: Row[]; ideas: Row[]; earn_brands: Row[]; earn_history: Row[]; earn_settings: Row[]; tombstones: string[]; uid: string };

const uuid = () => (crypto as any).randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
const nowIso = () => new Date().toISOString();
const wibDate = (d = new Date()) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = (iso: string) => { const d = new Date(iso + 'T00:00:00Z'); const w = (d.getUTCDay() + 6) % 7; return addDays(iso, -w); };
const wibTs = (date: string, time: string) => new Date(date + 'T' + time.slice(0, 5) + ':00+07:00');
const hm = (t: string) => t.slice(0, 5);

const REM = { brief: { on: true, time: '08:00' }, start: { on: true, time: '09:00' }, check: { on: true, time: '12:00' }, remain: { on: true, time: '17:00' }, eod: { on: true, time: '21:00' } };

function seed(): DB {
  const profiles = [
    { id: KIRA, name: 'Kira', avatar: 'kira', role: 'owner', device: 'ios', warmup_minutes: 30, draft_minutes: 120, edit_minutes: 60, reminder_times: REM, created_at: nowIso() },
    { id: NOFRI, name: 'Nofri', avatar: 'nofri', role: 'member', device: 'android', warmup_minutes: 30, draft_minutes: 120, edit_minutes: 60, reminder_times: REM, created_at: nowIso() }
  ];
  const B: [string, string, string, string, number, number, string, string | null, string, string, string | null][] = [
    ['Joki Proyek', '#D35F27', '#FFE1CF', 'daily', 3, 3, KIRA, null, KIRA, '19:00', null],
    ['Solvely', '#4F5FE0', '#DDE2FF', 'daily', 1, 2, KIRA, NOFRI, NOFRI, '18:00', '10:30'],
    ['Goprep', '#1A8259', '#D3F2E3', 'daily', 1, 2, KIRA, null, KIRA, '20:00', null],
    ['CSCA ID', '#7E4FCC', '#E8DDFA', 'weekly', 1, 1, KIRA, null, KIRA, '19:00', null],
    ['Omongin ID', '#B23F82', '#F7DCEC', 'flex', 3, 4, KIRA, NOFRI, KIRA, '21:00', '14:30'],
    ['Fabs Co', '#8A6600', '#FBEFB8', 'flex', 5, 5, KIRA, null, KIRA, '19:00', null],
    ['Picsart', '#157F8A', '#D2F1F4', 'daily', 1, 2, KIRA, null, KIRA, '17:00', null],
    ['Yope', '#D23F46', '#FFDADB', 'daily', 2, 2, NOFRI, null, NOFRI, '21:00', null]
  ];
  const brands = B.map((b, i) => ({
    id: 'b-' + i, name: b[0], ink: b[1], bg: b[2], schedule: b[3], target_min: b[4], target_max: b[5],
    default_creator: b[6], default_talent: b[7], default_uploader: b[8], default_deadline: b[9] + ':00', default_shoot: b[10] ? b[10] + ':00' : null,
    deal_until: b[0] === 'Fabs Co' ? addDays(wibDate(), 5) : null, status: 'active', sort: i + 1, created_at: nowIso(),
    skip_missed: b[3] === 'daily', brief: b[0] === 'Solvely' ? { format: 'TikTok 9:16, 30–45 detik', cta: 'Coba Solvely gratis, link di bio', hashtags: '#solvely #belajar', donts: 'Jangan bilang bisa nyontek' } : {}
  }));
  const ebRows: [string, number, string, string | null][] = [['Astra AI + JobStep', 1513.67, 'USD', null], ['Picsart', 907, 'USD', 'Picsart'], ['Varenchat', 25, 'USD', null], ['Kaleidly', 84, 'USD', null], ['GoPrep', 48, 'USD', 'Goprep'], ['Bleam AI', 1090000, 'IDR', null], ['Omongin.id', 357000, 'IDR', 'Omongin ID'], ['CSCA.ID', 1200000, 'IDR', 'CSCA ID'], ['Fabs & Co', 500000, 'IDR', 'Fabs Co'], ['Solvely', 27, 'USD', 'Solvely']];
  const earn_brands = ebRows.map(([name, amount, currency, link], i) => ({ id: 'e-' + i, name, amount, currency, status: 'masuk', owner_id: KIRA, brand_id: brands.find((b) => b.name === link)?.id || null, created_at: new Date(Date.UTC(2026, 11, 16, 14, i)).toISOString() }));
  const eh = (n: string, kind: string, x: number, paid: number, pc: string, after: number, at: string) => ({ id: uuid(), earn_brand_id: earn_brands.find((e) => e.name === n)!.id, kind, amount: x, paid_amount: paid, paid_currency: pc, currency: earn_brands.find((e) => e.name === n)!.currency, after, status: 'masuk', created_by: KIRA, created_at: at });
  const earn_history = [
    eh('Astra AI + JobStep', 'add', 65.08, 1200000, 'IDR', 1513.67, '2026-12-20T09:33:48Z'),
    eh('Kaleidly', 'edit', 36, 36, 'USD', 84, '2026-12-20T09:31:49Z'),
    eh('Picsart', 'edit', 74, 74, 'USD', 907, '2026-12-20T09:30:17Z'),
    eh('Astra AI + JobStep', 'add', 61.83, 61.83, 'USD', 1448.59, '2026-12-16T14:33:36Z'),
    eh('Picsart', 'add', 27, 27, 'USD', 833, '2026-12-16T14:33:13Z')
  ];
  const ideas = [
    { id: uuid(), title: 'POV mahasiswa begadang ngerjain tugas, terus nemu Solvely', notes: '', brand_id: brands.find((b) => b.name === 'Solvely')!.id, used_task_id: null, created_by: KIRA, created_at: nowIso() },
    { id: uuid(), title: 'Behind the scene shooting 3 brand sehari', notes: '', brand_id: null, used_task_id: null, created_by: NOFRI, created_at: nowIso() }
  ];
  const db: DB = { profiles, brands, tasks: [], talent_reminders: [], messages: [], push_subscriptions: [], ideas, earn_brands, earn_history, earn_settings: [{ id: 1, usd_rate: 18438 }], tombstones: [], uid: KIRA };
  const day = wibDate();
  // seminggu terakhir: sebagian besar beres, biar statistik ada isinya
  for (let i = 6; i >= 1; i--) {
    generate(db, addDays(day, -i));
  }
  for (const t of db.tasks) if (t.date < day) { const done = Math.random() < 0.95; t.status = done ? 'done' : 'todo'; t.completed_at = done ? wibTs(t.date, '16:00').toISOString() : null; }
  generate(db, day);
  const first = db.tasks.find((t) => t.date === day);
  if (first) first.status = 'in_progress';
  db.messages.push({ id: uuid(), from_id: NOFRI, to_id: KIRA, task_id: null, kind: 'info', body: 'Solvely udah aku shoot ya, tinggal edit 🙌', send_at: new Date(Date.now() - 50 * 60000).toISOString(), repeat_minutes: null, acked_at: null, created_at: nowIso() });
  return db;
}

function syncReminders(db: DB, t: Row) {
  db.talent_reminders = db.talent_reminders.filter((r) => !(r.task_id === t.id && !r.done));
  if (!t.talent_id || t.deleted_at) return;
  const wm = db.profiles.find((p) => p.id === t.talent_id)?.warmup_minutes ?? 30;
  const due = wibTs(t.due_date, t.due_time);
  const shoot = t.shoot_time ? wibTs(t.date, t.shoot_time) : new Date(wibTs(t.date, t.due_time).getTime() - 4 * 3600000);
  const add = (kind: string, at: Date) => {
    if (db.talent_reminders.some((r) => r.task_id === t.id && r.kind === kind)) return;
    db.talent_reminders.push({ id: uuid(), task_id: t.id, person_id: t.talent_id, kind, remind_at: at.toISOString(), done: t.status === 'done' });
  };
  const cr = db.profiles.find((p) => p.id === (t.creator_id || t.talent_id));
  const addFor = (kind: string, pid: string, at: Date) => {
    if (db.talent_reminders.some((r) => r.task_id === t.id && r.kind === kind)) return;
    db.talent_reminders.push({ id: uuid(), task_id: t.id, person_id: pid, kind, remind_at: at.toISOString(), done: t.status === 'done' || t.status === 'skipped' });
  };
  addFor('draft', t.creator_id || t.talent_id, new Date(shoot.getTime() - (cr?.draft_minutes ?? 120) * 60000));
  add('warmup', new Date(shoot.getTime() - wm * 60000));
  add('shooting', shoot);
  addFor('edit', t.creator_id || t.talent_id, new Date(shoot.getTime() + (cr?.edit_minutes ?? 60) * 60000));
  addFor('upload', t.uploader_id || t.talent_id, new Date(due.getTime() - 30 * 60000));
}

function newTask(db: DB, v: Row): Row {
  const t: Row = {
    id: uuid(), brand_id: null, title: 'Tugas', date: wibDate(), due_date: v.date || wibDate(), due_time: '20:00:00', shoot_time: null,
    creator_id: null, talent_id: null, uploader_id: null, status: 'todo', notes: '', drive_url: '', reference_url: '', published_url: '',
    is_custom: false, gen_key: null, completed_at: null, created_by: db.uid, created_at: nowIso(), stage: null, revisions: 0, links: {}, deleted_at: null, ...v
  };
  if (t.due_time && t.due_time.length === 5) t.due_time += ':00';
  if (t.shoot_time && t.shoot_time.length === 5) t.shoot_time += ':00';
  if (t.status === 'done' && !t.completed_at) t.completed_at = nowIso();
  db.tasks.push(t);
  syncReminders(db, t);
  return t;
}

function generate(db: DB, d = wibDate()) {
  let n = 0;
  const wk = mondayOf(d), wkEnd = addDays(wk, 6);
  for (const b of db.brands) {
    if (b.status !== 'active' || (b.deal_until && b.deal_until < d)) continue;
    for (let i = 1; i <= b.target_min; i++) {
      const daily = b.schedule === 'daily';
      const k = daily ? `${b.id}:${d}:${i}` : `${b.id}:w${wk}:${i}`;
      if (db.tombstones.includes(k) || db.tasks.some((t) => t.gen_key === k)) continue;
      const spread = addDays(wk, Math.floor(((i - 1) * 7) / b.target_min));
      const date = daily ? d : (spread > d ? spread : d);
      newTask(db, {
        brand_id: b.id, title: `${b.name} – Post ${i}`, date, due_date: daily ? d : wkEnd, due_time: b.default_deadline, shoot_time: b.default_shoot,
        creator_id: b.default_creator, talent_id: b.default_talent, uploader_id: b.default_uploader, gen_key: k
      });
      n++;
    }
  }
  for (const t of db.tasks) {
    const b = db.brands.find((x) => x.id === t.brand_id);
    if (b?.skip_missed && !t.is_custom && !['done', 'skipped'].includes(t.status) && !t.deleted_at && t.due_date < d) t.status = 'skipped';
  }
  return n;
}

let mem: DB | null = null;
function load(): DB {
  if (mem) return mem;
  try { const s = localStorage.getItem(KEY); if (s) mem = JSON.parse(s); } catch { /* storage tidak ada */ }
  if (!mem) { mem = seed(); save(); }
  return mem!;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* abaikan */ } }

// ---- realtime palsu: kabari layar kalau ada perubahan (tab lain / ganti akun) ----
type Listener = { table: string; cb: (p: any) => void };
let listeners: Listener[] = [];
const emit = (table: string, eventType: string, n: Row | null, o: Row | null) => {
  for (const l of listeners) if (l.table === table) setTimeout(() => l.cb({ eventType, new: n || {}, old: o || {} }), 0);
};

// ---- query builder ----
type Filter = (r: Row) => boolean;
function parseVal(v: string) { return v; }
class Q implements PromiseLike<{ data: any; error: any }> {
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
  private payload: any = null;
  private filters: Filter[] = [];
  private orders: string[] = [];
  private lim = Infinity;
  private one = false;
  constructor(private table: string) {}
  select() { return this; }
  insert(v: any) { this.op = 'insert'; this.payload = v; return this; }
  upsert(v: any) { this.op = 'upsert'; this.payload = v; return this; }
  update(v: any) { this.op = 'update'; this.payload = v; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: any) { this.filters.push((r) => r[c] !== v); return this; }
  gte(c: string, v: any) { this.filters.push((r) => r[c] >= v); return this; }
  lte(c: string, v: any) { this.filters.push((r) => r[c] <= v); return this; }
  in(c: string, v: any[]) { this.filters.push((r) => v.includes(r[c])); return this; }
  or(expr: string) {
    const parts = expr.split(',').map((p) => { const [c, op, ...rest] = p.split('.'); return { c, op, v: parseVal(rest.join('.')) }; });
    this.filters.push((r) => parts.some(({ c, op, v }) => (op === 'eq' ? r[c] === v : op === 'neq' ? r[c] !== v : op === 'gte' ? r[c] >= v : op === 'lte' ? r[c] <= v : false)));
    return this;
  }
  private desc = new Set<string>();
  order(c: string, o?: { ascending?: boolean }) { this.orders.push(c); if (o && o.ascending === false) this.desc.add(c); return this; }
  limit(n: number) { this.lim = n; return this; }
  single() { this.one = true; return this; }
  maybeSingle() { this.one = true; return this; }
  then<A, B>(ok?: ((v: { data: any; error: any }) => A | PromiseLike<A>) | null, bad?: ((e: any) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(ok, bad);
  }
  private run(): { data: any; error: any } {
    const db = load();
    const tbl = (db as any)[this.table] as Row[];
    if (!tbl) return { data: this.one ? null : [], error: null };
    const match = (r: Row) => this.filters.every((f) => f(r));
    let out: Row[] = [];
    if (this.op === 'select') {
      out = tbl.filter(match);
      for (const c of [...this.orders].reverse()) out.sort((a, b) => (this.desc.has(c) ? -1 : 1) * String(a[c] ?? '').localeCompare(String(b[c] ?? '')));
      out = out.slice(0, this.lim);
    } else if (this.op === 'insert' || this.op === 'upsert') {
      const rows = Array.isArray(this.payload) ? this.payload : [this.payload];
      for (const v of rows) {
        if (this.table === 'brands' && db.uid !== KIRA) return { data: null, error: { message: 'Cuma Kira yang bisa ubah brand.' } };
        let r: Row;
        if (this.table === 'tasks') r = newTask(db, v);
        else {
          const ex = this.op === 'upsert' ? tbl.find((x) => (v.endpoint && x.endpoint === v.endpoint) || (v.id !== undefined && x.id === v.id)) : null;
          if (ex) { Object.assign(ex, v); r = ex; }
          else {
            r = { id: uuid(), created_at: nowIso(), ...v };
            if (this.table === 'brands') { r.status ??= 'active'; r.sort ??= tbl.length + 1; r.deal_until ??= null; r.default_shoot ??= null; r.default_talent ??= null; }
            if (this.table === 'messages') { r.send_at ??= nowIso(); r.acked_at ??= null; r.task_id ??= null; r.repeat_minutes ??= null; r.kind ??= 'info'; }
            tbl.push(r);
          }
        }
        out.push(r);
        emit(this.table, 'INSERT', r, null);
      }
    } else if (this.op === 'update') {
      if (this.table === 'brands' && db.uid !== KIRA) return { data: null, error: { message: 'Cuma Kira yang bisa ubah brand.' } };
      for (const r of tbl.filter(match)) {
        const before = { ...r };
        Object.assign(r, this.payload);
        if (this.table === 'tasks') {
          if ((r.status === 'done' || r.status === 'skipped') && before.status !== r.status) {
            if (r.status === 'done') r.completed_at = nowIso();
            for (const rm of db.talent_reminders) if (rm.task_id === r.id) rm.done = true;
          } else if (r.status !== 'done') r.completed_at = null;
          if (r.due_date < r.date && r.date !== before.date) r.due_date = r.date;
          for (const k of ['due_time', 'shoot_time']) if (r[k] && r[k].length === 5) r[k] += ':00';
          if (['talent_id', 'creator_id', 'uploader_id', 'shoot_time', 'due_time', 'due_date', 'date', 'deleted_at'].some((k) => r[k] !== before[k])) syncReminders(db, r);
        }
        out.push(r);
        emit(this.table, 'UPDATE', r, before);
      }
    } else if (this.op === 'delete') {
      const gone = tbl.filter(match);
      (db as any)[this.table] = tbl.filter((r) => !match(r));
      for (const r of gone) {
        if (this.table === 'tasks') {
          if (r.gen_key) db.tombstones.push(r.gen_key);
          db.talent_reminders = db.talent_reminders.filter((x) => x.task_id !== r.id);
        }
        emit(this.table, 'DELETE', null, r);
      }
      out = gone;
    }
    save();
    const data = this.one ? out[0] ?? null : out;
    return { data: data && JSON.parse(JSON.stringify(data)), error: null };
  }
}

// ---- auth palsu ----
const session = (): Session => {
  const db = load();
  return { user: { id: db.uid, email: db.uid === KIRA ? 'kira@demo' : 'nofri@demo' }, access_token: 'demo' };
};
const authCbs: ((e: string, s: Session | null) => void)[] = [];

export function demoSwitchUser() {
  const db = load();
  db.uid = db.uid === KIRA ? NOFRI : KIRA;
  save();
  const s = session();
  authCbs.forEach((cb) => cb('SIGNED_IN', s));
}
export function demoReset() {
  try { localStorage.removeItem(KEY); } catch { /* */ }
  mem = null;
  load();
  const s = session();
  authCbs.forEach((cb) => cb('SIGNED_IN', null));
  setTimeout(() => authCbs.forEach((cb) => cb('SIGNED_IN', s)), 30);
}
export const demoWho = () => (load().uid === KIRA ? 'Kira' : 'Nofri');

export function createClient(..._args: any[]) {
  return {
    from: (t: string) => new Q(t),
    rpc: async (name: string) => {
      if (name !== 'generate_tasks') return { data: null, error: null };
      const db = load();
      const n = generate(db);
      save();
      return { data: n, error: null };
    },
    channel: () => {
      const mine: Listener[] = [];
      const ch: any = {
        on: (_k: string, opt: { table: string }, cb: (p: any) => void) => { const l = { table: opt.table, cb }; mine.push(l); listeners.push(l); return ch; },
        subscribe: () => ch,
        _mine: mine
      };
      return ch;
    },
    removeChannel: (ch: any) => { listeners = listeners.filter((l) => !(ch?._mine || []).includes(l)); },
    auth: {
      getSession: async () => ({ data: { session: session() }, error: null }),
      getUser: async () => ({ data: { user: session().user }, error: null }),
      onAuthStateChange: (cb: (e: string, s: Session | null) => void) => {
        authCbs.push(cb);
        return { data: { subscription: { unsubscribe: () => { const i = authCbs.indexOf(cb); if (i >= 0) authCbs.splice(i, 1); } } } };
      },
      signInWithPassword: async () => ({ data: { session: session() }, error: null }),
      signOut: async () => { demoSwitchUser(); return { error: null }; },
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      updateUser: async () => ({ data: {}, error: null })
    }
  };
}
