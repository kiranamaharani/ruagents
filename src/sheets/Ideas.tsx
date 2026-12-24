import { useState } from 'react';
import { useApp } from '../ctx';
import { Icon } from '../components/Art';
import { Empty, Sheet } from '../components/ui';
import { brandLook } from '../lib/derive';
import { addDays, fmtShort, hm, tsDate } from '../lib/date';

/** Bank ide: tangkap ide cepat, nanti dijadiin tugas di brand mana pun */
export default function Ideas() {
  const { ideas, brands, profiles, saveIdea, deleteIdea, createTask, close, open, toast, day, v2 } = useApp();
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [when, setWhen] = useState(addDays(day, 1));
  const [show, setShow] = useState<'open' | 'used'>('open');
  const active = brands.filter((b) => b.status === 'active');
  const list = ideas.filter((i) => (show === 'open' ? !i.used_task_id : i.used_task_id));

  if (!v2) return <Sheet onClose={close}><div className="h1">Bank ide</div><div className="small b8 muted" style={{ marginTop: 6 }}>Butuh update database v2 dulu (lihat README).</div></Sheet>;

  const add = async () => {
    if (!title.trim()) return;
    if (await saveIdea({ title: title.trim(), brand_id: brand || null })) { setTitle(''); toast('Ide dicatat'); }
  };
  const toTask = async (id: string) => {
    const i = ideas.find((x) => x.id === id)!;
    const b = brands.find((x) => x.id === (i.brand_id || brand));
    const t = await createTask({ title: i.title, brand_id: b?.id || null, date: when, due_date: when, due_time: b ? hm(b.default_deadline) : '20:00', creator_id: b?.default_creator, talent_id: b?.default_talent, uploader_id: b?.default_uploader, shoot_time: b?.default_talent ? b.default_shoot : null, notes: i.notes, is_custom: true, status: 'todo' });
    if (t) { await saveIdea({ used_task_id: t.id }, i.id); setPick(null); toast('Jadi tugas ' + fmtShort(when)); open({ kind: 'detail', id: t.id }); }
  };

  return (
    <Sheet onClose={close}>
      <div className="row"><Icon name="bulb" size={24} /><div className="h1 grow">Bank ide</div></div>
      <div className="small b8 muted" style={{ marginTop: 4 }}>Catat ide konten kapan aja. Bisa juga lewat Suruh RUAGENTS: “catat ide: …”.</div>
      <div className="card" style={{ marginTop: 12, padding: 12 }}>
        <textarea className="input" rows={2} placeholder="Ide konten…" value={title} onChange={(e) => setTitle(e.target.value)} style={{ resize: 'none', minHeight: 64, paddingTop: 10 }} />
        <div className="row" style={{ marginTop: 8, gap: 8 }}>
          <select className="input grow" value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">Belum ada brand</option>
            {active.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button className="btn btn-lime" disabled={!title.trim()} onClick={add}>Catat</button>
        </div>
      </div>
      <div className="seg" style={{ marginTop: 12 }}>
        <button className={show === 'open' ? 'on' : ''} onClick={() => setShow('open')}>Ide ({ideas.filter((i) => !i.used_task_id).length})</button>
        <button className={show === 'used' ? 'on' : ''} onClick={() => setShow('used')}>Udah jadi tugas</button>
      </div>
      <div className="list" style={{ marginTop: 10 }}>
        {list.length === 0 && <Empty>{show === 'open' ? 'Belum ada ide. Tulis yang kepikiran!' : 'Belum ada ide yang dipakai.'}</Empty>}
        {list.map((i) => {
          const b = i.brand_id ? brandLook(brands, i.brand_id) : null;
          const who = profiles.find((p) => p.id === i.created_by);
          return (
            <div key={i.id} className="tile" style={{ background: b?.bg || 'var(--soft2)' }}>
              <div className="b8" style={{ whiteSpace: 'pre-wrap' }}>{i.title}</div>
              <div className="tiny b8 muted2" style={{ marginTop: 4 }}>{b ? b.name + ' · ' : ''}{who?.name || ''} · {fmtShort(tsDate(i.created_at))}</div>
              {show === 'open' && (pick === i.id ? (
                <div className="row" style={{ marginTop: 8, gap: 6 }}>
                  <input type="date" className="input grow" value={when} min={day} onChange={(e) => setWhen(e.target.value)} />
                  {!i.brand_id && <select className="input" style={{ width: 120 }} value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">Internal</option>{active.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
                  <button className="btn btn-ink btn-sm" onClick={() => toTask(i.id)}>Jadiin</button>
                </div>
              ) : (
                <div className="row" style={{ marginTop: 8, gap: 6 }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPick(i.id)}>Jadiin tugas</button>
                  <button className="link-btn small b8" style={{ color: 'var(--red)', marginLeft: 'auto' }} onClick={async () => { if (await deleteIdea(i.id)) toast('Ide dihapus', () => saveIdea({ title: i.title, notes: i.notes, brand_id: i.brand_id })); }}>Hapus</button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
