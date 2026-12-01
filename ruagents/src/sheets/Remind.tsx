import { useMemo, useState } from 'react';
import { useApp } from '../ctx';
import { Sheet, Switch } from '../components/ui';
import { Avatar, HeartBuddy, Icon } from '../components/Art';
import { brandLook, involves, sortTasks } from '../lib/derive';
import { clock, fromWib, hm, minutes, relDay, wibHM } from '../lib/date';
import type { Message } from '../lib/types';

type When = 'now' | '15' | '60' | 'dl';

export default function Remind({ taskId }: { taskId?: string }) {
  const { tasks, brands, me, other, day, close, sendMessage, toast } = useApp();
  const target = other;
  const cand = useMemo(() => {
    if (!target) return [];
    const list = tasks.filter((t) => t.status !== 'done' && t.due_date >= day && t.date <= day && involves(t, target.id)).sort(sortTasks);
    const pinned = taskId ? tasks.find((t) => t.id === taskId) : undefined;
    return pinned ? [pinned, ...list.filter((t) => t.id !== pinned.id)].slice(0, 5) : list.slice(0, 5);
  }, [tasks, target, day, taskId]);
  const [tid, setTid] = useState<string | null>(taskId || cand[0]?.id || null);
  const toTalent = target && tasks.find((t) => t.id === tid)?.talent_id === target.id;
  const types = target?.role === 'owner' ? ['Editing', 'Script', 'Upload', 'Custom'] : ['Warm-up', 'Shooting', 'Upload', 'Custom'];
  const [type, setType] = useState(target?.role === 'owner' ? 'Editing' : toTalent ? 'Shooting' : 'Upload');
  const [when, setWhen] = useState<When>('now');
  const [msg, setMsg] = useState<string | null>(null);
  const [repeat, setRepeat] = useState(true);
  const [sent, setSent] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);

  if (!target) return <Sheet onClose={close}><div className="b8">Belum ada akun pasangan. Tambahkan lewat seed.sql (lihat README).</div></Sheet>;

  const t = tasks.find((x) => x.id === tid) || null;
  const tt = t ? t.title : 'tugas ini';
  const dl = t ? hm(t.due_time) : '';
  const auto: Record<string, string> = {
    'Warm-up': `Warm-up dulu ya buat ${tt}, abis itu langsung take!`,
    Shooting: `Siap-siap shooting ${tt} ya, aku tunggu!`,
    Upload: `Jangan lupa upload ${tt}${dl ? ' sebelum ' + dl : ''} ya!`,
    Editing: `Edit ${tt} udah aman? Aku perlu buat upload${dl ? ' jam ' + dl : ''}.`,
    Script: `Script ${tt} boleh dikirim ke aku ya.`,
    Custom: `Cek ${tt} ya!`
  };
  const body = msg ?? auto[type];
  const nowM = minutes(wibHM());
  const sendAt = (): Date => {
    if (when === 'now') return new Date();
    if (when === 'dl' && t) return new Date(Math.max(Date.now(), fromWib(t.due_date, dl).getTime() - 30 * 60000));
    return new Date(Date.now() + Number(when) * 60000);
  };
  const whenOpts: [When, string][] = [['now', 'Sekarang'], ['15', '+15 mnt (' + clock(nowM + 15) + ')'], ['60', '+1 jam (' + clock(nowM + 60) + ')'], ...(t ? [['dl', '30 mnt sblm deadline'] as [When, string]] : [])];
  const device = target.device === 'ios' ? 'iPhone ' + target.name : target.device === 'android' ? 'HP Android ' + target.name : 'HP ' + target.name;

  const send = async () => {
    if (!body.trim()) return;
    setBusy(true);
    const at = sendAt();
    const m = await sendMessage({ to_id: target.id, task_id: tid, kind: type, body: body.trim(), send_at: at.toISOString(), repeat_minutes: repeat ? 15 : null });
    setBusy(false);
    if (m) setSent(m);
  };

  if (sent) {
    const at = new Date(sent.send_at);
    const later = at.getTime() - Date.now() > 60000;
    return (
      <Sheet onClose={close}>
        <div className="col" style={{ alignItems: 'center', textAlign: 'center', gap: 6 }}>
          <HeartBuddy />
          <div className="fd" style={{ fontSize: 24 }}>{later ? 'Terjadwal!' : `Terkirim ke ${target.name}!`}</div>
          <div className="small b8 muted">{later ? 'Dikirim jam ' + wibHM(at) : 'Notifikasi dikirim sekarang'}{sent.repeat_minutes ? ' · diulang tiap 15 menit sampai dia tap “Siap!”' : ''}</div>
        </div>
        <div style={{ marginTop: 14, background: 'var(--ink)', borderRadius: 24, padding: 14 }}>
          <div className="tiny b8" style={{ color: 'var(--lime)', marginBottom: 8 }}>KIRA-KIRA BEGINI DI {device.toUpperCase()}</div>
          {target.device === 'ios' ? (
            <div className="row" style={{ background: '#F4F1F7', borderRadius: 22, padding: 12, alignItems: 'flex-start' }}>
              <span className="fd none" style={{ width: 36, height: 36, borderRadius: 9, background: 'var(--ink)', color: 'var(--lime)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>R</span>
              <div className="grow"><div className="row b8" style={{ justifyContent: 'space-between', fontSize: 13 }}><span>Reminder dari {me!.name}</span><span className="tiny muted" style={{ fontWeight: 600 }}>now</span></div><div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{sent.body}</div></div>
            </div>
          ) : (
            <div style={{ background: '#fff', borderRadius: 20, padding: '12px 14px' }}>
              <div className="row tiny b8 muted2" style={{ gap: 6 }}><span style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--ink)', color: 'var(--lime)', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>R</span>RUAGENTS · sekarang</div>
              <div className="b8" style={{ marginTop: 6 }}>Reminder dari {me!.name}</div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{sent.body}</div>
            </div>
          )}
        </div>
        <div className="small b8 muted" style={{ marginTop: 10 }}>Juga langsung muncul di Home {target.name} kalau aplikasinya lagi dibuka.</div>
        <button className="btn btn-lime btn-block" style={{ marginTop: 12 }} onClick={close}>Selesai</button>
      </Sheet>
    );
  }

  return (
    <Sheet onClose={close}>
      <div className="row" style={{ gap: 12 }}>
        <Avatar who={target.avatar} size={54} />
        <div className="grow">
          <div className="fd" style={{ fontSize: 21, lineHeight: 1.15 }}>Kirim reminder ke {target.name}</div>
          <div className="small b8 muted">Muncul sebagai notifikasi di {device}</div>
        </div>
      </div>

      <span className="label">Untuk tugas</span>
      <div className="list" style={{ gap: 6 }}>
        {cand.map((x) => {
          const b = brandLook(brands, x.brand_id);
          const on = x.id === tid;
          return (
            <button key={x.id} className="row link-btn" onClick={() => { setTid(x.id); setMsg(null); }}
              style={{ padding: '10px 12px', borderRadius: 16, width: '100%', background: on ? b.bg : '#fff', border: on ? '2px solid var(--ink)' : '1.5px solid var(--line)' }}>
              <span className="dot" style={{ width: 9, height: 9, background: b.ink }} />
              <span className="grow b8 ell">{x.title}</span>
              <span className="small b8 muted2">{relDay(x.due_date)} {hm(x.due_time)}</span>
            </button>
          );
        })}
        <button className="row link-btn" onClick={() => { setTid(null); setMsg(null); setType('Custom'); }}
          style={{ padding: '10px 12px', borderRadius: 16, width: '100%', background: tid === null ? 'var(--soft2)' : '#fff', border: tid === null ? '2px solid var(--ink)' : '1.5px solid var(--line)' }}>
          <span className="grow b8">Tanpa tugas (pesan bebas)</span>
        </button>
      </div>

      <span className="label">Jenis reminder</span>
      <div className="row wrap" style={{ gap: 6 }}>
        {types.map((x) => <button key={x} className={'chip' + (type === x ? ' on' : '')} onClick={() => { setType(x); setMsg(null); }}>{x}</button>)}
      </div>

      <span className="label">Kirim kapan</span>
      <div className="row wrap" style={{ gap: 6 }}>
        {whenOpts.map(([k, l]) => <button key={k} className={'chip' + (when === k ? ' on' : '')} onClick={() => setWhen(k)}>{l}</button>)}
      </div>

      <label className="label">Pesan
        <textarea className="input" rows={2} style={{ marginTop: 6 }} value={body} onChange={(e) => setMsg(e.target.value)} />
      </label>

      <div className="row" style={{ background: 'var(--soft2)', borderRadius: 16, padding: '10px 12px', marginTop: 10 }}>
        <span className="grow b8" style={{ fontSize: 13 }}>Ingatkan lagi tiap 15 menit sampai dia tap “Siap!”</span>
        <Switch on={repeat} onClick={() => setRepeat(!repeat)} label="Ulangi reminder" />
      </div>

      <button className="btn btn-lime btn-block" style={{ marginTop: 14, height: 54 }} disabled={busy || !body.trim()} onClick={send}>
        <Icon name="send" size={18} stroke={2.4} />{busy ? 'Mengirim…' : `Kirim ke ${target.name}`}
      </button>
    </Sheet>
  );
}
