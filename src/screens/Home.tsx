import { useMemo, useState } from 'react';
import { useApp } from '../ctx';
import { Avatar, Blob, CameraBuddy, Icon, Sparkles } from '../components/Art';
import { Check, Empty, Ring } from '../components/ui';
import TaskCard from '../components/TaskCard';
import PlanCard from '../components/PlanCard';
import { splitPlan } from '../lib/ai';
import { KIND_BG, KIND_LABEL, assigned, brandLook, initials, isOverdue, sortTasks, weekQuota } from '../lib/derive';
import { addDays, diffDays, fmtShort, hm, relDay, tsDate, tsHM } from '../lib/date';
import type { Task } from '../lib/types';

/** Tugas yang direncanakan hari ini */
export function todayList(tasks: Task[], day: string) {
  return tasks.filter((t) => t.date === day);
}
/** Kuota fleksibel/mingguan yang belum dikerjakan tapi deadline-nya masih jauh (bukan overdue) */
export function flexOpen(tasks: Task[], day: string) {
  return tasks.filter((t) => t.status !== 'done' && t.date < day && t.due_date >= day);
}

export default function Home() {
  const app = useApp();
  const { me, other, tasks, brands, reminders, messages, profiles, isOwner, day, open, toggleDone, toggleReminder, ackMessage, updateTask, deleteTasks, restoreTasks, toast, v2, ideas } = app;
  const now = new Date();
  const [sure, setSure] = useState(false);
  const [clearing, setClearing] = useState(false);

  const scope = useMemo(() => (isOwner ? tasks : tasks.filter((t) => assigned(t, me!.id))), [tasks, isOwner, me]);
  const today = todayList(scope, day).sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || hm(a.due_time).localeCompare(hm(b.due_time)));
  const done = today.filter((t) => t.status === 'done').length;
  const pct = today.length ? Math.round((done / today.length) * 100) : 0;
  const overdue = scope.filter((t) => isOverdue(t, day)).sort(sortTasks);
  const flex = flexOpen(scope, day).sort(sortTasks);

  const remToday = (pid: string) => reminders.filter((r) => r.person_id === pid && tsDate(r.remind_at) === day).sort((a, b) => a.remind_at.localeCompare(b.remind_at));
  const myRem = remToday(me!.id);
  const nextRem = (pid: string) => remToday(pid).find((r) => !r.done && new Date(r.remind_at).getTime() >= now.getTime() - 15 * 60000);
  const myNext = nextRem(me!.id);
  const shoots = (pid: string) => remToday(pid).filter((r) => r.kind === 'shooting').length;
  const taskOf = (id: string) => tasks.find((t) => t.id === id);

  const inbox = messages.filter((m) => m.to_id === me!.id && !m.acked_at && new Date(m.send_at) <= now).sort((a, b) => b.send_at.localeCompare(a.send_at));

  const partner = other ? (() => {
    const ts = todayList(tasks.filter((t) => assigned(t, other.id)), day);
    const d = ts.filter((t) => t.status === 'done').length;
    const nx = nextRem(other.id);
    return { ts, d, nx, shoots: shoots(other.id) };
  })() : null;

  const inboxCards = inbox.map((m) => {
    if (m.kind === 'plan') return <PlanCard key={m.id} m={m} />;
    const from = profiles.find((p) => p.id === m.from_id);
    return (
      <div key={m.id} className="row" style={{ alignItems: 'flex-start', padding: 12, borderRadius: 20, background: from?.avatar === 'kira' ? 'var(--soft)' : 'var(--lime-soft)' }}>
        <Avatar who={from?.avatar} size={36} />
        <div className="grow">
          <div className="small b8">Reminder dari {from?.name} · {tsHM(m.send_at)}</div>
          <div style={{ fontWeight: 600, marginTop: 2, whiteSpace: 'pre-wrap' }}>{splitPlan(m.body).text}</div>
        </div>
        <button className="btn btn-ink btn-sm" onClick={() => ackMessage(m.id)}>Siap!</button>
      </div>
    );
  });

  const nextBlock = myNext && (
    <div className="row" style={{ marginTop: 14, background: 'var(--bg)', borderRadius: 20, padding: 12 }}>
      <div className="grow">
        <span className="pill" style={{ background: 'var(--ink)', color: 'var(--lime)' }}>NEXT · {Math.max(0, Math.round((new Date(myNext.remind_at).getTime() - now.getTime()) / 60000))} MNT LAGI</span>
        <div className="fd" style={{ fontSize: 18, marginTop: 4 }}>{KIND_LABEL[myNext.kind]} · {tsHM(myNext.remind_at)}</div>
        <div className="small b8 muted ell">{taskOf(myNext.task_id)?.title}</div>
      </div>
      <button className="btn btn-ink" onClick={() => toggleReminder(myNext)}>Siap!</button>
    </div>
  );

  const hero = isOwner || !myRem.length ? (
    <div style={{ position: 'relative', background: isOwner ? 'var(--mauve)' : 'var(--lime)', borderRadius: 28, padding: 18, overflow: 'hidden' }}>
      <Blob size={70} style={{ position: 'absolute', left: -14, bottom: -22, opacity: 0.9 }} />
      <Sparkles style={{ position: 'absolute', top: 10, right: 10 }} color={isOwner ? '#FCFBFB' : '#3E2F59'} />
      <div className="row" style={{ position: 'relative' }}>
        <div className="grow" style={{ paddingBottom: 18 }}>
          <div className="fd" style={{ fontSize: 21, lineHeight: 1.15 }}>{today.length === 0 ? 'Hari ini kosong, santai dulu!' : pct >= 100 ? `Semua beres, ${me!.name}!` : pct >= 40 ? `Kamu lagi on fire, ${me!.name}!` : `Yuk mulai, ${me!.name}!`}</div>
          <div className="b8" style={{ marginTop: 6 }}>{done} dari {today.length} {isOwner ? 'konten' : 'tugas'} beres hari ini</div>
        </div>
        <Ring pct={pct} size={92} stroke={11} color="#3E2F59" track={isOwner ? '#F3E4EE' : '#EEF9CC'}>
          <span className="fd" style={{ fontSize: 22, fontWeight: 700 }}>{pct}%</span>
        </Ring>
      </div>
      {!isOwner && nextBlock}
    </div>
  ) : (
    <div style={{ position: 'relative', background: 'var(--lime)', borderRadius: 28, padding: 18, overflow: 'hidden' }}>
      <CameraBuddy style={{ position: 'absolute', right: 8, top: 10 }} />
      <div className="small b8" style={{ letterSpacing: '.04em' }}>ON CAMERA HARI INI</div>
      <div className="fd" style={{ fontSize: 24, lineHeight: 1.15, marginTop: 4, maxWidth: 210 }}>{shoots(me!.id)} sesi talent</div>
      <div className="b8 small" style={{ marginTop: 4 }}>{done}/{today.length} tugas kamu beres</div>
      {nextBlock}
    </div>
  );

  const mini = (
    <div className="cols3">
      {[
        { v: today.length, l: 'Hari ini', bg: '#EDE8F4', fg: 'var(--ink)' },
        { v: today.length - done, l: 'Sisa', bg: 'var(--lime-soft)', fg: 'var(--ink)' },
        { v: overdue.length, l: 'Overdue', bg: 'var(--red-soft)', fg: 'var(--red)' }
      ].map((m) => (
        <div key={m.l} className="tile" style={{ background: m.bg, color: m.fg }}>
          <div className="fd" style={{ fontSize: 26, lineHeight: 1 }}>{m.v}</div>
          <div className="small b8" style={{ marginTop: 6 }}>{m.l}</div>
        </div>
      ))}
    </div>
  );

  const partnerCard = isOwner && other && partner && (
    <div className="card row" style={{ gap: 12 }}>
      <Avatar who={other.avatar} size={52} />
      <div className="grow">
        <div className="b8">{other.name} hari ini</div>
        <div className="small b8 muted">{partner.d}/{partner.ts.length} beres · on camera {partner.shoots}x{partner.nx ? ' · next ' + KIND_LABEL[partner.nx.kind] + ' ' + tsHM(partner.nx.remind_at) : ''}</div>
        <div style={{ height: 6, borderRadius: 3, background: '#EDE8F4', marginTop: 6, overflow: 'hidden' }}>
          <div style={{ height: 6, borderRadius: 3, background: 'var(--lime)', width: (partner.ts.length ? Math.round((partner.d / partner.ts.length) * 100) : 0) + '%' }} />
        </div>
      </div>
      <button className="btn btn-lime" onClick={() => open({ kind: 'remind' })}><Icon name="send" size={15} stroke={2.4} />Remind</button>
    </div>
  );

  const timeline = myRem.length > 0 && (
    <section>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h2 className="h2">Timeline kamu</h2>
        <span className="small b8 muted">otomatis</span>
      </div>
      <div className="list">
        {myRem.map((r) => {
          const t = taskOf(r.task_id);
          return (
            <div key={r.id} className="row" style={{ padding: '10px 12px', borderRadius: 20, background: KIND_BG[r.kind], gap: 12 }}>
              <span className="fd" style={{ width: 46, fontSize: 15 }}>{tsHM(r.remind_at)}</span>
              <button className="link-btn grow" onClick={() => t && open({ kind: 'detail', id: t.id })}>
                <div className="b8" style={{ textDecoration: r.done ? 'line-through' : 'none' }}>{KIND_LABEL[r.kind]}</div>
                <div className="small b8 muted2 ell">{t?.title}</div>
              </button>
              <Check on={r.done} onClick={() => toggleReminder(r)} />
            </div>
          );
        })}
      </div>
    </section>
  );

  const quota = isOwner && (
    <section>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h2 className="h2">Kuota minggu ini</h2>
        <button className="btn btn-ghost btn-sm" style={{ borderRadius: 999 }} onClick={() => open({ kind: 'brands' })}><Icon name="plus" size={13} stroke={2.6} />Kelola brand</button>
      </div>
      <div className="cols2">
        {brands.filter((b) => b.status === 'active').map((b) => {
          const q = weekQuota(b, tasks, day);
          return (
            <div key={b.id} className="tile" style={{ background: b.bg }}>
              <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}><span className="b8 ell" style={{ fontSize: 13 }}>{b.name}</span><span className="dot" style={{ background: b.ink, width: 9, height: 9 }} /></div>
              <div className="fd" style={{ fontSize: 24, marginTop: 2 }}>{q.done}<span className="muted2" style={{ fontSize: 13 }}> / {q.label}</span></div>
              <div style={{ height: 6, borderRadius: 3, background: 'var(--bg)', marginTop: 4, overflow: 'hidden' }}><div style={{ height: 6, borderRadius: 3, background: b.ink, width: q.pct + '%' }} /></div>
            </div>
          );
        })}
      </div>
      {brands.filter((b) => b.status === 'active').length === 0 && <Empty>Belum ada brand aktif. Tambah dari “Kelola brand”.</Empty>}
    </section>
  );

  const overdueSec = (
    <section>
      <div className="row" style={{ marginBottom: 8, gap: 8 }}>
        <h2 className="h2">Overdue</h2>
        <span className="pill" style={{ background: 'var(--red-soft)', color: 'var(--red)', fontSize: 12 }}>{overdue.length}</span>
        {isOwner && overdue.length > 0 ? (
          <div className="row" style={{ marginLeft: 'auto', gap: 6 }}>
            {sure && <button className="btn btn-ghost btn-sm" onClick={() => setSure(false)}>Batal</button>}
            <button className="btn btn-sm" disabled={clearing}
              style={{ background: sure ? 'var(--red)' : 'var(--red-soft)', color: sure ? '#fff' : 'var(--red)' }}
              onClick={async () => {
                if (!sure) { setSure(true); return; }
                setClearing(true);
                const n = overdue.length;
                const ids = overdue.map((t) => t.id);
                const ok = await deleteTasks(ids);
                setClearing(false); setSure(false);
                if (ok) toast(n + ' tugas overdue dihapus', v2 ? () => restoreTasks(ids) : undefined);
              }}>
              {clearing ? 'Ngehapus…' : sure ? `Yakin, hapus ${overdue.length}` : 'Hapus semua'}
            </button>
          </div>
        ) : (
          <span className="tiny b8 muted" style={{ marginLeft: 'auto' }}>{isOwner ? '' : 'Kira yang bisa hapus'}</span>
        )}
      </div>
      {sure && <div className="small b8" style={{ color: 'var(--red)', marginBottom: 8 }}>{v2 ? 'Tugas telat yang belum beres masuk tempat sampah 7 hari (bisa dibalikin) dan nggak dibuat ulang.' : 'Tugas telat yang belum beres bakal dihapus permanen dan nggak dibuat ulang.'} Riwayat yang udah beres tetap aman.</div>}
      <div className="list">
        {overdue.map((t) => {
          const b = brandLook(brands, t.brand_id);
          return (
            <div key={t.id} className="row" style={{ padding: 12, borderRadius: 20, background: '#FFF0F0', border: '1.5px dashed #F5B5B8' }}>
              <span className="badge-init" style={{ width: 36, height: 36, borderRadius: 12, color: b.ink }}>{initials(b.name)}</span>
              <button className="link-btn grow" onClick={() => open({ kind: 'detail', id: t.id })}>
                <span className="b8" style={{ display: 'block' }}>{t.title}</span>
                <span className="small b8" style={{ color: 'var(--red)' }}>Telat dari {relDay(t.due_date).toLowerCase()} {hm(t.due_time)}</span>
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => updateTask(t.id, { date: day, due_date: day })}>Ke hari ini</button>
              <button className="btn btn-ink btn-sm" onClick={() => toggleDone(t)}>Done</button>
            </div>
          );
        })}
        {overdue.length === 0 && <Empty>Semua beres, nggak ada yang telat!</Empty>}
      </div>
    </section>
  );

  const todaySec = (
    <section>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h2 className="h2">{isOwner ? 'Semua tugas hari ini' : 'Tugas kamu hari ini'}</h2>
        <button className="btn btn-ghost btn-sm" style={{ borderRadius: 999 }} onClick={() => open({ kind: 'new', date: day })}><Icon name="plus" size={13} stroke={2.6} />Tugas</button>
      </div>
      <div className="list">
        {today.slice(0, isOwner ? 8 : 12).map((t) => <TaskCard key={t.id} t={t} />)}
        {today.length > (isOwner ? 8 : 12) && <button className="btn btn-ghost" onClick={() => app.setTab('tasks')}>Lihat semua ({today.length})</button>}
        {today.length === 0 && <Empty>Belum ada tugas hari ini.</Empty>}
      </div>
    </section>
  );

  const promptBar = (
    <button className="row link-btn" onClick={() => open({ kind: 'ai' })}
      style={{ width: '100%', padding: '12px 14px', borderRadius: 20, background: '#fff', border: '2px solid var(--ink)', gap: 10, boxShadow: '0 4px 0 var(--ink)' }}>
      <span style={{ width: 34, height: 34, borderRadius: 12, background: 'var(--lime)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icon name="spark" size={18} stroke={2.2} /></span>
      <span className="grow">
        <span className="b8" style={{ display: 'block' }}>Suruh RUAGENTS…</span>
        <span className="small muted ell" style={{ display: 'block', fontWeight: 600 }}>“ada deal baru sama brand X, 2 post per hari”</span>
      </span>
    </button>
  );

  // deal mau habis (≤ 7 hari)
  const ending = isOwner ? brands.filter((b) => b.status === 'active' && b.deal_until && b.deal_until >= day && b.deal_until <= addDays(day, 7)) : [];
  const endingSec = ending.length > 0 && (
    <div className="tile" style={{ background: 'var(--yellow, #FBEFB8)' }}>
      <div className="b8">Deal mau habis</div>
      {ending.map((b) => <div key={b.id} className="small b8 muted2" style={{ marginTop: 2 }}>{b.name} · sampai {fmtShort(b.deal_until!)} ({diffDays(b.deal_until!, day) === 0 ? 'hari ini' : diffDays(b.deal_until!, day) + ' hari lagi'}). Saatnya follow up perpanjangan.</div>)}
    </div>
  );

  // nunggu approval brand
  const waiting = scope.filter((t) => t.stage === 'brand_review' && t.status !== 'done' && t.status !== 'skipped');
  const waitingSec = waiting.length > 0 && (
    <section>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h2 className="h2">Nunggu approval brand</h2>
        <span className="pill" style={{ background: '#FBEFB8', color: '#7A5A00' }}>{waiting.length}</span>
      </div>
      <div className="list">{waiting.slice(0, 6).map((t) => <TaskCard key={t.id} t={t} />)}</div>
    </section>
  );

  // gabung shooting: talent punya ≥2 sesi shooting hari ini di jam beda
  const myShoots = myRem.filter((r) => r.kind === 'shooting' && !r.done && new Date(r.remind_at).getTime() > now.getTime());
  const shootTimes = Array.from(new Set(myShoots.map((r) => tsHM(r.remind_at))));
  const batchSec = myShoots.length >= 2 && shootTimes.length >= 2 && (
    <div className="tile row" style={{ background: 'var(--soft)', gap: 10 }}>
      <CameraBuddy style={{ width: 44, height: 44, flex: 'none' }} />
      <div className="grow">
        <div className="b8">Gabung {myShoots.length} shooting jadi satu sesi?</div>
        <div className="small b8 muted2">{shootTimes.join(', ')} → semua jam {shootTimes.sort()[0]}. Cukup warm-up sekali.</div>
      </div>
      <button className="btn btn-ink btn-sm" onClick={async () => {
        const at = shootTimes.sort()[0];
        const before = myShoots.map((r) => ({ id: r.task_id, t: taskOf(r.task_id)?.shoot_time || null }));
        for (const r of myShoots) await updateTask(r.task_id, { shoot_time: at });
        toast('Shooting digabung jam ' + at, async () => { for (const b of before) await updateTask(b.id, { shoot_time: b.t }); });
      }}>Gabung</button>
    </div>
  );

  const quick = (
    <div className="row" style={{ gap: 8 }}>
      {v2 && <button className="btn btn-ghost grow" onClick={() => open({ kind: 'ideas' })}><Icon name="bulb" size={16} />Ide{ideas.filter((i) => !i.used_task_id).length ? ' (' + ideas.filter((i) => !i.used_task_id).length + ')' : ''}</button>}
      <button className="btn btn-ghost grow" onClick={() => app.setTab('stats')}><Icon name="stats" size={16} />Statistik</button>
      {isOwner && <button className="btn btn-ghost grow" onClick={() => open({ kind: 'report' })}><Icon name="doc" size={16} />Laporan</button>}
    </div>
  );

  const flexSec = flex.length > 0 && (
    <section>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <h2 className="h2">Kuota fleksibel</h2>
        <span className="small b8 muted">bebas hari, deadline Minggu</span>
      </div>
      <div className="list">{flex.slice(0, 6).map((t) => <TaskCard key={t.id} t={t} />)}</div>
      {flex.length > 6 && <button className="btn btn-ghost" style={{ marginTop: 8, width: '100%' }} onClick={() => app.setTab('tasks')}>+{flex.length - 6} lagi</button>}
    </section>
  );

  return (
    <div className="home">
      <div>
        {promptBar}
        {inboxCards}
        {endingSec}
        {hero}
        {mini}
        {quick}
        {batchSec}
        {partnerCard}
        {!isOwner && timeline}
        {waitingSec}
        {overdueSec}
      </div>
      <div>
        {isOwner && timeline}
        {quota}
        {todaySec}
        {flexSec}
      </div>
    </div>
  );
}
