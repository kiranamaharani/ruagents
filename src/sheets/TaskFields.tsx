import { useApp } from '../ctx';
import type { Task } from '../lib/types';

export type Draft = Pick<Task, 'brand_id' | 'title' | 'date' | 'due_date' | 'due_time' | 'shoot_time' | 'creator_id' | 'talent_id' | 'uploader_id' | 'status' | 'notes' | 'drive_url' | 'reference_url' | 'published_url'>;

export default function TaskFields({ d, set, withBrand }: { d: Draft; set: (p: Partial<Draft>) => void; withBrand?: boolean }) {
  const { brands, profiles } = useApp();
  const person = (key: 'creator_id' | 'talent_id' | 'uploader_id', label: string, optional = false) => (
    <label className="label" style={{ margin: 0 }}>{label}
      <select className="input" style={{ marginTop: 6 }} value={d[key] || ''} onChange={(e) => set({ [key]: e.target.value || null } as any)}>
        {optional && <option value="">Tidak ada</option>}
        {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  );
  return (
    <div className="col" style={{ gap: 12 }}>
      {withBrand && (
        <>
          <label className="label" style={{ margin: 0 }}>Judul tugas
            <input className="input" style={{ marginTop: 6 }} value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="mis. Solvely – Video bonus" />
          </label>
          <label className="label" style={{ margin: 0 }}>Brand
            <select className="input" style={{ marginTop: 6 }} value={d.brand_id || ''} onChange={(e) => {
              const b = brands.find((x) => x.id === e.target.value);
              set({ brand_id: e.target.value || null, ...(b ? { creator_id: b.default_creator, talent_id: b.default_talent, uploader_id: b.default_uploader, due_time: b.default_deadline, shoot_time: b.default_shoot } : {}) });
            }}>
              <option value="">Tanpa brand (internal)</option>
              {brands.filter((b) => b.status === 'active').map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        </>
      )}
      <div className="cols2">
        <label className="label" style={{ margin: 0 }}>Tanggal
          <input className="input" type="date" style={{ marginTop: 6 }} value={d.date} onChange={(e) => set({ date: e.target.value, ...(d.due_date < e.target.value ? { due_date: e.target.value } : {}) })} />
        </label>
        <label className="label" style={{ margin: 0 }}>Status
          <select className="input" style={{ marginTop: 6 }} value={d.status} onChange={(e) => set({ status: e.target.value as Task['status'] })}>
            <option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="ready">Ready</option><option value="done">Done</option>
          </select>
        </label>
        <label className="label" style={{ margin: 0 }}>Deadline (tanggal)
          <input className="input" type="date" style={{ marginTop: 6 }} min={d.date} value={d.due_date} onChange={(e) => set({ due_date: e.target.value })} />
        </label>
        <label className="label" style={{ margin: 0 }}>Deadline (jam)
          <input className="input" type="time" style={{ marginTop: 6 }} value={(d.due_time || '').slice(0, 5)} onChange={(e) => set({ due_time: e.target.value })} />
        </label>
        {person('creator_id', 'Creator')}
        {person('talent_id', 'Talent (opsional)', true)}
        {person('uploader_id', 'Uploader')}
        {d.talent_id ? (
          <label className="label" style={{ margin: 0 }}>Jam shooting
            <input className="input" type="time" style={{ marginTop: 6 }} value={(d.shoot_time || '').slice(0, 5)} onChange={(e) => set({ shoot_time: e.target.value || null })} />
          </label>
        ) : <div />}
      </div>
      <label className="label" style={{ margin: 0 }}>Catatan
        <textarea className="input" rows={2} style={{ marginTop: 6 }} value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Script, angle, props…" />
      </label>
      {([['drive_url', 'Link Google Drive'], ['reference_url', 'Link referensi'], ['published_url', 'Link konten published']] as const).map(([k, l]) => (
        <label key={k} className="label" style={{ margin: 0 }}>{l}
          <input className="input" type="url" inputMode="url" style={{ marginTop: 6, fontSize: 14 }} value={d[k]} onChange={(e) => set({ [k]: e.target.value } as any)} placeholder="https://…" />
        </label>
      ))}
    </div>
  );
}
