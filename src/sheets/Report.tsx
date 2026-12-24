import { useState } from 'react';
import { useApp } from '../ctx';
import { Icon } from '../components/Art';
import { Empty, Sheet } from '../components/ui';
import { brandLook, STAGE_LABEL, weeklyTarget } from '../lib/derive';
import { addDays, diffDays, fmtShort, fromWib, hm, monthName, monthStart, tsDate } from '../lib/date';
import { money, rp, toIdr } from '../lib/money';
import type { Platform } from '../lib/types';

const PL: Record<Platform, string> = { instagram: 'IG', tiktok: 'TikTok', youtube: 'YouTube', other: 'Link' };

/** Laporan bulanan per brand, buat dikirim ke klien (Simpan PDF lewat menu cetak HP) */
export default function Report({ brandId, month }: { brandId?: string; month?: string }) {
  const { brands, tasks, earnBrands, earnHistory, usdRate, close, toast, day } = useApp();
  const list = brands.filter((b) => b.status !== 'deleted');
  const [bid, setBid] = useState(brandId || list[0]?.id || '');
  const [ms, setMs] = useState(month || monthStart(day));
  const b = list.find((x) => x.id === bid);
  const months = [0, 1, 2, 3, 4, 5].map((k) => { let m = monthStart(day); for (let i = 0; i < k; i++) m = monthStart(addDays(m, -1)); return m; });
  if (!b) return <Sheet onClose={close}><Empty>Belum ada brand.</Empty></Sheet>;

  const me_ = addDays(monthStart(addDays(ms, 32)), -1);
  const end = me_ > day ? day : me_;
  const look = brandLook(brands, b.id);
  const inMonth = tasks.filter((t) => t.brand_id === b.id && t.date >= ms && t.date <= end);
  const done = inMonth.filter((t) => t.status === 'done').sort((x, y) => x.date.localeCompare(y.date));
  const skipped = inMonth.filter((t) => t.status === 'skipped').length;
  const onTime = done.filter((t) => t.completed_at && new Date(t.completed_at) <= fromWib(t.due_date, hm(t.due_time))).length;
  const days = diffDays(end, ms) + 1;
  const [wmin] = weeklyTarget(b);
  const target = b.schedule === 'daily' ? b.target_min * days : Math.round((wmin * days) / 7);
  const revisions = inMonth.reduce((a, t) => a + (t.revisions || 0), 0);
  const waiting = inMonth.filter((t) => t.stage === 'brand_review').length;
  const eb = earnBrands.find((e) => e.brand_id === b.id);
  const earned = eb ? earnHistory.filter((h) => h.earn_brand_id === eb.id && tsDate(h.created_at) >= ms && tsDate(h.created_at) <= end && (h.status || 'masuk') === 'masuk').reduce((a, h) => a + h.amount, 0) : 0;
  const linksOf = (t: typeof done[number]) => {
    const l = Object.entries(t.links || {}).filter(([, v]) => v) as [Platform, string][];
    if (!l.length && t.published_url) l.push(['other', t.published_url]);
    return l;
  };

  const summary = [
    `Laporan ${b.name} · ${monthName(ms)}`,
    `Konten tayang: ${done.length}${target ? ' dari target ' + target : ''}`,
    `Tepat waktu: ${done.length ? Math.round((onTime / done.length) * 100) : 0}%`,
    revisions ? `Revisi: ${revisions}x` : '',
    '',
    ...done.map((t) => `• ${fmtShort(t.date)} ${t.title}${linksOf(t).map(([k, v]) => ` (${PL[k]}: ${v})`).join('')}`)
  ].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');

  return (
    <Sheet onClose={close} wide>
      <div className="no-print">
        <div className="row"><Icon name="doc" size={22} /><div className="h1 grow">Laporan brand</div></div>
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <select className="input grow" value={bid} onChange={(e) => setBid(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{x.name}{x.status === 'archived' ? ' (arsip)' : ''}</option>)}</select>
          <select className="input" style={{ width: 175 }} value={ms} onChange={(e) => setMs(e.target.value)}>{months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}</select>
        </div>
      </div>

      <div style={{ marginTop: 12, background: look.bg, borderRadius: 24, padding: 16 }}>
        <div className="tiny b8" style={{ color: look.ink }}>LAPORAN KONTEN · {monthName(ms).toUpperCase()}</div>
        <div className="fd" style={{ fontSize: 26 }}>{b.name}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8, marginTop: 12 }}>
          {[[String(done.length), 'konten tayang' + (target ? ' / ' + target : '')], [(done.length ? Math.round((onTime / done.length) * 100) : 0) + '%', 'tepat waktu'], [String(revisions), 'revisi']].map(([v, l]) => (
            <div key={l} className="tile" style={{ background: '#fff', padding: '10px 10px' }}><div className="money" style={{ fontSize: 22 }}>{v}</div><div className="tiny b8 muted">{l}</div></div>
          ))}
        </div>
        {target > 0 && <div style={{ height: 9, borderRadius: 9, background: 'rgba(255,255,255,.7)', marginTop: 10, overflow: 'hidden' }}><div style={{ width: Math.min(100, (done.length / target) * 100) + '%', height: '100%', background: look.ink }} /></div>}
        <div className="small b8 muted2" style={{ marginTop: 8 }}>{skipped ? skipped + ' slot di-skip · ' : ''}{waiting ? waiting + ' nunggu approval brand · ' : ''}{fmtShort(ms)} – {fmtShort(end)}</div>
      </div>

      {eb && (
        <div className="tile row no-print" style={{ background: 'var(--lime-soft)', marginTop: 8 }}>
          <div className="grow"><div className="tiny b8 muted2">Income masuk bulan ini (cuma buat kamu)</div><div className="money" style={{ fontSize: 18 }}>{money(earned, eb.currency)}{eb.currency === 'USD' ? ' · ± ' + rp(toIdr(earned, 'USD', usdRate)) : ''}</div></div>
          {done.length > 0 && earned > 0 && <span className="pill" style={{ background: '#fff' }}>{money(Math.round((earned / done.length) * 100) / 100, eb.currency)}/konten</span>}
        </div>
      )}

      <div className="h2" style={{ margin: '14px 0 6px' }}>Daftar konten</div>
      {done.length === 0 ? <Empty>Belum ada konten beres di bulan ini.</Empty> : (
        <div className="card" style={{ padding: '4px 13px' }}>
          {done.map((t) => (
            <div key={t.id} className="row" style={{ padding: '9px 0', borderBottom: '1.5px dashed var(--line)', gap: 10, alignItems: 'flex-start' }}>
              <span className="small b8 none" style={{ width: 46 }}>{fmtShort(t.date)}</span>
              <div className="grow">
                <div className="b8" style={{ fontSize: 13.5 }}>{t.title}{t.stage ? ' · ' + STAGE_LABEL[t.stage] : ''}</div>
                <div className="row wrap" style={{ gap: 6, marginTop: 2 }}>
                  {linksOf(t).length ? linksOf(t).map(([k, v]) => <a key={k} className="tiny b8" href={/^https?:\/\//.test(v) ? v : 'https://' + v} target="_blank" rel="noreferrer">{PL[k]}</a>) : <span className="tiny b8 muted">belum ada link</span>}
                  {(t.revisions || 0) > 0 && <span className="tiny b8 muted">revisi {t.revisions}x</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="row no-print" style={{ marginTop: 14, gap: 8 }}>
        <button className="btn btn-lime grow" onClick={() => { try { window.print(); } catch { toast('Cetak nggak didukung di sini, pakai Salin'); } }}><Icon name="doc" size={16} />Simpan PDF</button>
        <button className="btn btn-ghost grow" onClick={async () => { try { await navigator.clipboard.writeText(summary); toast('Ringkasan disalin'); } catch { toast('Gagal nyalin'); } }}>Salin ringkasan</button>
      </div>
      <div className="tiny b8 muted no-print" style={{ marginTop: 6 }}>Simpan PDF buka menu cetak HP → pilih “Simpan sebagai PDF”. Angka income nggak ikut kecetak.</div>
    </Sheet>
  );
}
