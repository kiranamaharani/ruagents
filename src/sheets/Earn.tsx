import { useMemo, useState } from 'react';
import { useApp } from '../ctx';
import { Avatar, Icon } from '../components/Art';
import { Sheet } from '../components/ui';
import { brandLook, initials, scheduleLabel } from '../lib/derive';
import { fmtShort, monthStart, tsDate, tsHM } from '../lib/date';
import { convert, round2 } from '../lib/store';
import { EARN_LABEL, EARN_STYLE, money, parseAmount, rp, signed, toIdr } from '../lib/money';
import { useHidden } from '../screens/Money';
import type { Currency, EarnStatus } from '../lib/types';

const STATUSES: EarnStatus[] = ['masuk', 'pending', 'frozen'];

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group">
      {options.map(([v, l]) => <button key={v} type="button" className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

// ---------------- detail brand ----------------
export function EarnDetail({ id }: { id: string }) {
  const { earnBrands, earnHistory, brands, tasks, profiles, usdRate, open, close, undoIncome, toast, day } = useApp();
  const [hide] = useHidden();
  const [ask, setAsk] = useState<string | null>(null);
  const b = earnBrands.find((x) => x.id === id);
  if (!b) return <Sheet onClose={close}><div className="b8">Brand tidak ditemukan.</div></Sheet>;
  const m = (s: string) => (hide ? '••••••' : s);
  const board = b.brand_id ? brands.find((x) => x.id === b.brand_id) : null;
  const look = board ? brandLook(brands, board.id) : { bg: 'var(--soft2)', ink: 'var(--muted2)', name: b.name };
  const done = board ? tasks.filter((t) => t.brand_id === board.id && t.status === 'done') : [];
  const doneMonth = done.filter((t) => t.date >= monthStart(day)).length;
  const per = done.length ? b.amount / done.length : 0;
  const hist = earnHistory.filter((h) => h.earn_brand_id === b.id);
  const owner = profiles.find((p) => p.id === b.owner_id);
  const [sbg, sfg] = EARN_STYLE[b.status];
  const days: { d: string; v: typeof hist }[] = [];
  for (const h of hist) { const d = tsDate(h.created_at); if (!days.length || days[days.length - 1].d !== d) days.push({ d, v: [] }); days[days.length - 1].v.push(h); }

  return (
    <Sheet onClose={close}>
      <div className="row" style={{ marginBottom: 10 }}>
        <div className="grow"><div className="fd" style={{ fontSize: 22 }}>{b.name}</div><div className="small b8 muted">{owner ? 'Punya ' + owner.name : ''}</div></div>
        <span className="pill" style={{ background: sbg, color: sfg }}>{EARN_LABEL[b.status]}</span>
      </div>
      <div style={{ background: look.bg, borderRadius: 24, padding: 16 }}>
        <div className="tiny b8" style={{ color: look.ink }}>TOTAL INCOME</div>
        <div className="money" style={{ fontSize: 34 }}>{m(money(b.amount, b.currency))}</div>
        {b.currency === 'USD' && <div className="small b8 muted2">{m('± ' + rp(toIdr(b.amount, 'USD', usdRate)))}</div>}
        {board && (
          <div className="row" style={{ marginTop: 12, gap: 8 }}>
            <div className="grow tile" style={{ background: '#fff', padding: '9px 10px', borderRadius: 16 }}><div className="tiny b8 muted">Konten beres</div><div className="money" style={{ fontSize: 18 }}>{done.length}</div><div className="tiny b8 muted">{doneMonth} bulan ini</div></div>
            <div className="grow tile" style={{ background: '#fff', padding: '9px 10px', borderRadius: 16 }}><div className="tiny b8 muted">Per konten</div><div className="money" style={{ fontSize: 18 }}>{per ? m(money(round2(per), b.currency)) : '—'}</div></div>
            <div className="grow tile" style={{ background: '#fff', padding: '9px 10px', borderRadius: 16 }}><div className="tiny b8 muted">Target</div><div className="b8" style={{ fontSize: 13, marginTop: 2 }}>{scheduleLabel(board).split(' · ')[1]}</div></div>
          </div>
        )}
      </div>
      {board ? (
        <div className="tile row" style={{ background: 'var(--soft2)', marginTop: 8, gap: 10 }}>
          <Icon name="link" size={18} />
          <div className="grow small b8">Nyambung ke brand <b>{board.name}</b> di board{board.status === 'archived' ? ' (diarsip)' : ''}</div>
          <button className="link-btn small b8" onClick={() => open({ kind: 'report', brandId: board.id })}>Laporan</button>
        </div>
      ) : (
        <button className="tile row link-btn" style={{ background: 'var(--soft2)', marginTop: 8, gap: 10, width: '100%' }} onClick={() => open({ kind: 'earnForm', id: b.id })}>
          <Icon name="link" size={18} /><span className="grow small b8" style={{ textAlign: 'left' }}>Belum nyambung ke brand di board. Tap buat sambungin.</span>
        </button>
      )}

      <div className="row" style={{ justifyContent: 'space-between', margin: '14px 0 6px' }}><h2 className="h2">Riwayat</h2><span className="small b8 muted2">bisa dibatalin</span></div>
      {days.length === 0 && <div className="small b8 muted">Belum ada riwayat.</div>}
      {days.map((g) => (
        <div key={g.d}>
          <div className="small b8 muted" style={{ margin: '8px 4px 4px' }}>{fmtShort(g.d)}</div>
          <div className="card" style={{ padding: '4px 13px' }}>
            {g.v.map((h) => (
              <div key={h.id} style={{ borderBottom: '1.5px dashed var(--line)', padding: '9px 0' }}>
                <button className="row link-btn" style={{ width: '100%', gap: 10 }} onClick={() => setAsk(ask === h.id ? null : h.id)}>
                  <span className="badge-init" style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--lime-soft)', color: '#3F5A00' }}>{h.amount < 0 ? '−' : '+'}</span>
                  <span className="grow" style={{ textAlign: 'left' }}>
                    <span className="b8" style={{ display: 'block', fontSize: 13.5 }}>{h.kind === 'new' ? 'Brand baru' : h.kind === 'edit' ? 'Total diedit' : 'Income baru'}</span>
                    <span className="tiny b8 muted">{tsHM(h.created_at)} · jadi {m(money(h.after, h.currency))}{h.paid_currency !== h.currency ? ' · dibayar ' + m(money(h.paid_amount, h.paid_currency)) : ''}{h.status && h.status !== 'masuk' ? ' · ' + EARN_LABEL[h.status].toLowerCase() : ''}</span>
                  </span>
                  <span className="money" style={{ fontSize: 15, color: h.amount < 0 ? 'var(--red)' : '#3F7A12' }}>{m(signed(h.amount, h.currency))}</span>
                </button>
                {ask === h.id && h.kind !== 'new' && (
                  <div className="row" style={{ gap: 6, marginTop: 8 }}>
                    <span className="grow small b8 muted2">Batalin? Total jadi {m(money(Math.max(0, round2(b.amount - convert(h.amount, h.currency, b.currency, usdRate))), b.currency))}</span>
                    <button className="btn btn-red btn-sm" onClick={async () => { if (await undoIncome(h)) { setAsk(null); toast('Dibatalin'); } }}>Batalin</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="row" style={{ marginTop: 12, gap: 8 }}>
        <button className="btn btn-lime grow" style={{ height: 50 }} onClick={() => open({ kind: 'income', id: b.id })}><Icon name="plus" size={16} stroke={2.6} />Income</button>
        <button className="btn btn-ghost" style={{ height: 50 }} onClick={() => open({ kind: 'earnForm', id: b.id })}><Icon name="edit" size={16} />Edit</button>
      </div>
    </Sheet>
  );
}

// ---------------- tambah / edit brand ----------------
export function EarnForm({ id }: { id?: string }) {
  const { earnBrands, brands, profiles, me, usdRate, saveEarnBrand, deleteEarnBrand, restoreEarnBrand, close, open, toast } = useApp();
  const old = id ? earnBrands.find((x) => x.id === id) : undefined;
  const [name, setName] = useState(old?.name || '');
  const [cur, setCur] = useState<Currency>(old?.currency || 'USD');
  const [amt, setAmt] = useState(old ? String(old.amount).replace('.', cur === 'USD' ? '.' : '') : '');
  const [status, setStatus] = useState<EarnStatus>(old?.status || 'masuk');
  const [owner, setOwner] = useState<string>(old?.owner_id || me!.id);
  const [link, setLink] = useState<string>(old?.brand_id || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const n = parseAmount(amt, cur);
  const suggest = useMemo(() => {
    if (link || !name.trim()) return null;
    const k = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    return brands.find((b) => b.name.toLowerCase().replace(/[^a-z0-9]/g, '') === k) || null;
  }, [name, link, brands]);

  const changeCur = (c: Currency) => {
    if (old && Number.isFinite(n) && n) setAmt(String(convert(n, cur, c, usdRate)));
    setCur(c);
  };
  const save = async () => {
    if (!name.trim()) return setErr('Isi nama brand dulu.');
    if (!Number.isFinite(n)) return setErr('Income diisi angka aja, contoh 1,386.76 atau 1.090.000.');
    setBusy(true);
    const r = await saveEarnBrand({ name: name.trim(), currency: cur, amount: n, status, owner_id: owner, brand_id: link || null }, id);
    setBusy(false);
    if (r) { toast(id ? 'Tersimpan' : name.trim() + ' ditambahin'); open({ kind: 'earn', id: r.id }); }
  };

  return (
    <Sheet onClose={close}>
      <div className="h1" style={{ marginBottom: 12 }}>{old ? 'Edit brand' : 'Tambah brand'}</div>
      <label className="label">Nama brand</label>
      <input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="mis. Misterbrewok" />
      {suggest && <button className="link-btn small b8" style={{ marginTop: 6 }} onClick={() => setLink(suggest.id)}>Sambungin ke brand {suggest.name} di board?</button>}
      <label className="label">Punya siapa</label>
      <div className="row" style={{ gap: 6 }}>
        {profiles.map((p) => <button key={p.id} className={'chip' + (owner === p.id ? ' on' : '')} onClick={() => setOwner(p.id)}><Avatar who={p.avatar} size={22} />{p.name}</button>)}
      </div>
      <label className="label">Total income</label>
      <div className="row" style={{ gap: 8 }}>
        <div style={{ width: 130 }}><Seg value={cur} options={[['USD', 'USD'], ['IDR', 'IDR']]} onChange={changeCur} /></div>
        <input className="input grow" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0" />
      </div>
      <div className="tiny b8 muted" style={{ marginTop: 4 }}>{Number.isNaN(n) ? 'Angkanya belum kebaca.' : money(n || 0, cur) + (cur === 'USD' ? ' (± ' + rp(toIdr(n || 0, 'USD', usdRate)) + ')' : '')}</div>
      <label className="label">Status</label>
      <Seg value={status} options={STATUSES.map((s) => [s, EARN_LABEL[s]] as [EarnStatus, string])} onChange={setStatus} />
      <label className="label">Sambung ke brand di board</label>
      <select className="input" value={link} onChange={(e) => setLink(e.target.value)}>
        <option value="">Nggak disambungin</option>
        {brands.filter((b) => b.status !== 'deleted').map((b) => <option key={b.id} value={b.id}>{b.name}{b.status === 'archived' ? ' (arsip)' : ''}</option>)}
      </select>
      <div className="tiny b8 muted" style={{ marginTop: 4 }}>Kalau disambungin, detail brand nunjukin jumlah konten & income per konten.</div>
      {err && <div className="small b8" style={{ color: 'var(--red)', marginTop: 8 }}>{err}</div>}
      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        {old && <button className="btn btn-ghost" style={{ color: 'var(--red)' }} onClick={async () => { const r = await deleteEarnBrand(old.id); if (r) { close(); toast(r.name + ' dihapus', () => restoreEarnBrand(r)); } }}>Hapus</button>}
        <button className="btn btn-ghost grow" onClick={() => (old ? open({ kind: 'earn', id: old.id }) : close())}>Batal</button>
        <button className="btn btn-lime grow" disabled={busy} onClick={save}>{busy ? 'Nyimpen…' : 'Simpan'}</button>
      </div>
    </Sheet>
  );
}

// ---------------- tambah income ----------------
export function IncomeSheet({ id }: { id?: string }) {
  const { earnBrands, usdRate, addIncome, close, toast, open } = useApp();
  const sorted = [...earnBrands].sort((a, b) => toIdr(b.amount, b.currency, usdRate) - toIdr(a.amount, a.currency, usdRate));
  const [bid, setBid] = useState(id || sorted[0]?.id || '');
  const who = earnBrands.find((b) => b.id === bid);
  const [pc, setPc] = useState<Currency>(who?.currency || 'USD');
  const [val, setVal] = useState('');
  const [status, setStatus] = useState<EarnStatus>('masuk');
  const [busy, setBusy] = useState(false);
  if (!who) return <Sheet onClose={close}><div className="b8">Tambah brand dulu sebelum nyatet income.</div></Sheet>;
  const n = parseAmount(val, pc);
  const x = Number.isFinite(n) ? convert(n || 0, pc, who.currency, usdRate) : 0;
  const chips = pc === 'USD' ? [10, 25, 50, 100] : [100000, 250000, 500000, 1000000];

  return (
    <Sheet onClose={close}>
      <div className="h1" style={{ marginBottom: 12 }}>Tambah income</div>
      <div className="card row" style={{ gap: 10, padding: '10px 12px', position: 'relative' }}>
        <span className="badge-init" style={{ width: 40, height: 40, borderRadius: 12 }}>{initials(who.name)}</span>
        <div className="grow"><div className="b8">{who.name}</div><div className="tiny b8 muted">{EARN_LABEL[who.status]} · sekarang {money(who.amount, who.currency)}</div></div>
        <span className="pill" style={{ background: 'var(--soft2)' }}>Ganti</span>
        <select aria-label="Pilih brand" value={bid} onChange={(e) => { setBid(e.target.value); const nb = earnBrands.find((b) => b.id === e.target.value); if (nb && !val) setPc(nb.currency); }} style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: 'pointer' }}>
          {sorted.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}><div style={{ width: 160 }}><Seg value={pc} options={[['USD', 'USD'], ['IDR', 'IDR']]} onChange={(c) => { setPc(c); setVal(''); }} /></div></div>
      <div className="row" style={{ justifyContent: 'center', gap: 4, marginTop: 10 }}>
        <span className="money" style={{ fontSize: 40, color: 'var(--muted)' }}>{pc === 'USD' ? '$' : 'Rp'}</span>
        <input className="money" inputMode="decimal" autoFocus aria-label="Nominal" placeholder="0" value={val} onChange={(e) => setVal(e.target.value)}
          style={{ fontSize: 40, border: 0, background: 'none', width: Math.max(2, val.length + 1) + 'ch', maxWidth: '75%', outline: 'none', color: 'var(--ink)' }} />
      </div>
      <div style={{ textAlign: 'center' }}><span className="pill" style={{ background: 'var(--soft2)' }}>{Number.isNaN(n) ? 'Angkanya belum kebaca' : (n && pc !== who.currency ? 'Masuk ' + money(x, who.currency) + ', total' : 'Total') + ' jadi ' + money(round2(who.amount + x), who.currency)}</span></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 6, marginTop: 12 }}>
        {chips.map((c) => <button key={c} className="chip" style={{ justifyContent: 'center' }} onClick={() => setVal(String(c))}>{pc === 'USD' ? '$' + c : c >= 1e6 ? c / 1e6 + 'jt' : c / 1e3 + 'rb'}</button>)}
      </div>
      <label className="label">Status uangnya</label>
      <Seg value={status} options={STATUSES.map((s) => [s, EARN_LABEL[s]] as [EarnStatus, string])} onChange={setStatus} />
      <button className="btn btn-lime btn-block" style={{ height: 54, marginTop: 14 }} disabled={busy || !(n > 0)} onClick={async () => {
        setBusy(true);
        const ok = await addIncome(who.id, n, pc, status !== who.status ? status : undefined);
        setBusy(false);
        if (ok) { toast(who.name + ' ' + signed(x, who.currency)); open({ kind: 'earn', id: who.id }); }
      }}>{busy ? 'Nyimpen…' : n > 0 ? 'Simpan ' + money(n, pc) : 'Simpan'}</button>
    </Sheet>
  );
}

// ---------------- kurs ----------------
export function RateSheet() {
  const { usdRate, setUsdRate, close, toast } = useApp();
  const [v, setV] = useState(usdRate.toLocaleString('id-ID'));
  const n = parseAmount(v, 'IDR');
  return (
    <Sheet onClose={close}>
      <div className="h1">Kurs USD</div>
      <div className="small b8 muted" style={{ marginTop: 4 }}>Dipakai buat semua konversi dolar ke rupiah.</div>
      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <span className="b8">1 USD =</span>
        <input className="input grow" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} />
      </div>
      <button className="btn btn-lime btn-block" style={{ marginTop: 14, height: 50 }} disabled={!(n > 0)} onClick={async () => { if (await setUsdRate(n)) { toast('Kurs jadi ' + rp(n)); close(); } }}>Simpan</button>
    </Sheet>
  );
}
