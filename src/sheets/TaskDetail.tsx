import { useState } from 'react';
import { useApp } from '../ctx';
import { Sheet, StatusPill } from '../components/ui';
import { Avatar, Icon } from '../components/Art';
import TaskFields, { type Draft } from './TaskFields';
import { KIND_LABEL, KIND_ROLE, STAGES, brandLook, brandOf, effStatus, stageStatus } from '../lib/derive';
import type { Platform, Stage } from '../lib/types';

const PLATFORMS: [Platform, string][] = [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['other', 'Lainnya']];
const BRIEF: [string, string][] = [['format', 'Format'], ['cta', 'CTA'], ['hashtags', 'Hashtag'], ['mentions', 'Mention'], ['dos', 'Do'], ['donts', "Don't"], ['notes', 'Catatan']];
import { addDays, fmtLong, hm, relDay, tsHM } from '../lib/date';

export default function TaskDetail({ id }: { id: string }) {
  const { tasks, brands, profiles, reminders, me, other, isOwner, day, close, open, toggleDone, updateTask, deleteTask, restoreTasks, toast, v2 } = useApp();
  const [linkEdit, setLinkEdit] = useState<{ k: Platform; v: string } | null>(null);
  const t = tasks.find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!t) return <Sheet onClose={close}><div className="b8">Tugas tidak ditemukan.</div></Sheet>;
  const b = brandLook(brands, t.brand_id);
  const brand = brandOf(brands, t.brand_id);
  const st = effStatus(t, day);
  const rems = reminders.filter((r) => r.task_id === t.id).sort((a, c) => a.remind_at.localeCompare(c.remind_at));
  const person = (pid: string | null) => profiles.find((p) => p.id === pid);
  const canDelete = isOwner || (t.is_custom && t.created_by === me!.id);
  const src = t.is_custom ? 'Custom' : brand?.schedule === 'daily' ? 'Auto · harian' : 'Kuota mingguan';

  const startEdit = () => {
    setDraft({ brand_id: t.brand_id, title: t.title, date: t.date, due_date: t.due_date, due_time: hm(t.due_time), shoot_time: t.shoot_time ? hm(t.shoot_time) : null, creator_id: t.creator_id, talent_id: t.talent_id, uploader_id: t.uploader_id, status: t.status, notes: t.notes, drive_url: t.drive_url, reference_url: t.reference_url, published_url: t.published_url });
    setEdit(true);
  };
  const save = async () => {
    if (!draft) return;
    setBusy(true);
    const patch: any = {};
    (Object.keys(draft) as (keyof Draft)[]).forEach((k) => {
      const cur = k === 'due_time' || k === 'shoot_time' ? (t[k] ? hm(t[k] as string) : null) : t[k];
      if (draft[k] !== cur) patch[k] = draft[k];
    });
    if (Object.keys(patch).length && (await updateTask(t.id, patch))) toast('Tersimpan');
    setBusy(false); setEdit(false);
  };
  const setStage = async (k: Stage) => {
    const next = t.stage === k ? null : k;
    const patch: any = { stage: next, status: stageStatus(next) };
    if (next === 'revision' && t.stage !== 'revision') patch.revisions = (t.revisions || 0) + 1;
    await updateTask(t.id, patch);
  };
  const saveLink = async () => {
    if (!linkEdit) return;
    const links = { ...(t.links || {}), [linkEdit.k]: linkEdit.v.trim() };
    if (!linkEdit.v.trim()) delete (links as any)[linkEdit.k];
    if (await updateTask(t.id, { links })) toast('Link tersimpan');
    setLinkEdit(null);
  };
  const brief = BRIEF.filter(([k]) => (brand?.brief as any)?.[k]?.trim());
  const byPerson = Array.from(new Set(rems.map((r) => r.person_id)));
  const linkRow = (label: string, url: string) => (
    <div className="row card" style={{ padding: '10px 12px', borderRadius: 16 }}>
      <Icon name="link" size={16} color="#6E6384" />
      <span className="small b8 muted none" style={{ width: 96 }}>{label}</span>
      {url ? <a className="grow ell b8" href={/^https?:\/\//.test(url) ? url : 'https://' + url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '')}</a>
        : <button className="link-btn grow b8 muted" onClick={startEdit}>+ Tambah link</button>}
    </div>
  );

  return (
    <Sheet onClose={close}>
      <div style={{ borderRadius: 24, padding: 16, background: st === 'overdue' ? '#FFF0F0' : b.bg }}>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="pill" style={{ background: 'var(--bg)', fontSize: 12 }}><span className="dot" style={{ background: b.ink }} />{b.name}</span>
          <StatusPill s={st} />
          <span className="pill" style={{ background: 'var(--bg)', fontSize: 12, fontWeight: 700 }}>{src}</span>
        </div>
        <div className="fd" style={{ fontSize: 22, marginTop: 10, lineHeight: 1.15 }}>{t.title}</div>
        <div className="small b8 muted2" style={{ marginTop: 4 }}>{fmtLong(t.date)} · deadline {relDay(t.due_date).toLowerCase()} {hm(t.due_time)}</div>
      </div>

      {!edit && (
        <>
          {v2 && t.status !== 'skipped' && (
            <div className="card" style={{ marginTop: 10, borderRadius: 18, padding: 12 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="tiny b8 muted">TAHAPAN KONTEN</div>
                {(t.revisions || 0) > 0 && <span className="pill" style={{ background: '#FBEFB8', color: '#7A5A00' }}>Revisi {t.revisions}x</span>}
              </div>
              <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                {STAGES.map((x, i) => {
                  const on = t.stage === x.k;
                  const past = t.stage ? STAGES.findIndex((y) => y.k === t.stage) > i : false;
                  return (
                    <button key={x.k} className="pill" onClick={() => setStage(x.k)} aria-pressed={on}
                      style={{ border: on ? '2px solid var(--ink)' : '1.5px solid var(--line)', background: on ? 'var(--lime)' : past ? 'var(--lime-soft)' : '#fff', fontSize: 12, padding: '6px 10px', cursor: 'pointer' }}>
                      {past ? '✓ ' : ''}{x.l}
                    </button>
                  );
                })}
              </div>
              <div className="tiny b8 muted" style={{ marginTop: 6 }}>Tap tahap yang lagi jalan. Masuk "Revisi" otomatis nambah hitungan revisi.</div>
            </div>
          )}
          {brief.length > 0 && (
            <div style={{ marginTop: 8, borderRadius: 18, padding: 12, background: b.bg }}>
              <div className="tiny b8" style={{ color: b.ink }}>BRIEF {b.name.toUpperCase()}</div>
              <div className="col" style={{ gap: 4, marginTop: 6 }}>
                {brief.map(([k, l]) => <div key={k} className="small" style={{ fontWeight: 700 }}><b>{l}:</b> {(brand!.brief as any)[k]}</div>)}
              </div>
            </div>
          )}
          <div className="cols3" style={{ marginTop: 10, gap: 8 }}>
            {([['Creator', t.creator_id], ['Talent', t.talent_id], ['Uploader', t.uploader_id]] as const).map(([r, pid]) => {
              const p = person(pid);
              return (
                <div key={r} className="card col" style={{ alignItems: 'center', gap: 4, padding: '10px 6px', borderRadius: 18 }}>
                  {p ? <Avatar who={p.avatar} size={36} /> : <span style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--soft2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#8A7F9C' }}>–</span>}
                  <span className="tiny b8 muted">{r}</span>
                  <span className="b8" style={{ fontSize: 13 }}>{p?.name || '—'}</span>
                </div>
              );
            })}
          </div>
          <div className="card" style={{ marginTop: 8, borderRadius: 18, padding: 12 }}>
            <div className="tiny b8 muted">CATATAN</div>
            <div style={{ fontWeight: 600, marginTop: 2, whiteSpace: 'pre-wrap' }}>{t.notes || 'Belum ada catatan.'}</div>
          </div>
          <div className="list" style={{ marginTop: 8, gap: 6 }}>
            {linkRow('Google Drive', t.drive_url)}
            {linkRow('Referensi', t.reference_url)}
            {!v2 && linkRow('Published', t.published_url)}
          </div>
          {v2 && (
            <div className="card" style={{ marginTop: 8, borderRadius: 18, padding: 12 }}>
              <div className="tiny b8 muted">LINK POSTINGAN</div>
              {t.published_url && !t.links?.instagram && !t.links?.tiktok && <div className="small b8 ell" style={{ marginTop: 6 }}>{t.published_url}</div>}
              <div className="col" style={{ gap: 6, marginTop: 6 }}>
                {PLATFORMS.map(([k, l]) => {
                  const url = t.links?.[k] || '';
                  if (linkEdit?.k === k) return (
                    <div key={k} className="row" style={{ gap: 6 }}>
                      <input className="input grow" autoFocus placeholder={'Link ' + l} value={linkEdit.v} onChange={(e) => setLinkEdit({ k, v: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && saveLink()} />
                      <button className="btn btn-lime btn-sm" onClick={saveLink}>Simpan</button>
                    </div>
                  );
                  return (
                    <div key={k} className="row" style={{ gap: 8 }}>
                      <span className="small b8 none" style={{ width: 80 }}>{l}</span>
                      {url ? <a className="grow ell b8 small" href={/^https?:\/\//.test(url) ? url : 'https://' + url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '')}</a> : <span className="grow small muted b8">—</span>}
                      <button className="link-btn small b8" onClick={() => setLinkEdit({ k, v: url })}>{url ? 'Ubah' : '+ Link'}</button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {rems.length > 0 && (
            <div style={{ background: 'var(--soft)', borderRadius: 18, padding: 12, marginTop: 8 }}>
              <div className="tiny b8" style={{ color: '#7A3A66' }}>TIMELINE OTOMATIS</div>
              {byPerson.map((pid) => (
                <div key={pid} style={{ marginTop: 6 }}>
                  <div className="tiny b8 muted2">{person(pid)?.name}</div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                    {rems.filter((r) => r.person_id === pid).map((r) => <span key={r.id} title={KIND_ROLE[r.kind]} className="pill" style={{ background: 'var(--bg)', fontSize: 12, padding: '4px 10px', textDecoration: r.done ? 'line-through' : 'none' }}>{tsHM(r.remind_at)} · {KIND_LABEL[r.kind]}</span>)}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="row" style={{ marginTop: 12, gap: 8 }}>
            <button className="btn btn-ink grow" style={{ height: 50, borderRadius: 16 }} onClick={() => (t.status === 'skipped' ? updateTask(t.id, { status: 'todo' }) : toggleDone(t))}>{t.status === 'done' ? 'Batal selesai' : t.status === 'skipped' ? 'Batal skip' : 'Tandai selesai'}</button>
            <button className="btn btn-ghost" style={{ height: 50, borderRadius: 16 }} onClick={startEdit}><Icon name="edit" size={16} />Edit</button>
          </div>
          <div className="row wrap" style={{ marginTop: 8, gap: 8 }}>
            {t.date !== day && <button className="btn btn-ghost btn-sm grow" onClick={() => updateTask(t.id, { date: day, ...(t.due_date < day ? { due_date: day } : {}) })}>Pindah ke hari ini</button>}
            <button className="btn btn-ghost btn-sm grow" onClick={() => { const d = addDays(t.date < day ? day : t.date, 1); updateTask(t.id, { date: d, ...(t.due_date < d ? { due_date: d } : {}) }); close(); toast('Dipindah ke ' + relDay(d).toLowerCase()); }}>Pindah ke besok</button>
            {v2 && t.status !== 'done' && t.status !== 'skipped' && <button className="btn btn-ghost btn-sm grow" onClick={async () => { if (await updateTask(t.id, { status: 'skipped' })) { close(); toast('Di-skip', () => updateTask(t.id, { status: 'todo' })); } }}>Skip</button>}
          </div>
          {other && (
            <button className="btn btn-lime btn-block" style={{ marginTop: 8 }} onClick={() => open({ kind: 'remind', taskId: t.id })}><Icon name="send" size={16} stroke={2.4} />Kirim reminder ke {other.name}</button>
          )}
          {canDelete && (confirmDel ? (
            <div style={{ marginTop: 10, background: '#FFF0F0', borderRadius: 16, padding: 12 }}>
              <div className="small b8" style={{ color: '#7A1D22' }}>{v2 ? 'Hapus tugas ini? Masuk tempat sampah 7 hari, bisa dibalikin.' : 'Hapus tugas ini permanen?'}{!t.is_custom ? ' Tugas otomatis yang dihapus tidak akan dibuat ulang untuk tanggal ini.' : ''}</div>
              <div className="row" style={{ marginTop: 8, gap: 6 }}>
                <button className="btn btn-ghost btn-sm grow" onClick={() => setConfirmDel(false)}>Batal</button>
                <button className="btn btn-red btn-sm grow" onClick={async () => { if (await deleteTask(t.id)) { close(); toast('Tugas dihapus', v2 ? () => restoreTasks([t.id]) : undefined); } }}>Hapus</button>
              </div>
            </div>
          ) : (
            <button className="link-btn small b8" style={{ color: 'var(--red)', marginTop: 12 }} onClick={() => setConfirmDel(true)}>Hapus tugas</button>
          ))}
        </>
      )}

      {edit && draft && (
        <div style={{ marginTop: 12 }}>
          <TaskFields d={draft} set={(p) => setDraft({ ...draft, ...p })} />
          <div className="row" style={{ marginTop: 14, gap: 8 }}>
            <button className="btn btn-ghost grow" style={{ height: 50, borderRadius: 16 }} onClick={() => setEdit(false)}>Batal</button>
            <button className="btn btn-lime grow" style={{ height: 50, borderRadius: 16 }} disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
