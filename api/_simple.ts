// Mode sederhana (tanpa AI): ngerti pola perintah yang paling sering dipakai.
// Dipakai otomatis kalau semua model AI gagal (mis. kredit AI Gateway belum aktif).

type Ctx = {
  today?: string;
  me?: { name?: string };
  people?: { name: string }[];
  brands?: { id: string; name: string; status: string }[];
  tasks?: { id: string; title: string; brand: string; status: string }[];
};
type Act = Record<string, unknown> & { type: string };
type Plan = { reply: string; actions: Act[] };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s&.-]/g, ' ').replace(/\s+/g, ' ').trim();
const NUM: Record<string, number> = { satu: 1, sekali: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10 };
const MONTHS: Record<string, number> = { jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, jun: 6, juni: 6, jul: 7, juli: 7, agu: 8, agustus: 8, agt: 8, sep: 9, september: 9, okt: 10, oktober: 10, nov: 11, november: 11, des: 12, desember: 12 };

function findBrand(ctx: Ctx, text: string, statuses: string[]) {
  const t = ' ' + norm(text) + ' ';
  const list = (ctx.brands || []).filter((b) => statuses.includes(b.status));
  const hits = list.filter((b) => t.includes(' ' + norm(b.name) + ' ') || t.includes(' ' + norm(b.name).split(' ')[0] + ' '));
  // pilih yang namanya paling panjang cocok
  return hits.sort((a, b) => b.name.length - a.name.length);
}

function findPerson(ctx: Ctx, text: string) {
  const t = norm(text);
  return (ctx.people || []).find((p) => new RegExp('\\b' + norm(p.name) + '\\b').test(t))?.name;
}

function parseCount(t: string): { min: number; max: number } | null {
  const m = t.match(/(\d+)\s*(?:-|–|sampai|sampe|s\/d|atau)\s*(\d+)\s*(?:x|kali|kaki|post|posting|konten|video)/) ;
  if (m) return { min: +m[1], max: +m[2] };
  const n = t.match(/(\d+|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*(?:x|kali|kaki|post|posting|postingan|konten|video|feed|reels?)\b/);
  if (n) { const v = NUM[n[1]] ?? +n[1]; return { min: v, max: v }; }
  if (/\bsekali\b/.test(t)) return { min: 1, max: 1 };
  return null;
}

function parseUntil(t: string, today: string): string | null {
  const y = +today.slice(0, 4), mNow = +today.slice(5, 7);
  const d = t.match(/(?:sampai|sampe|hingga|s\/d|until)\s*(?:tanggal\s*)?(\d{1,2})?\s*(?:akhir\s*)?([a-z]+)?/);
  if (!d) return null;
  const monthWord = d[2] && MONTHS[d[2]] ? d[2] : null;
  const akhir = /akhir/.test(t.slice(d.index || 0, (d.index || 0) + 40));
  if (!monthWord) return null;
  const mo = MONTHS[monthWord];
  const yr = mo < mNow ? y + 1 : y;
  const last = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
  const day = d[1] && !akhir ? Math.min(+d[1], last) : last;
  return `${yr}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function guessNewBrandName(text: string): string | null {
  const m = text.match(/brand\s+([A-Za-z0-9&.'\- ]+?)(?=\s*(?:,|\.|$|\bharus\b|\bwajib\b|\btarget\b|\bnge?post\b|\bupload\b|\bsehari\b|\bper\b|\btiap\b|\bseminggu\b|\b\d))/i)
    || text.match(/(?:deal|kerja ?sama|collab|kolab)\s+(?:sama|sm|dengan|dgn|ama|bareng)\s+([A-Za-z0-9&.'\- ]+?)(?=\s*(?:,|\.|$|\bharus\b|\bwajib\b|\btarget\b|\bnge?post\b|\bupload\b|\bsehari\b|\bper\b|\btiap\b|\bseminggu\b|\b\d))/i);
  if (!m) return null;
  const name = m[1].replace(/^(brand|sama|sm)\s+/i, '').trim();
  return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()) : null;
}

export function simplePlan(text: string, ctx: Ctx): Plan | null {
  const t = norm(text);
  const today = ctx.today || new Date().toISOString().slice(0, 10);

  // 0) Bersihin overdue
  if (/(overdue|telat|ketinggalan|lewat deadline)/.test(t) && /(hapus|apus|bersih|buang|clear|delete|ilangin)/.test(t)) {
    const b = findBrand(ctx, text, ['active', 'archived'])[0];
    const n = (ctx.tasks || []).filter((x) => x.status === 'overdue' && (!b || x.brand === b.name)).length;
    return { reply: n ? `Oke, ${n} tugas overdue${b ? ' ' + b.name : ''} bakal aku hapus.` : 'Nggak ada tugas overdue, aman!', actions: n ? [{ type: 'clear_overdue', ...(b ? { brand_id: b.id } : {}) }] : [] };
  }

  // 1) Lepas / selesai sama brand
  if (/(kelar|selesai|putus|udahan|berhenti|stop|apus|hapus|lepas|buang|keluarin|arsip)/.test(t) && !/(tugas|task|post \d)/.test(t)) {
    const hits = findBrand(ctx, text, ['active']);
    if (hits.length) {
      const permanent = /permanen|total|sama riwayat|beserta riwayat/.test(t);
      return {
        reply: permanent ? `Oke, ${hits[0].name} bakal dihapus permanen beserta riwayatnya.` : `Oke, ${hits[0].name} aku lepas dari board. Riwayatnya tetap aman di arsip.`,
        actions: [{ type: permanent ? 'delete_brand' : 'archive_brand', brand_id: hits[0].id }]
      };
    }
  }

  // 2) Balikin brand yang diarsip
  if (/(balik|aktifin|aktifkan|restore|lanjut lagi|deal lagi)/.test(t)) {
    const hits = findBrand(ctx, text, ['archived']);
    if (hits.length) return { reply: `Siap, ${hits[0].name} aku aktifin lagi.`, actions: [{ type: 'restore_brand', brand_id: hits[0].id }] };
    const live = findBrand(ctx, text, ['active']);
    if (live.length) return { reply: `${live[0].name} masih aktif di board kok, nggak perlu dibalikin.`, actions: [] };
  }

  const count = parseCount(t);
  const weekly = /(seminggu|per ?minggu|tiap minggu|\/minggu|sepekan)/.test(t);
  const daily = /(sehari|per ?hari|perhari|tiap hari|\/hari|setiap hari)/.test(t);
  const talent = /talent|tampil|di ?kamera|muka/.test(t) ? findPerson(ctx, text.replace(/\b(gw|gue|aku|saya)\b/gi, '')) : undefined;

  // 3) Ubah target brand yang sudah ada
  const existing = findBrand(ctx, text, ['active']);
  if (existing.length && count && (weekly || daily) && !/(deal baru|brand baru)/.test(t)) {
    const a: Act = { type: 'update_brand', brand_id: existing[0].id, schedule: weekly ? 'flex' : 'daily', target_min: count.min, target_max: count.max };
    if (talent) a.talent = talent;
    return { reply: `Oke, target ${existing[0].name} jadi ${count.min === count.max ? count.min : count.min + '–' + count.max}x ${weekly ? 'per minggu' : 'per hari'}.`, actions: [a] };
  }

  // 4) Deal / brand baru
  if (/(deal|brand baru|kerja ?sama|collab|kolab|kontrak|endorse)/.test(t) || (count && (weekly || daily))) {
    const name = guessNewBrandName(text);
    if (!name) return { reply: 'Nama brand-nya apa? Coba tulis kayak: "deal sama brand Glowly, 2 post per hari".', actions: [] };
    if (!count) return { reply: `Brand ${name} mau berapa post, per hari atau per minggu?`, actions: [] };
    const me = ctx.me?.name;
    const a: Act = {
      type: 'create_brand', name, schedule: weekly ? 'flex' : 'daily', target_min: count.min, target_max: count.max,
      creator: me, uploader: me, talent: talent || null, deadline: '20:00', deal_until: parseUntil(t, today)
    };
    return { reply: `Siap, aku bikin brand ${name} dengan target ${count.min === count.max ? count.min : count.min + '–' + count.max}x ${weekly ? 'per minggu' : 'per hari'}.`, actions: [a] };
  }

  return null;
}
