import { useMemo, useState } from 'react';
import { useApp } from '../ctx';
import { Avatar, Icon } from '../components/Art';
import { Empty } from '../components/ui';
import { brandLook, initials } from '../lib/derive';
import { fmtShort, relDay, tsDate, tsHM } from '../lib/date';
import { EARN_LABEL, EARN_STYLE, PERIOD_LABEL, filterBrands, filterHistory, money, rp, short, signed, toIdr, totals, usd, type EarnFilter, type Period } from '../lib/money';
import type { Currency, EarnStatus } from '../lib/types';

const KEY = 'ruagents-money-filter';
function loadFilter(): EarnFilter {
  try { const x = JSON.parse(localStorage.getItem(KEY) || ''); if (x && x.owner) return x; } catch { /* */ }
  return { owner: 'all', status: 'all', currency: 'all', period: 'all' };
}

export function useHidden(): [boolean, () => void] {
  const [h, setH] = useState(() => { try { return localStorage.getItem('ruagents-money-hide') === '1'; } catch { return false; } });
  return [h, () => setH((v) => { try { localStorage.setItem('ruagents-money-hide', v ? '0' : '1'); } catch { /* */ } return !v; })];
}

export default function Money() {
  const { v2, me, isOwner, profiles, brands, earnBrands, earnHistory, usdRate, open, day } = useApp();
  const [f, setF] = useState<EarnFilter>(loadFilter);
  const [hide, toggleHide] = useHidden();
  const set = (p: Partial<EarnFilter>) => setF((x) => { const n = { ...x, ...p }; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* */ } return n; });
  const m = (s: string) => (hide ? '••••••' : s);

  const list = useMemo(() => filterBrands(earnBrands, f), [earnBrands, f]);
  const hist = useMemo(() => filterHistory(earnHistory, earnBrands, f, day), [earnHistory, earnBrands, f, day]);
  const t = totals(list, usdRate);
  const periodIn = hist.filter((h) => (h.status || 'masuk') === 'masuk').reduce((a, h) => a + toIdr(h.amount, h.currency, usdRate), 0);
  const big = [...list].sort((a, b) => toIdr(b.amount, b.currency, usdRate) - toIdr(a.amount, a.currency, usdRate));
  const top = big.filter((b) => b.amount > 0).slice(0, 5);
  const mx = top[0] ? toIdr(top[0].amount, top[0].currency, usdRate) : 1;
  const ownerName = (id: string | null) => profiles.find((p) => p.id === id)?.name || '—';
  const brandOfEarn = (id: string) => earnBrands.find((b) => b.id === id);

  if (!v2) {
    return (
      <div className="stack">
        <div className="h1">Duit</div>
        <div className="card" style={{ background: 'var(--lime-soft)', border: 0 }}>
          <div className="b8">Tab Duit butuh update database dulu.</div>
          <div className="small b8 muted2" style={{ marginTop: 4 }}>{isOwner ? 'Jalankan file supabase/migrations/0002_v2.sql di Supabase → SQL Editor (panduannya di README). Data UGC Earnings Tracker kamu ikut kepindah otomatis.' : 'Minta Kira jalanin update database RUAGENTS ya.'}</div>
        </div>
      </div>
    );
  }

  const chip = (on: boolean, label: React.ReactNode, onClick: () => void, key?: string) => (
    <button key={key} className={'chip' + (on ? ' on' : '')} style={{ height: 34, fontSize: 12.5 }} onClick={onClick}>{label}</button>
  );

  return (
    <div className="stack">
      <div className="row">
        <div className="grow">
          <div className="h1">Duit UGC</div>
          <div className="small b8 muted">{earnBrands.length} brand · kurs {rp(usdRate)}/USD</div>
        </div>
        <button className="icon-btn" onClick={toggleHide} aria-label={hide ? 'Tampilkan nominal' : 'Sembunyikan nominal'} aria-pressed={hide}><Icon name="eye" /></button>
      </div>

      <div className="col" style={{ gap: 6 }}>
        <div className="hscroll">
          {chip(f.owner === 'all', 'Semua orang', () => set({ owner: 'all' }))}
          {profiles.map((p) => chip(f.owner === p.id, <><Avatar who={p.avatar} size={20} />{p.name}</>, () => set({ owner: p.id }), p.id))}
          <span style={{ width: 1, background: 'var(--line)', flex: 'none' }} />
          {(['all', 'USD', 'IDR'] as const).map((c) => chip(f.currency === c, c === 'all' ? 'USD + IDR' : c, () => set({ currency: c as Currency | 'all' }), c))}
        </div>
        <div className="hscroll">
          {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => chip(f.period === p, PERIOD_LABEL[p], () => set({ period: p }), p))}
          <span style={{ width: 1, background: 'var(--line)', flex: 'none' }} />
          {(['all', 'masuk', 'pending', 'frozen'] as const).map((s) => chip(f.status === s, s === 'all' ? 'Semua status' : EARN_LABEL[s], () => set({ status: s as EarnStatus | 'all' }), s))}
        </div>
      </div>

      <div style={{ background: 'var(--ink)', color: '#fff', borderRadius: 26, padding: 16, position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: -30, top: -30, width: 130, height: 130, borderRadius: '50%', background: '#54447A' }} />
        <div style={{ position: 'relative' }}>
          <div className="tiny b8" style={{ color: '#C9BFD8' }}>{f.period === 'all' ? 'SUDAH MASUK' : 'MASUK ' + PERIOD_LABEL[f.period].toUpperCase()}{f.owner !== 'all' ? ' · ' + ownerName(f.owner).toUpperCase() : ''}</div>
          <div className="money" style={{ fontSize: 34, color: 'var(--lime)', marginTop: 2 }}>{m(rp(f.period === 'all' ? t.masuk : periodIn))}</div>
          {f.period === 'all' && <span className="pill" style={{ background: 'rgba(255,255,255,.12)', color: '#fff', marginTop: 6 }}>{m(usd(t.masukUsd) + ' + ' + rp(t.masukIdr))}</span>}
          {f.period !== 'all' && <span className="pill" style={{ background: 'rgba(255,255,255,.12)', color: '#fff', marginTop: 6 }}>Total sepanjang waktu {m(rp(t.masuk))}</span>}
          <div className="row" style={{ marginTop: 12, gap: 8 }}>
            <button className="btn btn-lime grow" disabled={!earnBrands.length} onClick={() => open({ kind: 'income' })}><Icon name="plus" size={16} stroke={2.6} />Income</button>
            <button className="btn grow" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }} onClick={() => open({ kind: 'earnForm' })}><Icon name="plus" size={16} stroke={2.6} />Brand</button>
            <button className="btn" style={{ background: 'rgba(255,255,255,.12)', color: '#fff' }} onClick={() => open({ kind: 'rate' })} aria-label="Atur kurs USD"><Icon name="swap" size={18} /></button>
          </div>
        </div>
      </div>

      <div className="tile" style={{ background: 'var(--lime-soft)', borderRadius: 22 }}>
        <div className="row">
          <div className="grow"><div className="tiny b8 muted2">Belum cair (pending + frozen)</div><div className="money" style={{ fontSize: 20 }}>{m(rp(t.hold))}</div></div>
          <span className="pill" style={{ background: '#fff' }}>{t.pct}% udah cair</span>
        </div>
        {top.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${top.length}, minmax(0,1fr))`, gap: 7, marginTop: 10, alignItems: 'end', height: 92 }}>
            {top.map((b, i) => {
              const look = b.brand_id ? brandLook(brands, b.brand_id) : null;
              return (
                <button key={b.id} className="link-btn" onClick={() => open({ kind: 'earn', id: b.id })} style={{ textAlign: 'center' }} aria-label={b.name}>
                  <div style={{ height: Math.max(8, (toIdr(b.amount, b.currency, usdRate) / mx) * 64), background: i === 0 ? 'var(--ink)' : look?.ink || '#B9A9D6', borderRadius: 9 }} />
                  <div className="tiny b8 ell" style={{ marginTop: 4 }}>{b.name.split(' ')[0]}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <section>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <h2 className="h2">Per brand</h2>
          <span className="small b8 muted2">{list.length} brand</span>
        </div>
        {list.length === 0 ? <Empty>{earnBrands.length ? 'Nggak ada brand yang cocok sama filter.' : 'Belum ada brand. Tap + Brand buat mulai.'}</Empty> : (
          <div className="card" style={{ padding: '4px 13px' }}>
            {big.map((b) => {
              const look = b.brand_id ? brandLook(brands, b.brand_id) : null;
              const [sbg, sfg] = EARN_STYLE[b.status];
              return (
                <button key={b.id} className="row link-btn" style={{ width: '100%', padding: '10px 0', borderBottom: '1.5px dashed var(--line)', gap: 10 }} onClick={() => open({ kind: 'earn', id: b.id })}>
                  <span className="badge-init" style={{ width: 38, height: 38, borderRadius: 12, background: look?.bg || 'var(--soft2)', color: look?.ink || 'var(--muted2)' }}>{initials(b.name)}</span>
                  <span className="grow" style={{ textAlign: 'left' }}>
                    <span className="b8 row" style={{ gap: 6 }}><span className="ell">{b.name}</span>{b.brand_id && <span className="pill" style={{ background: 'var(--lime)', flex: 'none' }}>di board</span>}</span>
                    <span className="row" style={{ gap: 6, marginTop: 2 }}><span className="pill" style={{ background: sbg, color: sfg }}>{EARN_LABEL[b.status]}</span>{profiles.length > 1 && <span className="tiny b8 muted">{ownerName(b.owner_id)}</span>}</span>
                  </span>
                  <span style={{ textAlign: 'right' }}>
                    <span className="money" style={{ fontSize: 15, display: 'block' }}>{m(money(b.amount, b.currency))}</span>
                    {b.currency === 'USD' && !hide && <span className="tiny b8 muted">± {rp(toIdr(b.amount, 'USD', usdRate))}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <h2 className="h2">Riwayat</h2>
          <span className="small b8 muted2">{PERIOD_LABEL[f.period].toLowerCase()}</span>
        </div>
        {hist.length === 0 ? <Empty>Belum ada catatan di periode ini.</Empty> : (
          <div className="card" style={{ padding: '4px 13px' }}>
            {hist.slice(0, 20).map((h) => {
              const b = brandOfEarn(h.earn_brand_id);
              const who = profiles.find((p) => p.id === h.created_by);
              return (
                <button key={h.id} className="row link-btn" style={{ width: '100%', padding: '9px 0', borderBottom: '1.5px dashed var(--line)', gap: 10 }} onClick={() => b && open({ kind: 'earn', id: b.id })}>
                  {who ? <Avatar who={who.avatar} size={30} /> : <span className="badge-init" style={{ width: 30, height: 30 }}>?</span>}
                  <span className="grow" style={{ textAlign: 'left' }}>
                    <span className="b8 ell" style={{ display: 'block', fontSize: 13.5 }}>{b?.name || 'Brand terhapus'}</span>
                    <span className="tiny b8 muted">{relDay(tsDate(h.created_at)) === fmtShort(tsDate(h.created_at)) ? fmtShort(tsDate(h.created_at)) : relDay(tsDate(h.created_at))} {tsHM(h.created_at)} · {h.kind === 'new' ? 'brand baru' : h.kind === 'edit' ? 'diedit' : 'income'}{h.status && h.status !== 'masuk' ? ' · ' + EARN_LABEL[h.status].toLowerCase() : ''}</span>
                  </span>
                  <span className="money" style={{ fontSize: 15, color: h.amount < 0 ? 'var(--red)' : '#3F7A12' }}>{m(signed(h.amount, h.currency))}</span>
                </button>
              );
            })}
          </div>
        )}
        {f.period !== 'all' && hist.length > 0 && <div className="small b8 muted" style={{ marginTop: 6 }}>{hist.length} catatan · masuk {m(short(periodIn))}</div>}
      </section>
      {me && <div style={{ height: 8 }} />}
    </div>
  );
}
