// Tes perintah "Suruh RUAGENTS" mode sederhana — biar perintah yang udah jalan nggak diam-diam rusak.
import { describe, expect, it } from 'vitest';
import { simplePlan } from '../api/_simple';

const today = '2026-12-25';
const ctx: any = {
  today, me: { name: 'Kira' }, people: [{ name: 'Kira' }, { name: 'Nofri' }],
  brands: [
    { id: 'b-joki', name: 'Joki Proyek', status: 'active', creator: 'Kira', talent: null, uploader: 'Kira' },
    { id: 'b-solv', name: 'Solvely', status: 'active', creator: 'Kira', talent: 'Nofri', uploader: 'Nofri' },
    { id: 'b-omo', name: 'Omongin ID', status: 'active', creator: 'Kira', talent: 'Nofri', uploader: 'Kira' },
    { id: 'b-yope', name: 'Yope', status: 'active', creator: 'Nofri', talent: null, uploader: 'Nofri' },
    { id: 'b-pics', name: 'Picsart', status: 'archived' }
  ],
  tasks: [
    { id: 'j1', title: 'Joki Proyek – Post 1', brand: 'Joki Proyek', date: today, status: 'todo' },
    { id: 'j2', title: 'Joki Proyek – Post 2', brand: 'Joki Proyek', date: today, status: 'todo' },
    { id: 'j3', title: 'Joki Proyek – Post 3', brand: 'Joki Proyek', date: today, status: 'in_progress' },
    { id: 's1', title: 'Solvely – Post 1', brand: 'Solvely', date: today, status: 'todo' },
    { id: 'y1', title: 'Yope – Post 1', brand: 'Yope', date: today, status: 'todo' },
    { id: 'y2', title: 'Yope – Post 2', brand: 'Yope', date: today, status: 'todo' },
    { id: 'yo', title: 'Yope – Post 1', brand: 'Yope', date: '2026-12-23', status: 'overdue' },
    { id: 'c1', title: 'Shooting collab Solvely', brand: 'Solvely', date: '2026-12-26', status: 'todo' }
  ],
  earn: { usd_rate: 18438, brands: [
    { id: 'e-pics', name: 'Picsart', amount: 907, currency: 'USD', status: 'masuk' },
    { id: 'e-kal', name: 'Kaleidly', amount: 84, currency: 'USD', status: 'masuk' },
    { id: 'e-astra', name: 'Astra AI + JobStep', amount: 1513.67, currency: 'USD', status: 'masuk' }
  ] }
};
const plan = (q: string) => simplePlan(q, ctx);
const acts = (q: string) => plan(q)?.actions || [];

describe('brand', () => {
  it('deal baru', () => {
    const a = acts('gw ke depannya ada deal sama brand Glowly, harus ngepost 2 kaki perhari sampe akhir februari, nofri yg jadi talent')[0];
    expect(a).toMatchObject({ type: 'create_brand', name: 'Glowly', schedule: 'daily', target_min: 2, talent: 'Nofri', deal_until: '2027-02-28' });
  });
  it('lepas dari board', () => expect(acts('gw udh kelar sm brand yope, apus dr board')[0]).toMatchObject({ type: 'archive_brand', brand_id: 'b-yope' }));
  it('hapus permanen cuma kalau diminta', () => expect(acts('apus joki proyek permanen')[0].type).toBe('delete_brand'));
  it('balikin arsip', () => expect(acts('picsart balik lagi')[0]).toMatchObject({ type: 'restore_brand', brand_id: 'b-pics' }));
  it('ubah target', () => expect(acts('yope jadi 3 post per hari')[0]).toMatchObject({ type: 'update_brand', brand_id: 'b-yope', target_min: 3 }));
  it('deadline', () => expect(acts('deadline yope jadi jam 22')[0]).toMatchObject({ deadline: '22:00' }));
});

describe('peran', () => {
  it('hapus talent', () => expect(acts('hapus nofri dari talent solvely')[0]).toMatchObject({ type: 'update_brand', brand_id: 'b-solv', talent: null }));
  it('set talent', () => expect(acts('nofri jadi talent omongin')[0]).toMatchObject({ talent: 'Nofri', brand_id: 'b-omo' }));
  it('dua peran', () => expect(acts('talent joki proyek nofri, yang upload gw')[0]).toMatchObject({ talent: 'Nofri', uploader: 'Kira' }));
  it('uploader nggak boleh kosong', () => expect(acts('hapus uploader yope')).toHaveLength(0));
});

describe('tugas', () => {
  it('selesai', () => expect(acts('tandain joki post 1 udah')[0]).toMatchObject({ type: 'complete_task', task_id: 'j1' }));
  it('semua hari ini', () => expect(acts('semua tugas joki hari ini udah kelar')).toHaveLength(3));
  it('pindah', () => expect(acts('pindahin yope post 2 ke besok')[0]).toMatchObject({ type: 'move_task', task_id: 'y2', date: '2026-12-26' }));
  it('tugas baru', () => expect(acts('bikin tugas meeting brand Joki besok jam 3 sore')[0]).toMatchObject({ type: 'create_task', date: '2026-12-26', due_time: '15:00', brand_id: 'b-joki' }));
  it('hapus overdue', () => expect(acts('hapus semua yg overdue')[0].type).toBe('clear_overdue'));
  it('skip', () => expect(acts('skip yope post 2')[0]).toMatchObject({ type: 'skip_task', task_id: 'y2' }));
  it('tahap approval brand', () => expect(acts('solvely post 1 dikirim ke brand')[0]).toMatchObject({ type: 'set_stage', stage: 'brand_review' }));
  it('tahap revisi', () => expect(acts('joki post 2 revisi')[0]).toMatchObject({ type: 'set_stage', stage: 'revision' }));
  it('link tiktok', () => expect(acts('link tiktok joki post 1 https://vt.tiktok.com/abc')[0]).toMatchObject({ tiktok_url: 'https://vt.tiktok.com/abc' }));
  it('reminder', () => expect(acts('ingetin nofri upload yope jam 8 malem')[0]).toMatchObject({ type: 'send_reminder', to: 'Nofri' }));
  it('ide', () => expect(acts('catat ide: POV mahasiswa begadang buat solvely')[0]).toMatchObject({ type: 'add_idea', brand_id: 'b-solv' }));
});

describe('duit', () => {
  it('dua income sekaligus', () => {
    const a = acts('picsart masuk $120, kaleidly 500rb masih pending');
    expect(a[0]).toMatchObject({ type: 'add_income', earn_id: 'e-pics', amount: 120, currency: 'USD' });
    expect(a[1]).toMatchObject({ type: 'add_income', earn_id: 'e-kal', amount: 500000, currency: 'IDR', earn_status: 'pending' });
  });
  it('desimal pakai koma', () => expect(acts('astra transfer 1,2jt')[0]).toMatchObject({ amount: 1200000 }));
  it('kurs', () => expect(acts('kurs jadi 16.500')[0]).toMatchObject({ type: 'set_rate', rate: 16500 }));
});
