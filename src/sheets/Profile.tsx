import { useEffect, useState } from 'react';
import { useApp } from '../ctx';
import { Sheet, Switch } from '../components/ui';
import { Avatar, Icon } from '../components/Art';
import { sb } from '../lib/supabase';
import { disablePush, enablePush, isAndroid, isIOS, pushState, testLocalNotification, testServerPush, type PushState, type ServerTest } from '../lib/push';
import type { Profile, ReminderKey } from '../lib/types';

const REM: [ReminderKey, string, string][] = [
  ['brief', 'Daily briefing', 'Ringkasan tugas hari ini'],
  ['start', 'Mulai kerja', 'Tugas pertama yang perlu dikerjain'],
  ['check', 'Progress check', 'Udah berapa yang beres'],
  ['remain', 'Sisa tugas', 'Yang masih kebuka hari ini'],
  ['eod', 'Review malam', 'Yang belum beres jadi overdue besok']
];

export default function ProfileSheet() {
  const { me, isOwner, close, open, updateProfile, toast, v2, trash } = useApp();
  const [ps, setPs] = useState<PushState | 'loading'>('loading');
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState<ServerTest | 'loading' | null>(null);
  useEffect(() => { pushState().then(setPs).catch(() => setPs('unsupported')); }, []);

  const rt = me!.reminder_times;
  const setRt = (k: ReminderKey, patch: Partial<Profile['reminder_times'][ReminderKey]>) =>
    updateProfile({ reminder_times: { ...rt, [k]: { ...rt[k], ...patch } } });

  const togglePush = async () => {
    // enablePush harus dipanggil sebelum await apa pun (syarat iPhone)
    const p = ps === 'on' ? disablePush() : enablePush(me!.id);
    setBusy(true);
    try {
      const next = await p;
      setPs(next);
      if (next === 'on') { toast('Push notifikasi nyala!'); testLocalNotification().catch(() => {}); }
      if (next === 'denied') toast('Izin notifikasi ditolak — aktifkan dari pengaturan HP');
    } catch (e: any) { toast('Gagal: ' + (e?.message || e)); }
    setBusy(false);
  };

  const pushInfo: Record<string, string> = {
    loading: 'Ngecek…',
    on: 'Nyala di perangkat ini.',
    off: 'Belum nyala di perangkat ini.',
    denied: 'Izin notifikasi diblokir. Buka pengaturan browser/HP → izinkan notifikasi untuk RUAGENTS.',
    unsupported: 'Browser ini belum mendukung push. Pakai Chrome (Android) atau Safari dari Home Screen (iPhone).',
    'no-key': 'VAPID key belum diisi di Vercel (VITE_VAPID_PUBLIC_KEY). Lihat README.',
    'needs-install': 'Di iPhone, push cuma jalan kalau RUAGENTS dibuka dari Home Screen: tap Share → “Add to Home Screen”, lalu buka dari ikonnya.'
  };

  return (
    <Sheet onClose={close}>
      <div className="row" style={{ gap: 12 }}>
        <Avatar who={me!.avatar} size={60} />
        <div className="grow">
          <div className="fd" style={{ fontSize: 22 }}>{me!.name}</div>
          <div className="small b8 muted">{isOwner ? 'Owner · akses semua brand, tugas & statistik' : 'Member · tugas sendiri + reminder talent'}</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 14, borderRadius: 20 }}>
        <div className="row">
          <div className="grow"><div className="b8">Push notifikasi</div><div className="small b8 muted">{pushInfo[ps]}</div></div>
          {(ps === 'on' || ps === 'off') && <Switch on={ps === 'on'} onClick={() => !busy && togglePush()} label="Push notifikasi" />}
        </div>
        {ps === 'on' && (
          <div className="row wrap" style={{ marginTop: 10, gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => testLocalNotification()}>Tes di HP ini</button>
            <button className="btn btn-lime btn-sm" disabled={test === 'loading'} onClick={async () => { setTest('loading'); setTest(await testServerPush()); }}>{test === 'loading' ? 'Ngirim…' : 'Tes dari server'}</button>
          </div>
        )}
        {test && test !== 'loading' && (
          <div className="tile small b8" style={{ marginTop: 10, background: test.ok ? 'var(--lime-soft)' : '#FFF0F0', color: test.ok ? 'var(--ink)' : '#7A1D22' }}>
            {test.error ? test.error : test.devices === 0 ? 'Server nggak nemu perangkat terdaftar buat akun ini. Matikan lalu nyalakan lagi push di atas.' : (
              <>
                {test.ok ? 'Server berhasil ngirim! Notifikasi harusnya muncul beberapa detik lagi.' : 'Server gagal ngirim:'}
                {(test.results || []).map((r, i) => <div key={i} style={{ marginTop: 4 }}>{r.ok ? '✓' : '✕'} {r.device}{r.status ? ' (' + r.status + ')' : ''}{r.error ? ' — ' + r.error : ''}</div>)}
              </>
            )}
          </div>
        )}
        {ps === 'needs-install' && <div className="tile small b8" style={{ marginTop: 10, background: 'var(--lime-soft)' }}>Safari → <b>Share</b> (kotak panah atas) → <b>Add to Home Screen</b> → buka RUAGENTS dari ikon baru → balik ke sini & nyalain push.</div>}
        {ps === 'off' && isAndroid() && <div className="tiny b8 muted" style={{ marginTop: 8 }}>Tips: di Chrome tap ⋮ → “Add to Home screen / Install app” biar RUAGENTS jadi aplikasi.</div>}
      </div>

      <span className="label" style={{ marginTop: 16 }}>JADWAL NOTIFIKASI HARIAN</span>
      <div className="card" style={{ borderRadius: 20, padding: '4px 14px' }}>
        {REM.map(([k, l, s]) => (
          <div key={k} className="row" style={{ padding: '10px 0', borderBottom: '1px solid #F3EFF7' }}>
            <div className="grow"><div className="b8">{l}</div><div className="small b8 muted">{s}</div></div>
            <input className="input" type="time" aria-label={l} style={{ width: 104, height: 40, fontSize: 14 }} value={rt[k]?.time || '08:00'} onChange={(e) => setRt(k, { time: e.target.value })} />
            <Switch on={!!rt[k]?.on} onClick={() => setRt(k, { on: !rt[k]?.on })} label={l} />
          </div>
        ))}
      </div>

      <div className="cols2" style={{ marginTop: 12 }}>
        <label className="label" style={{ margin: 0 }}>Warm-up sebelum shooting
          <select className="input" style={{ marginTop: 6 }} value={me!.warmup_minutes} onChange={(e) => updateProfile({ warmup_minutes: Number(e.target.value) })}>
            {[10, 15, 20, 30, 45, 60].map((n) => <option key={n} value={n}>{n} menit</option>)}
          </select>
        </label>
        <label className="label" style={{ margin: 0 }}>HP utama
          <select className="input" style={{ marginTop: 6 }} value={me!.device || (isIOS() ? 'ios' : isAndroid() ? 'android' : 'desktop')} onChange={(e) => updateProfile({ device: e.target.value as any })}>
            <option value="ios">iPhone</option><option value="android">Android</option><option value="desktop">Laptop</option>
          </select>
        </label>
      </div>
      {v2 && (
        <div className="cols2" style={{ marginTop: 10 }}>
          <label className="label" style={{ margin: 0 }}>Draft sebelum shooting
            <select className="input" style={{ marginTop: 6 }} value={me!.draft_minutes ?? 120} onChange={(e) => updateProfile({ draft_minutes: Number(e.target.value) })}>
              {[30, 60, 90, 120, 180, 240].map((n) => <option key={n} value={n}>{n >= 60 ? n / 60 + ' jam' : n + ' menit'}</option>)}
            </select>
          </label>
          <label className="label" style={{ margin: 0 }}>Edit setelah shooting
            <select className="input" style={{ marginTop: 6 }} value={me!.edit_minutes ?? 60} onChange={(e) => updateProfile({ edit_minutes: Number(e.target.value) })}>
              {[15, 30, 60, 90, 120, 180].map((n) => <option key={n} value={n}>{n >= 60 ? n / 60 + ' jam' : n + ' menit'}</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="tiny b8 muted" style={{ marginTop: 6 }}>Timeline (Draft → Warm-up → Shooting → Edit → Upload) berlaku untuk jadwal shooting yang baru dibuat/diubah.</div>

      <div className="list" style={{ marginTop: 16 }}>
        <button className="btn btn-ghost btn-block" onClick={() => open({ kind: 'brands' })}><Icon name="tag" size={16} />{isOwner ? 'Kelola brand' : 'Lihat brand'}</button>
        {v2 && <button className="btn btn-ghost btn-block" onClick={() => open({ kind: 'trash' })}><Icon name="trash" size={16} />Tempat sampah{trash.length ? ' (' + trash.length + ')' : ''}</button>}
        <button className="btn btn-soft btn-block" onClick={() => sb.auth.signOut()}><Icon name="out" size={16} />Keluar</button>
      </div>
    </Sheet>
  );
}
