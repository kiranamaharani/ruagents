import { useApp } from '../ctx';
import { brandLook, effStatus, initials, roleLabel, whoLabel } from '../lib/derive';
import { hm, relDay } from '../lib/date';
import type { Task } from '../lib/types';
import { Check, StatusPill } from './ui';

export default function TaskCard({ t }: { t: Task }) {
  const { brands, profiles, me, isOwner, toggleDone, open, day } = useApp();
  const b = brandLook(brands, t.brand_id);
  const st = effStatus(t, day);
  const done = st === 'done';
  const talent = profiles.find((p) => p.id === t.talent_id);
  const role = isOwner ? whoLabel(t, profiles) : roleLabel(t, me!.id);
  return (
    <div className="row" style={{ padding: 12, borderRadius: 22, background: st === 'overdue' ? '#FFF0F0' : b.bg, border: st === 'overdue' ? '1.5px dashed #F5B5B8' : '1.5px solid transparent', gap: 12 }}>
      <span className="badge-init" style={{ color: b.ink }}>{initials(b.name)}</span>
      <button className="link-btn grow" onClick={() => open({ kind: 'detail', id: t.id })}>
        <span className="b8" style={{ display: 'block', textDecoration: done ? 'line-through' : 'none' }}>{t.title}</span>
        <span className="row wrap" style={{ gap: '4px 6px', marginTop: 5 }}>
          <StatusPill s={st} />
          <span className="small b8 muted2">{relDay(t.due_date)} {hm(t.due_time)}{role ? ' · ' + role : ''}</span>
          {talent && (isOwner || talent.id !== me!.id) && <span className="pill" style={{ background: 'var(--bg)' }}>Talent: {talent.name}</span>}
          {talent && !isOwner && talent.id === me!.id && <span className="pill" style={{ background: 'var(--bg)' }}>Kamu talent</span>}
        </span>
      </button>
      <Check on={done} onClick={() => toggleDone(t)} />
    </div>
  );
}
