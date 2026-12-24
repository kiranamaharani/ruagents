import { useApp } from '../ctx';
import { Empty, Sheet } from '../components/ui';
import { brandLook } from '../lib/derive';
import { fmtShort, relDay, tsDate } from '../lib/date';

/** Tempat sampah: tugas yang dihapus disimpan 7 hari */
export default function Trash() {
  const { trash, brands, isOwner, restoreTasks, purgeTasks, close, toast } = useApp();
  const left = (iso: string) => Math.max(0, 7 - Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
  return (
    <Sheet onClose={close}>
      <div className="h1">Tempat sampah</div>
      <div className="small b8 muted" style={{ marginTop: 4 }}>Tugas yang dihapus nunggu di sini 7 hari, habis itu hilang permanen.</div>
      {trash.length > 0 && (
        <div className="row" style={{ marginTop: 12, gap: 8 }}>
          <button className="btn btn-lime grow" onClick={async () => { const n = trash.length; if (await restoreTasks(trash.map((t) => t.id))) toast(n + ' tugas dibalikin'); }}>Balikin semua</button>
          {isOwner && <button className="btn btn-ghost" style={{ color: 'var(--red)' }} onClick={async () => { const n = trash.length; if (await purgeTasks(trash.map((t) => t.id))) toast(n + ' tugas dihapus permanen'); }}>Kosongin</button>}
        </div>
      )}
      <div className="list" style={{ marginTop: 10 }}>
        {trash.length === 0 && <Empty>Tempat sampah kosong.</Empty>}
        {trash.map((t) => {
          const b = brandLook(brands, t.brand_id);
          return (
            <div key={t.id} className="row tile" style={{ background: b.bg, gap: 10 }}>
              <div className="grow">
                <div className="b8">{t.title}</div>
                <div className="tiny b8 muted2">{relDay(t.date)} · dihapus {fmtShort(tsDate(t.deleted_at!))} · sisa {left(t.deleted_at!)} hari</div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={async () => { if (await restoreTasks([t.id])) toast('Dibalikin'); }}>Balikin</button>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
