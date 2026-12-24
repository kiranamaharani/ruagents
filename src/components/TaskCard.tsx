import { useApp } from '../ctx';
import { STATUS_LABEL, STATUS_STYLE, brandLook, effStatus, initials, roleLabel, whoLabel } from '../lib/derive';
import { hm, relDay } from '../lib/date';
import type { Status, Task } from '../lib/types';
import { Check } from './ui';

const NEXT: Record<Status, Status> = { todo: 'in_progress', in_progress: 'ready', ready: 'todo', done: 'done' };

export default function TaskCard({ t }: { t: Task }) {
  const { brands, profiles, me, isOwner, toggleDone, updateTask, open, day } = useApp();
  const b = brandLook(brands, t.brand_id);
  const st = effStatus(t, day);
  const done = st === 'done';
  const talent = profiles.find((p) => p.id === t.talent_id);
  const role = isOwner ? whoLabel(t, profiles) : roleLabel(t, me!.id);
  const [bg, fg] = STATUS_STYLE[st];
  const openIt = () => open({ kind: 'detail', id: t.id });
  return (
    <div className="row" style={{ padding: 12, borderRadius: 22, background: st === 'overdue' ? '#FFF0F0' : b.bg, border: st === 'overdue' ? '1.5px dashed #F5B5B8' : '1.5px solid transparent', gap: 12 }}>
      <button className="badge-init link-btn" style={{ color: b.ink, textAlign: 'center' }} onClick={openIt} aria-label={'Buka ' + t.title}>{initials(b.name)}</button>
      <div className="grow">
        <button className="link-btn b8" style={{ display: 'block', width: '100%', textDecoration: done ? 'line-through' : 'none' }} onClick={openIt}>{t.title}</button>
        <div className="row wrap" style={{ gap: '4px 6px', marginTop: 5 }}>
          {done ? (
            <span className="pill" style={{ background: bg, color: fg }}>{STATUS_LABEL[st]}</span>
          ) : (
            <button className="pill" title="Tap buat ganti status" aria-label={'Status ' + STATUS_LABEL[st] + ', tap buat ganti'}
              style={{ background: bg, color: fg, border: 0, cursor: 'pointer' }} onClick={() => updateTask(t.id, { status: NEXT[t.status] })}>
              {STATUS_LABEL[st]}{st !== 'overdue' ? ' ›' : ''}
            </button>
          )}
          <span className="small b8 muted2">{relDay(t.due_date)} {hm(t.due_time)}{role ? ' · ' + role : ''}</span>
          {talent && (isOwner || talent.id !== me!.id) && <span className="pill" style={{ background: 'var(--bg)' }}>Talent: {talent.name}</span>}
          {talent && !isOwner && talent.id === me!.id && <span className="pill" style={{ background: 'var(--bg)' }}>Kamu talent</span>}
        </div>
      </div>
      <Check on={done} onClick={() => toggleDone(t)} />
    </div>
  );
}
