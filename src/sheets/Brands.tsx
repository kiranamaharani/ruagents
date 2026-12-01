import { useState } from 'react';
import { useApp } from '../ctx';
import { Sheet } from '../components/ui';
import { Icon, TagBuddy } from '../components/Art';
import { initials, scheduleLabel, weekQuota } from '../lib/derive';
import { fmtShort } from '../lib/date';

export default function Brands() {
  const { brands, tasks, profiles, isOwner, day, close, open, setBrandStatus, toast } = useApp();
  const [confirm, setConfirm] = useState<string | null>(null);
  const active = brands.filter((b) => b.status === 'active');
  const arch = brands.filter((b) => b.status === 'archived');
  const name = (id: string | null) => profiles.find((p) => p.id === id)?.name;

  return (
    <Sheet onClose={close}>
      <div className="row" style={{ gap: 12 }}>
        <TagBuddy />
        <div className="grow">
          <div className="fd" style={{ fontSize: 22, lineHeight: 1.1 }}>{isOwner ? 'Kelola brand' : 'Brand'}</div>
          <div className="small b8 muted">{active.length} aktif · {arch.length} diarsip</div>
        </div>
      </div>
      {isOwner && (
        <button className="btn btn-block" style={{ marginTop: 12, border: '2px dashed var(--ink)', background: 'var(--lime-soft)' }} onClick={() => open({ kind: 'brandForm' })}>
          <Icon name="plus" size={16} stroke={2.6} />Tambah brand / deal baru
        </button>
      )}

      <span className="label" style={{ marginTop: 16 }}>AKTIF · {active.length}</span>
      <div className="list">
        {active.map((b) => {
          const q = weekQuota(b, tasks, day);
          return (
            <div key={b.id} style={{ borderRadius: 20, padding: '10px 12px', background: b.bg }}>
              <div className="row">
                <span className="badge-init" style={{ width: 38, height: 38, borderRadius: 13, color: b.ink }}>{initials(b.name)}</span>
                <button className="link-btn grow" onClick={() => isOwner && open({ kind: 'brandForm', id: b.id })}>
                  <div className="b8">{b.name}</div>
                  <div className="small b8 muted2">{scheduleLabel(b)} · {q.done}/{q.label} minggu ini</div>
                  <div className="tiny b8 muted2">Creator {name(b.default_creator) || '—'}{b.default_talent ? ' · Talent ' + name(b.default_talent) : ''} · Upload {name(b.default_uploader) || '—'}{b.deal_until ? ' · Deal s/d ' + fmtShort(b.deal_until) : ''}</div>
                </button>
                {isOwner && <button className="btn btn-sm" style={{ background: 'var(--bg)', borderRadius: 999 }} onClick={() => setConfirm(b.id + ':archive')}>Lepas</button>}
              </div>
              {confirm === b.id + ':archive' && (
                <div style={{ marginTop: 10, background: 'var(--bg)', borderRadius: 16, padding: '10px 12px' }}>
                  <div className="small b8">Lepas {b.name}? Tugas baru berhenti dibuat. Tugas yang masih jalan, riwayat &amp; statistik tetap aman.</div>
                  <div className="row" style={{ marginTop: 8, gap: 6 }}>
                    <button className="btn btn-ghost btn-sm grow" onClick={() => setConfirm(null)}>Batal</button>
                    <button className="btn btn-ink btn-sm grow" onClick={async () => { if (await setBrandStatus(b.id, 'archived')) toast(b.name + ' dilepas'); setConfirm(null); }}>Ya, lepas</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <span className="label" style={{ marginTop: 16 }}>DEAL SELESAI (ARSIP) · {arch.length}</span>
      <div className="list">
        {arch.map((b) => (
          <div key={b.id} style={{ borderRadius: 20, padding: '10px 12px', background: 'var(--soft2)' }}>
            <div className="row">
              <span className="badge-init" style={{ width: 38, height: 38, borderRadius: 13, color: '#8A7F9C' }}>{initials(b.name)}</span>
              <div className="grow"><div className="b8 muted2">{b.name}</div><div className="small b8 muted">Diarsip · riwayat tersimpan</div></div>
              {isOwner && <button className="btn btn-lime btn-sm" style={{ borderRadius: 999 }} onClick={async () => { if (await setBrandStatus(b.id, 'active')) toast(b.name + ' aktif lagi'); }}>Aktifkan</button>}
              {isOwner && <button className="icon-btn" style={{ width: 36, height: 36, borderRadius: '50%', background: '#fff', color: 'var(--red)' }} aria-label={'Hapus permanen ' + b.name} onClick={() => setConfirm(b.id + ':delete')}><Icon name="trash" size={15} /></button>}
            </div>
            {confirm === b.id + ':delete' && (
              <div style={{ marginTop: 10, background: '#FFF0F0', borderRadius: 16, padding: '10px 12px' }}>
                <div className="small b8" style={{ color: '#7A1D22' }}>Hapus {b.name} permanen? Semua tugas &amp; riwayatnya ikut hilang dari statistik. Ini nggak bisa dibatalin.</div>
                <div className="row" style={{ marginTop: 8, gap: 6 }}>
                  <button className="btn btn-ghost btn-sm grow" onClick={() => setConfirm(null)}>Batal</button>
                  <button className="btn btn-red btn-sm grow" onClick={async () => { if (await setBrandStatus(b.id, 'deleted')) toast(b.name + ' dihapus'); setConfirm(null); }}>Hapus</button>
                </div>
              </div>
            )}
          </div>
        ))}
        {arch.length === 0 && <div className="small b8 muted">Belum ada deal yang dilepas.</div>}
      </div>
    </Sheet>
  );
}
