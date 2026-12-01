import { useState } from 'react';
import { useApp } from '../ctx';
import { Sheet } from '../components/ui';
import TaskFields, { type Draft } from './TaskFields';

export default function TaskNew({ date }: { date?: string }) {
  const { me, other, day, close, createTask, toast, open } = useApp();
  const d0 = date || day;
  const [d, setD] = useState<Draft>({
    brand_id: null, title: '', date: d0, due_date: d0, due_time: '20:00', shoot_time: null,
    creator_id: me!.id, talent_id: null, uploader_id: me!.id, status: 'todo', notes: '', drive_url: '', reference_url: '', published_url: ''
  });
  const [busy, setBusy] = useState(false);
  const talent = d.talent_id && d.talent_id === other?.id ? other : d.talent_id === me!.id ? me : null;

  const save = async () => {
    if (!d.title.trim()) { toast('Isi judul tugasnya dulu ya'); return; }
    setBusy(true);
    const t = await createTask({ ...d, title: d.title.trim(), is_custom: true });
    setBusy(false);
    if (t) { toast('Tugas dibuat'); open({ kind: 'detail', id: t.id }); }
  };

  return (
    <Sheet onClose={close}>
      <div className="fd" style={{ fontSize: 22 }}>Tugas custom</div>
      <div className="small b8 muted" style={{ marginBottom: 12 }}>Di luar target posting rutin — collab, revisi, bonus konten, apa aja.</div>
      <TaskFields d={d} set={(p) => setD({ ...d, ...p })} withBrand />
      <div className="tile small b8" style={{ marginTop: 12, background: talent ? 'var(--soft)' : 'var(--soft2)' }}>
        {talent
          ? `${talent.name} jadi talent → reminder Warm-up & Shooting${d.uploader_id === talent.id ? ' + Upload' : ''} otomatis muncul di HP-nya. Produksi tetap di creator.`
          : 'Tanpa talent — nggak ada reminder talent.'}
      </div>
      <button className="btn btn-lime btn-block" style={{ marginTop: 12 }} disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : 'Buat tugas'}</button>
    </Sheet>
  );
}
