import { useState } from 'react';
import { useApp } from '../ctx';
import { Chips, Sheet, Stepper, Switch } from '../components/ui';
import { COLORS, initials, scheduleLabel } from '../lib/derive';
import { hm } from '../lib/date';
import type { Brand, BrandBrief, Schedule } from '../lib/types';

const BRIEF_FIELDS: [keyof BrandBrief, string, string][] = [
  ['format', 'Format', 'Reels 9:16, 30–45 detik'], ['cta', 'CTA', 'Download app, link di bio'], ['hashtags', 'Hashtag', '#ad #brandname'],
  ['mentions', 'Mention / tag', '@brand'], ['dos', 'Do', 'Sebut fitur X di 5 detik pertama'], ['donts', "Don't", 'Jangan sebut kompetitor'], ['notes', 'Catatan lain', '']
];

export default function BrandForm({ id }: { id?: string }) {
  const { brands, profiles, me, other, open, close, saveBrand, toast, v2 } = useApp();
  const existing = id ? brands.find((b) => b.id === id) : undefined;
  const [f, setF] = useState({
    name: existing?.name || '',
    ink: existing?.ink || COLORS[8][0],
    bg: existing?.bg || COLORS[8][1],
    schedule: (existing?.schedule || 'daily') as Schedule,
    target_min: existing?.target_min || 1,
    target_max: existing?.target_max || 1,
    default_creator: existing ? existing.default_creator : me!.id,
    default_talent: existing ? existing.default_talent : null,
    default_uploader: existing ? existing.default_uploader : me!.id,
    default_deadline: hm(existing?.default_deadline) || '20:00',
    default_shoot: existing?.default_shoot ? hm(existing.default_shoot) : '10:00',
    deal_until: existing?.deal_until || ''
  });
  const [brief, setBrief] = useState<BrandBrief>(existing?.brief || {});
  const [skip, setSkip] = useState<boolean>(existing?.skip_missed ?? true);
  const [showBrief, setShowBrief] = useState(Object.values(existing?.brief || {}).some((x) => x));
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const max = Math.max(f.target_min, f.target_max);
  const people = profiles.map((p) => ({ v: p.id, l: p.name }));
  const talentP = profiles.find((p) => p.id === f.default_talent);

  const save = async () => {
    if (!f.name.trim()) { toast('Isi nama brand dulu ya'); return; }
    setBusy(true);
    const payload: Partial<Brand> = {
      ...f, name: f.name.trim(), target_max: max, deal_until: f.deal_until || null,
      default_shoot: f.default_talent ? f.default_shoot || null : null,
      ...(existing ? {} : { sort: brands.length + 1 }),
      ...(v2 ? { brief, skip_missed: skip } : {})
    };
    const b = await saveBrand(payload, id);
    setBusy(false);
    if (b) { toast(existing ? 'Brand diperbarui' : `${b.name} ditambah · tugas hari ini dibuat otomatis`); open({ kind: 'brands' }); }
  };

  const unit = f.schedule === 'daily' ? 'post / hari' : 'post / minggu';
  const preview = (f.schedule === 'daily'
    ? `Tiap jam 00:00 otomatis bikin ${f.target_min} tugas (${f.name.trim() || 'Brand'} – Post 1${f.target_min > 1 ? ' … Post ' + f.target_min : ''})${max > f.target_min ? ', sisanya opsional (tambah manual).' : '.'}`
    : `Tiap Senin bikin ${f.target_min} tugas, disebar dalam seminggu & deadline Minggu — boleh dikerjakan hari apa aja.`)
    + (talentP ? ` Timeline otomatis: Draft & Edit buat ${profiles.find((p) => p.id === f.default_creator)?.name || 'creator'}, Warm-up & Shooting buat ${talentP.name}, Upload buat ${profiles.find((p) => p.id === f.default_uploader)?.name || 'uploader'}.` : '');

  return (
    <Sheet onClose={close}>
      <button className="link-btn small b8 muted" onClick={() => open({ kind: 'brands' })}>‹ Kelola brand</button>
      <div className="fd" style={{ fontSize: 22, marginTop: 2 }}>{existing ? 'Edit brand' : 'Brand / deal baru'}</div>

      <div className="row" style={{ marginTop: 12, borderRadius: 22, padding: 14, background: f.bg, gap: 12 }}>
        <span className="badge-init" style={{ width: 46, height: 46, borderRadius: 16, fontSize: 17, color: f.ink }}>{initials(f.name || '?')}</span>
        <div className="grow"><div className="b8" style={{ fontSize: 16 }}>{f.name.trim() || 'Nama brand'}</div><div className="small b8 muted2">{scheduleLabel({ schedule: f.schedule, target_min: f.target_min, target_max: max })}</div></div>
        <span className="tiny b8 muted2">preview</span>
      </div>

      <label className="label">Nama brand
        <input className="input" style={{ marginTop: 6 }} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="mis. Glowly" />
      </label>

      <span className="label">Warna</span>
      <div className="row wrap" style={{ gap: 8 }}>
        {COLORS.map(([ink, bg], i) => (
          <button key={i} aria-label={'Warna ' + (i + 1)} onClick={() => set({ ink, bg })}
            style={{ width: 36, height: 36, borderRadius: '50%', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg, border: f.ink === ink ? '3px solid var(--ink)' : '2px solid var(--line)' }}>
            <span className="dot" style={{ width: 10, height: 10, background: ink }} />
          </button>
        ))}
      </div>

      <span className="label">Jadwal posting</span>
      <Chips options={[{ v: 'daily', l: 'Harian' }, { v: 'weekly', l: 'Mingguan' }, { v: 'flex', l: 'Fleksibel' }]} value={f.schedule}
        onChange={(v) => set({ schedule: v as Schedule, ...(existing ? {} : v === 'flex' ? { target_min: 3, target_max: 4 } : { target_min: 1, target_max: 1 }) })} />

      <span className="label">Target ({unit})</span>
      <div className="row" style={{ gap: 8 }}>
        <Stepper label="Min" value={f.target_min} onChange={(n) => set({ target_min: n, target_max: Math.max(n, f.target_max) })} />
        <Stepper label="Maks" value={max} min={f.target_min} onChange={(n) => set({ target_max: n })} />
      </div>

      <span className="label">Creator default</span>
      <Chips options={people} value={f.default_creator || ''} onChange={(v) => set({ default_creator: v })} />
      <span className="label">Talent default</span>
      <Chips options={[{ v: '', l: 'Tidak ada' }, ...people]} value={f.default_talent || ''} onChange={(v) => set({ default_talent: v || null })} />
      <span className="label">Uploader default</span>
      <Chips options={people} value={f.default_uploader || ''} onChange={(v) => set({ default_uploader: v })} />

      <div className="cols2">
        <label className="label">Deadline harian
          <input className="input" type="time" style={{ marginTop: 6 }} value={f.default_deadline} onChange={(e) => set({ default_deadline: e.target.value })} />
        </label>
        {f.default_talent ? (
          <label className="label">Jam shooting
            <input className="input" type="time" style={{ marginTop: 6 }} value={f.default_shoot || ''} onChange={(e) => set({ default_shoot: e.target.value })} />
          </label>
        ) : <div />}
      </div>

      <label className="label">Deal sampai (opsional)
        <input className="input" type="date" style={{ marginTop: 6 }} value={f.deal_until} onChange={(e) => set({ deal_until: e.target.value })} />
      </label>
      <div className="tiny b8 muted" style={{ marginTop: 4 }}>Lewat tanggal ini, tugas baru otomatis berhenti dibuat. Kamu dapet notif seminggu sebelumnya.</div>

      {v2 && (
        <>
          <div className="row card" style={{ marginTop: 12, padding: 12, borderRadius: 18 }}>
            <div className="grow"><div className="b8">Skip otomatis kalau kelewat</div><div className="tiny b8 muted">Tugas otomatis yang lewat deadline jadi “Skip”, nggak numpuk di Overdue. Tetap kecatat di statistik.</div></div>
            <Switch on={skip} onClick={() => setSkip(!skip)} label="Skip otomatis" />
          </div>
          <button className="link-btn b8" style={{ marginTop: 12 }} onClick={() => setShowBrief(!showBrief)}>{showBrief ? '▾' : '▸'} Brief brand {Object.values(brief).some((x) => x) ? '(terisi)' : '(opsional)'}</button>
          {showBrief && (
            <div className="col" style={{ gap: 2, marginTop: 4 }}>
              <div className="tiny b8 muted">Muncul di detail tiap tugas brand ini, jadi tim nggak perlu nanya-nanya.</div>
              {BRIEF_FIELDS.map(([k, l, ph]) => (
                <label key={k} className="label" style={{ marginTop: 8 }}>{l}
                  <input className="input" style={{ marginTop: 6 }} value={brief[k] || ''} placeholder={ph} onChange={(e) => setBrief({ ...brief, [k]: e.target.value })} />
                </label>
              ))}
            </div>
          )}
        </>
      )}

      <div className="tile small b8" style={{ marginTop: 12, background: 'var(--soft)' }}>{preview}</div>
      <button className="btn btn-lime btn-block" style={{ marginTop: 12 }} disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : existing ? 'Simpan perubahan' : 'Tambah brand'}</button>
      {!other && <div className="tiny b8 muted" style={{ marginTop: 8 }}>Akun {me!.name === 'Kira' ? 'Nofri' : 'pasangan'} belum ada — talent/uploader cuma bisa kamu dulu.</div>}
    </Sheet>
  );
}
