import { useMemo } from 'react';
import { useApp } from '../ctx';
import { Avatar, StarBuddy } from '../components/Art';
import { Ring } from '../components/ui';
import { computeStats } from '../lib/derive';
import { fmtShort, monthShort, monthStart } from '../lib/date';

export default function Stats() {
  const { tasks, brands, profiles, reminders, day } = useApp();
  const s = useMemo(() => computeStats(tasks, brands, profiles, reminders, day), [tasks, brands, profiles, reminders, day]);

  // grafik area
  const W = 300, H = 80;
  const mx = Math.max(4, ...s.daily);
  const pts = s.daily.map((v, i) => [s.daily.length > 1 ? (i * W) / (s.daily.length - 1) : W / 2, H - 6 - (v / mx) * (H - 16)]);
  const line = pts.length ? 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L') : '';
  const area = line ? line + ` L${W},${H} L0,${H} Z` : '';

  const wmax = Math.max(s.weekTarget, ...s.weekly.map((w) => w.v), 1);
  const total = s.perBrand.reduce((a, x) => a + x.n, 0);
  let acc = 0;
  const donut = total
    ? 'conic-gradient(' + s.perBrand.filter((x) => x.n > 0).map((x) => { const a0 = (acc / total) * 360; acc += x.n; return `${x.b.ink} ${a0.toFixed(1)}deg ${((acc / total) * 360).toFixed(1)}deg`; }).join(',') + ')'
    : '#F3EFF7';
  const HC = ['#F3EFF7', '#E3F5A9', '#C6ED58', '#8DB51C'];
  const [A, B] = profiles;
  const vs = A && B ? [
    ['Konten dibuat', s.people[0].asCreator, s.people[1].asCreator, ''],
    ['Upload', s.people[0].uploads, s.people[1].uploads, ''],
    ['Sesi talent', s.people[0].talent, s.people[1].talent, ''],
    ['On-time', s.people[0].onTime, s.people[1].onTime, '%']
  ] as [string, number, number, string][] : [];

  return (
    <div className="stack">
      <h1 className="h1">Statistik</h1>
      <div className="home">
        <div>
          <div style={{ position: 'relative', background: 'var(--ink)', color: 'var(--bg)', borderRadius: 28, padding: 18, overflow: 'hidden' }}>
            <StarBuddy style={{ position: 'absolute', right: 12, top: 12 }} />
            <div className="small b8" style={{ color: 'var(--mauve)' }}>KONTEN SELESAI · {monthShort(day).toUpperCase()}</div>
            <div className="fd" style={{ fontSize: 44, lineHeight: 1.05, marginTop: 4 }}>{s.monthDone}</div>
            <div className="small b8" style={{ color: '#E6DDF0' }}>{s.change === null ? 'Bulan pertama — belum ada pembanding' : (s.change >= 0 ? '+' : '') + s.change + '% dari periode sama bulan lalu'}</div>
            <svg width="100%" height="80" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', marginTop: 10 }}>
              <path d={area} fill="#C6ED58" opacity="0.35" />
              <path d={line} fill="none" stroke="#C6ED58" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
            <div className="row tiny b8" style={{ justifyContent: 'space-between', color: '#C9BFD8' }}><span>{fmtShort(monthStart(day))}</span><span>{fmtShort(day)}</span></div>
          </div>

          <div className="cols3">
            {[
              { l: 'Selesai', v: s.completion + '%', p: s.completion, c: '#8DB51C' },
              { l: 'On-time', v: s.onTime + '%', p: s.onTime, c: '#DBB0CF' },
              { l: 'Hari streak', v: String(s.streak), p: Math.min(100, (s.streak / 14) * 100), c: '#3E2F59' }
            ].map((k) => (
              <div key={k.l} className="card col" style={{ alignItems: 'center', padding: '12px 8px', gap: 4, borderRadius: 22 }}>
                <Ring pct={k.p} color={k.c}><span className="fd" style={{ fontSize: 15 }}>{k.v}</span></Ring>
                <div className="small b8" style={{ textAlign: 'center' }}>{k.l}</div>
              </div>
            ))}
          </div>

          {s.skipped > 0 && <div className="tile small b8" style={{ background: 'var(--soft2)' }}>{s.skipped} slot konten di-skip bulan ini (kelewat, otomatis nggak numpuk di Overdue).</div>}

          <div className="card" style={{ borderRadius: 26, padding: 16 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="h2" style={{ fontSize: 17 }}>Produksi mingguan</span><span className="tiny b8 muted">target min. {s.weekTarget}</span></div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 150, marginTop: 12, position: 'relative' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 22 + (s.weekTarget / wmax) * 105, borderTop: '2px dashed #DBB0CF' }} aria-hidden="true" />
              {s.weekly.map((w) => (
                <div key={w.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 5, height: '100%' }}>
                  <span className="small b8">{w.v}</span>
                  <div style={{ width: '100%', borderRadius: 12, height: Math.max(4, (w.v / wmax) * 105), background: w.current ? 'var(--lime)' : 'var(--mauve)' }} />
                  <span className="tiny b8 muted" style={{ whiteSpace: 'nowrap' }}>{w.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          {A && B && (
            <div style={{ background: 'var(--soft)', borderRadius: 26, padding: 16 }}>
              <div className="h2" style={{ fontSize: 17 }}>{A.name} vs {B.name} · bulan ini</div>
              <div className="row" style={{ justifyContent: 'space-around', margin: '10px 0 6px' }}>
                <div className="col" style={{ alignItems: 'center', gap: 4 }}><Avatar who={A.avatar} size={56} /><span className="b8">{A.name}</span></div>
                <div className="fd" style={{ fontSize: 18, color: '#8A6F9E' }}>vs</div>
                <div className="col" style={{ alignItems: 'center', gap: 4 }}><Avatar who={B.avatar} size={56} /><span className="b8">{B.name}</span></div>
              </div>
              {vs.map(([l, a, b, u]) => {
                const m = u ? 100 : Math.max(a, b, 1);
                return (
                  <div key={l} style={{ padding: '8px 0' }}>
                    <div className="row small b8" style={{ justifyContent: 'space-between' }}><span>{a}{u}</span><span className="muted2">{l}</span><span>{b}{u}</span></div>
                    <div className="row" style={{ gap: 4, marginTop: 5 }}>
                      <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end', background: 'var(--bg)', borderRadius: 5, height: 10, overflow: 'hidden' }}><div style={{ height: 10, borderRadius: 5, background: 'var(--ink)', width: (a / m) * 100 + '%' }} /></div>
                      <div style={{ flex: 1, background: 'var(--bg)', borderRadius: 5, height: 10, overflow: 'hidden' }}><div style={{ height: 10, borderRadius: 5, background: '#9CC21E', width: (b / m) * 100 + '%' }} /></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="card" style={{ borderRadius: 26, padding: 16 }}>
            <div className="h2" style={{ fontSize: 17 }}>Porsi konten per brand</div>
            <div className="row" style={{ gap: 16, marginTop: 12, alignItems: 'center' }}>
              <div style={{ position: 'relative', width: 120, height: 120, borderRadius: '50%', flex: 'none', background: donut }}>
                <div style={{ position: 'absolute', inset: 26, borderRadius: '50%', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <span className="fd" style={{ fontSize: 20 }}>{total}</span><span className="tiny b8 muted">posts</span>
                </div>
              </div>
              <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {s.perBrand.map((x) => (
                  <div key={x.b.id} className="row small b8" style={{ gap: 6 }}><span className="dot" style={{ background: x.b.ink }} /><span className="grow ell">{x.b.name}</span><span>{x.n}</span></div>
                ))}
              </div>
            </div>
          </div>

          <div className="card" style={{ borderRadius: 26, padding: 16 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="h2" style={{ fontSize: 17 }}>Konsistensi 5 minggu</span><span className="tiny b8 muted">streak {s.streak} hari</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: 6, marginTop: 12 }}>
              {s.heat.map((h) => (
                <div key={h.d} title={`${fmtShort(h.d)}: ${Math.max(0, h.n)} konten`} style={{ aspectRatio: '1', borderRadius: 8, background: h.lv < 0 ? 'transparent' : HC[h.lv], border: h.today ? '2px solid var(--ink)' : h.lv < 0 ? '1.5px dashed #EDE8F4' : '2px solid transparent' }} />
              ))}
            </div>
            <div className="row tiny b8 muted" style={{ justifyContent: 'flex-end', gap: 4, marginTop: 8 }}>sedikit{HC.map((c) => <span key={c} style={{ width: 10, height: 10, borderRadius: 3, background: c }} />)}banyak</div>
          </div>
        </div>
      </div>
    </div>
  );
}
