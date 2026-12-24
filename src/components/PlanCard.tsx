import { useState } from 'react';
import { useApp } from '../ctx';
import { Avatar } from './Art';
import { describe, runPlan, splitPlan } from '../lib/ai';
import { tsHM } from '../lib/date';
import type { Message } from '../lib/types';

/** Permintaan perubahan brand dari Nofri → Kira setujui / tolak */
export default function PlanCard({ m }: { m: Message }) {
  const app = useApp();
  const { profiles, me, isOwner, ackMessage, sendMessage, toast } = app;
  const [busy, setBusy] = useState(false);
  const from = profiles.find((p) => p.id === m.from_id);
  const { actions } = splitPlan(m.body);
  const canDecide = isOwner && m.to_id === me!.id && !m.acked_at;

  const decide = async (ok: boolean) => {
    if (!actions) return;
    setBusy(true);
    let note = 'Ditolak: ' + actions.map((a) => describe(app, a).title).join(', ');
    if (ok) {
      const res = await runPlan(app, actions);
      const good = res.filter((r) => !r.err).length;
      note = `Disetujui ${me!.name}: ` + res.map((r) => (r.err ? '✕ ' : '✓ ') + describe(app, r.a).title).join(', ');
      toast(`${good}/${res.length} perubahan diterapkan`);
    }
    await ackMessage(m.id);
    if (from) await sendMessage({ to_id: from.id, kind: 'info', body: note, send_at: new Date().toISOString(), repeat_minutes: null });
    setBusy(false);
  };

  return (
    <div style={{ padding: 12, borderRadius: 20, background: 'var(--lime-soft)', border: '1.5px solid #D9EFA0' }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <Avatar who={from?.avatar} size={36} />
        <div className="grow">
          <div className="small b8">{from?.name} minta persetujuan · {tsHM(m.send_at)}</div>
          <div className="col" style={{ gap: 4, marginTop: 6 }}>
            {(actions || []).map((a, i) => {
              const d = describe(app, a);
              return (
                <div key={i} style={{ background: '#fff', borderRadius: 12, padding: '8px 10px' }}>
                  <div className="b8" style={{ color: d.danger ? 'var(--red)' : 'var(--ink)' }}>{d.title}</div>
                  {d.detail && <div className="small muted2" style={{ fontWeight: 600 }}>{d.detail}</div>}
                  {d.problem && <div className="small b8" style={{ color: 'var(--red)' }}>{d.problem}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {canDecide ? (
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn btn-ghost grow" disabled={busy} onClick={() => decide(false)}>Tolak</button>
          <button className="btn btn-ink grow" disabled={busy} onClick={() => decide(true)}>{busy ? 'Menjalankan…' : 'Setujui'}</button>
        </div>
      ) : (
        <div className="small b8 muted" style={{ marginTop: 8 }}>{m.acked_at ? 'Sudah diputuskan' : 'Nunggu persetujuan'}</div>
      )}
    </div>
  );
}
