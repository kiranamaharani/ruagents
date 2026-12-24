import { useEffect, useRef, useState } from 'react';
import { useApp } from '../ctx';
import { Sheet } from '../components/ui';
import { Avatar, Blob, Icon, StarBuddy } from '../components/Art';
import { BRAND_ACTIONS, askAi, describe, encodePlanMessage, runPlan, type AiAction, type AiPlan, type Described, type HistoryItem } from '../lib/ai';

const EXAMPLES = [
  'Ada deal baru sama Glowly, 2 post per hari sampai akhir Februari, Nofri talent',
  'Hapus Nofri dari talent Solvely',
  'Tandain Joki post 1 udah',
  'Bikin tugas shooting collab Solvely besok jam 3 sore, Nofri talent',
  'Ingetin Nofri upload Yope jam 8 malem',
  'Udah kelar sama Picsart, lepas dari board',
  'Rekap minggu ini'
];

type Turn = { role: 'user' | 'assistant'; text: string; plan?: AiPlan; picked?: boolean[]; state?: 'idle' | 'running' | 'done' | 'sent' | 'cancelled'; desc?: Described[]; results?: { title: string; err: string | null }[] };

export default function Command({ initial }: { initial?: string }) {
  const app = useApp();
  const { me, profiles, isOwner, close, toast } = app;
  const [text, setText] = useState(initial || '');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const owner = profiles.find((p) => p.role === 'owner');

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [turns, busy]);
  useEffect(() => { if (initial) send(initial); /* eslint-disable-next-line */ }, []);

  const send = async (t?: string) => {
    const q = (t ?? text).trim();
    if (!q || busy) return;
    setText('');
    const history: HistoryItem[] = turns.slice(-6).map((x) => ({ role: x.role, content: x.role === 'assistant' ? (x.plan?.reply || x.text) + (x.plan?.actions.length ? ' [rencana: ' + x.plan.actions.map((a) => a.type + (a.name ? ' ' + a.name : '')).join(', ') + ']' : '') : x.text }));
    setTurns((l) => [...l, { role: 'user', text: q }]);
    setBusy(true);
    try {
      const plan = await askAi(app, q, history);
      setTurns((l) => [...l, { role: 'assistant', text: plan.reply, plan, picked: plan.actions.map(() => true), state: 'idle' }]);
    } catch (e: any) {
      setTurns((l) => [...l, { role: 'assistant', text: 'Oops: ' + (e?.message || 'gagal'), state: 'done' }]);
    }
    setBusy(false);
  };

  const update = (i: number, p: Partial<Turn>) => setTurns((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const execute = async (i: number) => {
    const turn = turns[i];
    const acts = (turn.plan?.actions || []).filter((_, k) => turn.picked?.[k]);
    if (!acts.length) return;
    const desc = (turn.plan?.actions || []).map((a) => describe(app, a));
    const titleOf = (a: AiAction) => desc[(turn.plan?.actions || []).indexOf(a)]?.title || describe(app, a).title;
    const needApproval = !isOwner && acts.some((a) => BRAND_ACTIONS.has(a.type));
    if (needApproval) {
      const direct = acts.filter((a) => !BRAND_ACTIONS.has(a.type));
      const ask = acts.filter((a) => BRAND_ACTIONS.has(a.type));
      update(i, { state: 'running', desc });
      const res = direct.length ? await runPlan(app, direct) : [];
      const summary = ask.map((a) => '• ' + titleOf(a)).join('\n');
      const m = owner ? await app.sendMessage({ to_id: owner.id, kind: 'plan', body: encodePlanMessage(`${me!.name} minta persetujuan:\n${summary}`, ask), send_at: new Date().toISOString(), repeat_minutes: null }) : null;
      update(i, { state: 'sent', results: [...res.map((r) => ({ title: titleOf(r.a), err: r.err })), ...ask.map((a) => ({ title: titleOf(a) + ' → nunggu persetujuan ' + (owner?.name || 'owner'), err: m ? null : 'gagal dikirim' }))] });
      return;
    }
    update(i, { state: 'running', desc });
    const res = await runPlan(app, acts);
    const ok = res.filter((r) => !r.err).length;
    update(i, { state: 'done', results: res.map((r) => ({ title: titleOf(r.a), err: r.err })) });
    toast(ok === res.length ? `Beres! ${ok} perubahan diterapkan` : `${ok}/${res.length} berhasil`);
  };

  return (
    <Sheet onClose={close} wide>
      <div className="row" style={{ gap: 12 }}>
        <StarBuddy size={52} />
        <div className="grow">
          <div className="fd" style={{ fontSize: 22, lineHeight: 1.1 }}>Suruh RUAGENTS</div>
          <div className="small b8 muted">Ketik kayak ngomong biasa. Semua perubahan aku tunjukin dulu sebelum dijalankan.</div>
        </div>
      </div>

      {turns.length === 0 && !busy && (
        <div className="col" style={{ gap: 6, marginTop: 14 }}>
          <div className="tiny b8 muted">CONTOH</div>
          {EXAMPLES.map((e) => (
            <button key={e} className="link-btn tile small b8" style={{ background: 'var(--soft2)', padding: '10px 12px', borderRadius: 16 }} onClick={() => send(e)}>{e}</button>
          ))}
        </div>
      )}

      <div className="col" style={{ gap: 10, marginTop: 14 }}>
        {turns.map((t, i) => t.role === 'user' ? (
          <div key={i} className="row" style={{ justifyContent: 'flex-end', alignItems: 'flex-end', gap: 8 }}>
            <div style={{ background: 'var(--ink)', color: 'var(--bg)', borderRadius: '18px 18px 4px 18px', padding: '10px 14px', fontWeight: 600, maxWidth: '82%' }}>{t.text}</div>
            <Avatar who={me!.avatar} size={28} />
          </div>
        ) : (
          <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
            <Blob size={30} />
            <div className="grow" style={{ background: '#fff', border: '1.5px solid var(--line)', borderRadius: '18px 18px 18px 4px', padding: 12 }}>
              <div style={{ fontWeight: 600, whiteSpace: 'pre-wrap' }}>{t.text}</div>
              {t.plan && t.plan.actions.length > 0 && (
                <div className="col" style={{ gap: 6, marginTop: 10 }}>
                  {t.plan.actions.map((a, k) => {
                    const locked = t.state !== 'idle';
                    const d = (locked && t.desc?.[k]) || describe(app, a);
                    const on = !!t.picked?.[k] && !d.problem;
                    return (
                      <button key={k} className="row link-btn" disabled={locked || !!d.problem}
                        onClick={() => update(i, { picked: t.picked!.map((v, j) => (j === k ? !v : v)) })}
                        style={{ padding: '10px 12px', borderRadius: 14, width: '100%', alignItems: 'flex-start', background: d.problem ? '#FFF0F0' : on ? (d.danger ? '#FFE0E0' : 'var(--lime-soft)') : 'var(--soft2)', opacity: on || locked ? 1 : 0.6 }}>
                        <span className={'check' + (on ? ' on' : '')} style={{ width: 24, height: 24, marginTop: 1 }}>{on && <Icon name="check" size={12} stroke={3.2} color="#FCFBFB" />}</span>
                        <span className="grow">
                          <span className="b8" style={{ display: 'block', color: d.danger ? 'var(--red)' : 'var(--ink)' }}>{d.title}</span>
                          {d.detail && <span className="small muted2" style={{ display: 'block', fontWeight: 600 }}>{d.detail}</span>}
                          {d.problem && <span className="small b8" style={{ color: 'var(--red)' }}>{d.problem} — dilewati</span>}
                        </span>
                      </button>
                    );
                  })}
                  {t.state === 'idle' && (
                    <div className="row" style={{ gap: 8, marginTop: 4 }}>
                      <button className="btn btn-ghost grow" onClick={() => update(i, { state: 'cancelled' })}>Batal</button>
                      <button className="btn btn-lime grow" onClick={() => execute(i)} disabled={!t.picked?.some((v, k) => v && !describe(app, t.plan!.actions[k]).problem)}>
                        {!isOwner && t.plan.actions.some((a, k) => t.picked?.[k] && BRAND_ACTIONS.has(a.type)) ? 'Kirim ke ' + (owner?.name || 'owner') : 'Oke, jalankan'}
                      </button>
                    </div>
                  )}
                  {t.state === 'running' && <div className="small b8 muted">Lagi dijalankan…</div>}
                  {t.state === 'cancelled' && <div className="small b8 muted">Dibatalkan, nggak ada yang diubah.</div>}
                  {(t.state === 'done' || t.state === 'sent') && t.results && (
                    <div className="col" style={{ gap: 2, marginTop: 4 }}>
                      {t.results.map((r, k) => <div key={k} className="small b8" style={{ color: r.err ? 'var(--red)' : '#3F5A00' }}>{r.err ? '✕ ' : '✓ '}{r.title}{r.err ? ' — ' + r.err : ''}</div>)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="row" style={{ gap: 8 }}>
            <Blob size={30} closed />
            <div className="small b8 muted">Lagi mikir…</div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="row" style={{ marginTop: 14, gap: 8, position: 'sticky', bottom: 0, background: 'var(--bg)', paddingTop: 8 }} onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea className="input grow" rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder="mis. ada deal sama brand X, 2 post per hari"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          style={{ resize: 'none', minHeight: 48, maxHeight: 120, fontSize: 15 }} />
        <button className="btn btn-lime none" style={{ width: 52, height: 48, padding: 0, borderRadius: 16 }} disabled={busy || !text.trim()} aria-label="Kirim perintah"><Icon name="send" size={20} stroke={2.4} /></button>
      </form>
      <div className="tiny b8 muted" style={{ marginTop: 6 }}>Tips: tap ikon mic di keyboard HP buat ngomong langsung.</div>
    </Sheet>
  );
}
