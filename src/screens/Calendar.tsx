import { useRef, useState } from 'react';
import { useApp } from '../ctx';
import { Icon } from '../components/Art';
import { HARI_PENDEK, addDays, fmtLong, fmtShort, hm, monthName, monthStart, tsDate, tsHM, weekStart } from '../lib/date';
import { KIND_LABEL, KIND_ROLE, brandLook, effStatus, involves, STATUS_LABEL, weekQuota, whoLabel, roleLabel } from '../lib/derive';
import type { Task } from '../lib/types';

type View = 'day' | 'week' | 'month';

export default function Calendar() {
  const { tasks, brands, reminders, profiles, me, isOwner, day, open, updateTask, toast } = useApp();
  const [view, setView] = useState<View>('month');
  const [sel, setSel] = useState(day);
  const [overDay, setOverDay] = useState<string | null>(null);
  const drag = useRef<string | null>(null);

  const scope = isOwner ? tasks : tasks.filter((t) => involves(t, me!.id));
  const on = (d: string) => scope.filter((t) => t.date === d).sort((a, b) => a.due_time.localeCompare(b.due_time));

  const shift = (n: number) => {
    if (view === 'month') { const ms = monthStart(sel); const d = new Date(Date.UTC(+ms.slice(0, 4), +ms.slice(5, 7) - 1 + n, 1)); setSel(d.toISOString().slice(0, 10)); }
    else setSel(addDays(sel, view === 'week' ? 7 * n : n));
  };
  const drop = async (d: string) => {
    const id = drag.current; drag.current = null; setOverDay(null);
    if (!id) return;
    const t = tasks.find((x) => x.id === id);
    if (!t || t.date === d) return;
    if (await updateTask(id, { date: d, ...(t.due_date < d ? { due_date: d } : {}) })) toast(`${t.title} dipindah ke ${fmtShort(d)}`);
  };

  const label = view === 'month' ? monthName(sel) : view === 'week' ? `${fmtShort(weekStart(sel))} – ${fmtShort(addDays(weekStart(sel), 6))}` : fmtLong(sel);

  const chip = (t: Task, small = false) => {
    const b = brandLook(brands, t.brand_id);
    const done = t.status === 'done';
    return (
      <button key={t.id} className="wchip" draggable onDragStart={() => { drag.current = t.id; }} onClick={() => open({ kind: 'detail', id: t.id })}
        style={{ background: effStatus(t, day) === 'overdue' ? '#FFE0E0' : b.bg, fontSize: small ? 11 : 12 }}>
        <span className="row" style={{ gap: 5 }}><span className="dot" style={{ background: b.ink, width: 7, height: 7 }} /><span className="ell" style={{ textDecoration: done ? 'line-through' : 'none' }}>{t.title}</span></span>
        {!small && <span className="muted2" style={{ display: 'block', fontSize: 11, marginTop: 2 }}>{hm(t.due_time)} · {STATUS_LABEL[effStatus(t, day)]}</span>}
      </button>
    );
  };

  // agenda (tugas + reminder talent) untuk hari terpilih
  const agenda = [
    ...on(sel).map((t) => {
      const b = brandLook(brands, t.brand_id);
      return { key: t.id, time: hm(t.due_time), title: t.title, sub: STATUS_LABEL[effStatus(t, day)] + ' · ' + (isOwner ? whoLabel(t, profiles) : roleLabel(t, me!.id)), bg: b.bg, id: t.id };
    }),
    ...reminders.filter((r) => tsDate(r.remind_at) === sel && (isOwner || r.person_id === me!.id)).map((r) => {
      const t = tasks.find((x) => x.id === r.task_id);
      const who = profiles.find((p) => p.id === r.person_id)?.name;
      return { key: r.id, time: tsHM(r.remind_at), title: KIND_LABEL[r.kind] + (isOwner && who ? ' · ' + who : ''), sub: KIND_ROLE[r.kind] + ' · ' + (t?.title || ''), bg: 'var(--soft)', id: r.task_id };
    })
  ].sort((a, b) => a.time.localeCompare(b.time));

  const ms = monthStart(sel);
  const gridStart = weekStart(ms);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const ws = weekStart(sel);

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 className="h1">Kalender</h1>
        <button className="btn btn-ghost btn-sm" onClick={() => setSel(day)}>Hari ini</button>
      </div>
      <div className="seg">
        {([['day', 'Hari'], ['week', 'Minggu'], ['month', 'Bulan']] as [View, string][]).map(([k, l]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{l}</button>)}
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="Sebelumnya"><Icon name="left" /></button>
        <div className="b8" style={{ fontSize: 16 }}>{label}</div>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="Berikutnya"><Icon name="right" /></button>
      </div>

      {view === 'month' && (
        <div className="card" style={{ padding: '12px 8px' }}>
          <div className="cal-grid tiny b8 muted" style={{ textAlign: 'center', paddingBottom: 4 }}>{HARI_PENDEK.map((h) => <div key={h}>{h}</div>)}</div>
          <div className="cal-grid" style={{ rowGap: 2 }}>
            {cells.map((d) => {
              const ts = on(d);
              const inM = d.slice(0, 7) === ms.slice(0, 7);
              const isSel = d === sel, isT = d === day;
              const dots = ts.slice(0, 3).map((t) => brandLook(brands, t.brand_id).ink);
              return (
                <button key={d} className="cal-day" aria-label={fmtLong(d)} onClick={() => setSel(d)}
                  onDragOver={(e) => { e.preventDefault(); setOverDay(d); }} onDragLeave={() => setOverDay(null)} onDrop={(e) => { e.preventDefault(); drop(d); }}>
                  <span className="cal-num" style={{ background: isSel ? 'var(--lime)' : isT ? 'var(--ink)' : overDay === d ? 'var(--soft)' : 'transparent', color: isSel ? 'var(--ink)' : isT ? 'var(--bg)' : inM ? 'var(--ink)' : '#B9B0C6' }}>{Number(d.slice(8))}</span>
                  <span className="row" style={{ gap: 2, height: 5 }}>{dots.map((c, i) => <span key={i} className="dot" style={{ width: 5, height: 5, background: c }} />)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="week-wrap">
          <div className="week">
            {Array.from({ length: 7 }, (_, i) => addDays(ws, i)).map((d, i) => (
              <div key={d} className={'week-col' + (d === day ? ' today' : '') + (overDay === d ? ' over' : '')}
                onDragOver={(e) => { e.preventDefault(); setOverDay(d); }} onDragLeave={() => setOverDay(null)} onDrop={(e) => { e.preventDefault(); drop(d); }}>
                <button className="link-btn row" style={{ gap: 6, padding: '2px 2px 6px' }} onClick={() => { setSel(d); setView('day'); }}>
                  <span className="small b8 muted">{HARI_PENDEK[i]}</span><span className="fd" style={{ fontSize: 18 }}>{Number(d.slice(8))}</span>
                </button>
                {on(d).map((t) => chip(t))}
                <button className="link-btn tiny b8 muted" style={{ marginTop: 'auto', paddingTop: 6 }} onClick={() => open({ kind: 'new', date: d })}>+ tugas</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {view !== 'week' && (
        <section>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <h2 className="h2">{sel === day ? 'Hari ini · ' + fmtShort(sel) : fmtLong(sel)}</h2>
            <button className="btn btn-ghost btn-sm" style={{ borderRadius: 999 }} onClick={() => open({ kind: 'new', date: sel })}><Icon name="plus" size={13} stroke={2.6} />Tugas</button>
          </div>
          <div className="list">
            {agenda.map((a) => (
              <button key={a.key} className="row link-btn" style={{ padding: '11px 12px', borderRadius: 20, background: a.bg, gap: 12, width: '100%' }} onClick={() => open({ kind: 'detail', id: a.id })}>
                <span className="fd" style={{ width: 46, fontSize: 15 }}>{a.time}</span>
                <span className="grow"><span className="b8 ell" style={{ display: 'block' }}>{a.title}</span><span className="small b8 muted2">{a.sub}</span></span>
              </button>
            ))}
            {agenda.length === 0 && <div className="small b8 muted">{sel > day ? 'Tugas harian dibuat otomatis jam 00:00 di hari itu.' : 'Nggak ada jadwal.'}</div>}
          </div>
        </section>
      )}
      {view === 'week' && <div className="small b8 muted">Geser (drag) tugas ke hari lain buat jadwal ulang. Di HP: buka tugas → “Pindah ke…”.</div>}

      <div className="card" style={{ padding: '8px 14px' }}>
        <div className="small b8" style={{ padding: '6px 0' }}>Kuota minggu ini</div>
        {brands.filter((b) => b.status === 'active' && (isOwner || scope.some((t) => t.brand_id === b.id))).map((b) => {
          const q = weekQuota(b, tasks, day);
          return (
            <div key={b.id} className="row" style={{ padding: '8px 0', borderTop: '1px solid #F3EFF7' }}>
              <span className="dot" style={{ width: 10, height: 10, background: b.ink }} />
              <span className="grow b8">{b.name}</span>
              <span className="b8" style={{ fontSize: 13 }}>{q.done}/{q.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
