import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { configured, sb } from './lib/supabase';
import { useStore } from './lib/store';
import { Ctx, type SheetState, type Tab, type AppCtx } from './ctx';
import { Avatar, Blob, Icon } from './components/Art';
import Login from './screens/Login';
import Home from './screens/Home';
import Tasks from './screens/Tasks';
import Calendar from './screens/Calendar';
import Stats from './screens/Stats';
import TaskDetail from './sheets/TaskDetail';
import TaskNew from './sheets/TaskNew';
import Remind from './sheets/Remind';
import Inbox from './sheets/Inbox';
import Brands from './sheets/Brands';
import BrandForm from './sheets/BrandForm';
import ProfileSheet from './sheets/Profile';
import Command from './sheets/Command';
import Money from './screens/Money';
import { EarnDetail, EarnForm, IncomeSheet, RateSheet } from './sheets/Earn';
import Ideas from './sheets/Ideas';
import Trash from './sheets/Trash';
import Report from './sheets/Report';
import { fmtLong, today } from './lib/date';
import { syncPush } from './lib/push';
import { DEMO, DemoBar } from '@demo';

function Splash({ children }: { children?: React.ReactNode }) {
  return (
    <div className="center-screen">
      <div className="col" style={{ alignItems: 'center', textAlign: 'center', maxWidth: 380 }}>
        <Blob size={96} closed />
        {children || <div className="fd" style={{ fontSize: 20 }}>Lagi siap-siap…</div>}
      </div>
    </div>
  );
}

function Setup() {
  return (
    <Splash>
      <div className="h1">Belum tersambung ke Supabase</div>
      <p className="muted2 b8">Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di Vercel (Settings → Environment Variables), lalu deploy ulang. Panduannya ada di README.</p>
    </Splash>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastUndo, setToastUndo] = useState<(() => unknown) | null>(null);
  const params = new URLSearchParams(location.search);
  const [tab, setTabState] = useState<Tab>((params.get('tab') as Tab) || 'home');
  const [sheet, setSheet] = useState<SheetState>(params.get('inbox') ? { kind: 'inbox' } : null);

  useEffect(() => {
    if (!configured) return;
    sb.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => { setToastMsg(null); setToastUndo(null); }, toastUndo ? 8000 : 2800);
    return () => clearTimeout(t);
  }, [toastMsg, toastUndo]);

  const store = useStore(session, (m) => setToastMsg('Oops: ' + m));
  const meId = store.me?.id;
  useEffect(() => { if (meId) syncPush(meId); }, [meId]);

  const setTab = (t: Tab) => {
    setTabState(t);
    setSheet(null);
    if (!DEMO) history.replaceState(null, '', location.pathname + (t === 'home' ? '' : '?tab=' + t));
    window.scrollTo({ top: 0 });
  };

  const ctx: AppCtx = useMemo(() => ({
    ...store, tab, setTab, sheet, open: setSheet, close: () => setSheet(null),
    toast: (m: string, undo?: () => unknown) => { setToastMsg(m); setToastUndo(() => undo || null); },
    isOwner: store.me?.role === 'owner'
  }), [store, tab, sheet]);

  if (!configured) return <Setup />;
  if (!authReady) return <Splash />;
  if (!session) return <Login />;
  if (!store.ready) return <Splash />;
  if (store.error) return (
    <Splash>
      <div className="h1">Gagal memuat data</div>
      <p className="muted2 b8">{store.error}</p>
      <button className="btn btn-lime" onClick={() => store.reload()}>Coba lagi</button>
    </Splash>
  );
  if (!store.me) return (
    <Splash>
      <div className="h1">Akun belum terdaftar</div>
      <p className="muted2 b8">Email <b>{session.user.email}</b> belum ada di tabel profiles. Jalankan <code>supabase/seed.sql</code> dengan email ini (lihat README).</p>
      <button className="btn btn-ghost" onClick={() => sb.auth.signOut()}>Keluar</button>
    </Splash>
  );

  const me = store.me;
  const unread = store.messages.filter((m) => m.to_id === me.id && !m.acked_at && new Date(m.send_at) <= new Date()).length;
  const navItem = (k: Tab, label: string, icon: string) => (
    <button className={'nav-item' + (tab === k ? ' on' : '')} onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined}>
      <Icon name={icon} size={22} />{label}
    </button>
  );

  return (
    <Ctx.Provider value={ctx}>
      <div className="main">
        {DEMO && <DemoBar />}
        <header className="header">
          <button className="link-btn none" onClick={() => setSheet({ kind: 'profile' })} aria-label="Profil & pengaturan" style={{ position: 'relative' }}>
            <Avatar who={me.avatar} size={48} />
            <span style={{ position: 'absolute', right: -3, bottom: -3, width: 20, height: 20, borderRadius: '50%', background: 'var(--ink)', border: '2px solid var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="gear" size={10} stroke={3} color="#C6ED58" />
            </span>
          </button>
          <div className="grow">
            <div className="fd" style={{ fontSize: 22, lineHeight: 1.1 }}>Hai, {me.name}!</div>
            <div className="small b8 muted">{fmtLong(today())} · {me.role === 'owner' ? 'Owner' : 'Talent & uploader'}</div>
          </div>
          <button className="icon-btn" onClick={() => setSheet({ kind: 'ai' })} aria-label="Suruh RUAGENTS (AI)" style={{ background: 'var(--lime)' }}>
            <Icon name="spark" size={20} stroke={2.2} />
          </button>
          <button className="icon-btn" onClick={() => setSheet({ kind: 'inbox' })} aria-label="Notifikasi">
            <Icon name="bell" />
            {unread > 0 && <span style={{ position: 'absolute', top: 6, right: 6, minWidth: 17, height: 17, padding: '0 4px', borderRadius: 9, background: 'var(--lime)', fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{unread}</span>}
          </button>
        </header>

        {tab === 'home' && <Home />}
        {tab === 'tasks' && <Tasks />}
        {tab === 'cal' && <Calendar />}
        {tab === 'stats' && <Stats />}
        {tab === 'money' && <Money />}
      </div>

      <nav className="nav" aria-label="Menu">
        <div className="nav-brand"><Blob size={30} />RUAGENTS</div>
        {navItem('home', 'Home', 'home')}
        {navItem('tasks', 'Tugas', 'tasks')}
        <button className="nav-fab" onClick={() => setSheet({ kind: 'remind' })} aria-label={'Kirim reminder ke ' + (store.other?.name || 'pasangan')}>
          <Icon name="send" size={22} stroke={2.4} /><span className="fab-label">Remind {store.other?.name}</span>
        </button>
        {navItem('cal', 'Kalender', 'cal')}
        {navItem('money', 'Duit', 'wallet')}
        <span className="desk-only">{navItem('stats', 'Statistik', 'stats')}</span>
      </nav>

      {sheet?.kind === 'detail' && <TaskDetail id={sheet.id} />}
      {sheet?.kind === 'new' && <TaskNew date={sheet.date} />}
      {sheet?.kind === 'remind' && <Remind taskId={sheet.taskId} />}
      {sheet?.kind === 'inbox' && <Inbox />}
      {sheet?.kind === 'brands' && <Brands />}
      {sheet?.kind === 'brandForm' && <BrandForm id={sheet.id} />}
      {sheet?.kind === 'profile' && <ProfileSheet />}
      {sheet?.kind === 'ai' && <Command initial={sheet.text} />}
      {sheet?.kind === 'ideas' && <Ideas />}
      {sheet?.kind === 'trash' && <Trash />}
      {sheet?.kind === 'report' && <Report brandId={sheet.brandId} month={sheet.month} />}
      {sheet?.kind === 'earn' && <EarnDetail id={sheet.id} />}
      {sheet?.kind === 'earnForm' && <EarnForm id={sheet.id} />}
      {sheet?.kind === 'income' && <IncomeSheet id={sheet.id} />}
      {sheet?.kind === 'rate' && <RateSheet />}

      {toastMsg && (
        <div className="toast row" role="status" style={{ gap: 12 }}>
          <span className="grow">{toastMsg}</span>
          {toastUndo && <button className="btn btn-lime btn-sm" onClick={() => { const u = toastUndo; setToastMsg(null); setToastUndo(null); u(); }}>Urungkan</button>}
        </div>
      )}
    </Ctx.Provider>
  );
}
