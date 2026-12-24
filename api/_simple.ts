// Mode sederhana (tanpa AI): ngerti perintah operasional yang paling sering dipakai.
// Dipakai otomatis kalau model AI belum aktif / gagal. Hasilnya tetap rencana yang dikonfirmasi user dulu.

type Ctx = {
  today?: string;
  me?: { name?: string };
  people?: { name: string }[];
  brands?: { id: string; name: string; status: string; talent?: string | null; creator?: string | null; uploader?: string | null }[];
  tasks?: { id: string; title: string; brand: string; date: string; status: string; creator?: string | null; talent?: string | null; uploader?: string | null }[];
  earn?: { usd_rate?: number; brands: { id: string; name: string; amount: number; currency: 'USD' | 'IDR'; status: string; owner?: string | null }[] };
};
type Act = Record<string, unknown> & { type: string };
type Plan = { reply: string; actions: Act[] };
type Task = NonNullable<Ctx['tasks']>[number];
type Brand = NonNullable<Ctx['brands']>[number];

const norm = (s: string) => ' ' + s.toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(/[^a-z0-9\s&:.-]/g, ' ').replace(/[.]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const NUM: Record<string, number> = { satu: 1, sekali: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, duabelas: 12 };
const MONTHS: Record<string, number> = { jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, jun: 6, juni: 6, jul: 7, juli: 7, agu: 8, agustus: 8, agt: 8, sep: 9, september: 9, okt: 10, oktober: 10, nov: 11, november: 11, des: 12, desember: 12 };
const HARI = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
const ME_WORDS = /\b(gw|gue|gua|aku|saya|ku|w)\b/;

const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = (iso: string) => new Date(iso + 'T00:00:00Z').getUTCDay();
const n2 = (n: number) => String(n).padStart(2, '0');
const fmt = (d: string) => `${+d.slice(8, 10)}/${+d.slice(5, 7)}`;

// ---------------- pencocokan ----------------
function findBrands(ctx: Ctx, t: string, statuses = ['active']): Brand[] {
  const list = (ctx.brands || []).filter((b) => statuses.includes(b.status));
  return list
    .filter((b) => { const n = norm(b.name).trim(); const first = n.split(' ')[0]; return t.includes(' ' + n + ' ') || (first.length >= 3 && t.includes(' ' + first + ' ')); })
    .sort((a, b) => b.name.length - a.name.length);
}
function people(ctx: Ctx, t: string): string[] {
  const out: string[] = [];
  for (const p of ctx.people || []) if (t.includes(' ' + norm(p.name).trim() + ' ')) out.push(p.name);
  if (ME_WORDS.test(t) && ctx.me?.name && !out.includes(ctx.me.name)) out.push(ctx.me.name);
  return out;
}

/** Tugas yang dimaksud: "joki post 2", "solvely 1", "yope hari ini", "semua tugas hari ini", atau judul persis */
function findTasks(ctx: Ctx, t: string, today: string, opts: { allowAll?: boolean; openOnly?: boolean } = {}): Task[] {
  const tasks = (ctx.tasks || []).filter((x) => (opts.openOnly ? x.status !== 'done' : true));
  const brands = findBrands(ctx, t, ['active', 'archived']);
  const day = parseDay(t, today);
  const num = t.match(/ (?:post|konten|tugas|task|no|nomor|#)\s?(\d{1,2}) /) || (brands.length ? t.match(new RegExp(' ' + norm(brands[0].name).trim().split(' ').pop() + ' (\\d{1,2}) ')) : null);
  // judul persis
  const exact = tasks.filter((x) => { const n = norm(x.title).trim(); return n.length > 4 && t.includes(' ' + n + ' '); });
  if (exact.length) return pickDay(exact, day?.d || today);
  if (brands.length) {
    let l = tasks.filter((x) => brands.some((b) => b.name === x.brand));
    if (num) {
      l = l.filter((x) => new RegExp('(post|konten)\\s*' + num[1] + '$', 'i').test(x.title.trim()));
      return pickDay(l, day?.d || today);
    }
    const all = / (semua|semuanya|sisanya|seluruh) /.test(t);
    if (day || all) return l.filter((x) => x.date === (day?.d || today) || (all && !day && x.status === 'overdue'));
    // satu-satunya yang masih open hari ini
    const open = l.filter((x) => x.status !== 'done' && x.date <= today);
    if (open.length === 1) return open;
    const todayOpen = open.filter((x) => x.date === today);
    return todayOpen.length ? [todayOpen.sort((a, b) => a.title.localeCompare(b.title))[0]] : [];
  }
  if (opts.allowAll && / (semua|semuanya|seluruh) (tugas|task|konten|post) /.test(t)) {
    const d = day?.d || today;
    return tasks.filter((x) => x.date === d);
  }
  // kata kunci judul tugas custom
  const words = t.split(' ').filter((w) => w.length >= 5);
  const fuzzy = tasks.filter((x) => { const n = norm(x.title); return words.filter((w) => n.includes(' ' + w + ' ')).length >= 2; });
  return fuzzy.length ? pickDay(fuzzy, day?.d || today) : [];
}
function pickDay(l: Task[], d: string): Task[] {
  if (l.length <= 1) return l;
  const onDay = l.filter((x) => x.date === d);
  if (onDay.length) return [onDay[0]];
  const open = l.filter((x) => x.status !== 'done').sort((a, b) => Math.abs(+new Date(a.date) - +new Date(d)) - Math.abs(+new Date(b.date) - +new Date(d)));
  return open.length ? [open[0]] : [l[0]];
}

// ---------------- waktu & tanggal ----------------
function parseDay(t: string, today: string): { d: string; label: string } | null {
  if (/ (hari ini|hr ini|skrg|sekarang|today) /.test(t)) return { d: today, label: 'hari ini' };
  if (/ (besok|bsk|besoknya) /.test(t)) return { d: addDays(today, 1), label: 'besok' };
  if (/ lusa /.test(t)) return { d: addDays(today, 2), label: 'lusa' };
  if (/ kemarin /.test(t)) return { d: addDays(today, -1), label: 'kemarin' };
  for (let i = 0; i < 7; i++) {
    if (t.includes(' ' + HARI[i] + ' ') && !t.includes(' ' + HARI[i] + ' ini ') && !(i === 0 && / (per|tiap|se|dalam) ?minggu /.test(t))) {
      let k = (i - dow(today) + 7) % 7; if (k === 0) k = 7;
      return { d: addDays(today, k), label: HARI[i] };
    }
  }
  const m = t.match(/ (?:tanggal|tgl) (\d{1,2})(?: ([a-z]+))? /) || t.match(/ (\d{1,2}) (jan|januari|feb|februari|mar|maret|apr|april|mei|jun|juni|jul|juli|agu|agustus|agt|sep|september|okt|oktober|nov|november|des|desember) /);
  if (m) {
    let y = +today.slice(0, 4); let mo = m[2] && MONTHS[m[2]] ? MONTHS[m[2]] : +today.slice(5, 7);
    let d = `${y}-${n2(mo)}-${n2(+m[1])}`;
    if (d < today) { if (m[2]) y++; else { mo++; if (mo > 12) { mo = 1; y++; } } d = `${y}-${n2(mo)}-${n2(+m[1])}`; }
    return { d, label: fmt(d) };
  }
  return null;
}
function parseTime(t: string): string | null {
  const m = t.match(/ (?:jam|pukul|pkl|jm) (\d{1,2})(?:[:.](\d{2}))? ?(pagi|siang|sore|malem|malam|mlm)?/) || t.match(/ (\d{1,2}):(\d{2}) ?(pagi|siang|sore|malem|malam|mlm)? /);
  if (!m) return null;
  let h = +m[1]; const mm = m[2] ? +m[2] : 0; const p = m[3];
  if (p && /sore|malem|malam|mlm/.test(p) && h < 12) h += 12;
  if (p === 'siang' && h < 6) h += 12;
  if (h > 23 || mm > 59) return null;
  return `${n2(h)}:${n2(mm)}`;
}
function minutesUntil(t: string, today: string): number | null {
  const m = t.match(/ (\d{1,3}) ?(menit|mnt|jam) (lagi|kemudian|dari sekarang) /);
  if (m) return +m[1] * (m[2] === 'jam' ? 60 : 1);
  if (/ (sekarang|skrg|now) /.test(t)) return 0;
  const hm = parseTime(t);
  if (!hm) return null;
  const now = new Date(Date.now() + 7 * 3600000); // WIB
  const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), +hm.slice(0, 2), +hm.slice(3)));
  let diff = Math.round((target.getTime() - now.getTime()) / 60000);
  const day = parseDay(t, today);
  if (day) diff += Math.round((+new Date(day.d) - +new Date(today)) / 60000);
  else if (diff < 0) diff += 1440;
  return Math.max(0, diff);
}
function parseCount(t: string): { min: number; max: number } | null {
  const m = t.match(/(\d+)\s*(?:-|–|sampai|sampe|s\/d|atau)\s*(\d+)\s*(?:x|kali|kaki|post|posting|konten|video)/);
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
  return `${yr}-${n2(mo)}-${n2(day)}`;
}
function guessNewBrandName(text: string): string | null {
  const stop = '(?=\\s*(?:,|\\.|$|\\bharus\\b|\\bwajib\\b|\\btarget\\b|\\bnge?post\\b|\\bupload\\b|\\bsehari\\b|\\bper\\b|\\btiap\\b|\\bseminggu\\b|\\bsampe\\b|\\bsampai\\b|\\b\\d))';
  const m = text.match(new RegExp('brand\\s+([A-Za-z0-9&.\'\\- ]+?)' + stop, 'i'))
    || text.match(new RegExp('(?:deal|kerja ?sama|collab|kolab|endorse)\\s+(?:sama|sm|dengan|dgn|ama|bareng)\\s+([A-Za-z0-9&.\'\\- ]+?)' + stop, 'i'));
  if (!m) return null;
  const name = m[1].replace(/^(brand|sama|sm)\s+/i, '').trim();
  return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()) : null;
}

// ---------------- peran (creator / talent / uploader) ----------------
type Role = 'creator' | 'talent' | 'uploader';
const ROLE_RE: [Role, RegExp][] = [
  ['talent', /\b(talent|talentnya|tampil|on ?cam|on ?camera|di ?kamera|model|muka)\b/],
  ['uploader', /\b(upload|uploader|uploadnya|ngupload|nge-?post|posting|yang post|yg post|ngepost)\b/],
  ['creator', /\b(creator|kreator|bikin|bikinnya|buat konten|edit|editor|ngedit|editnya|produksi|pembuat)\b/]
];
function rolesIn(t: string): Role[] { return ROLE_RE.filter(([, re]) => re.test(t)).map(([r]) => r); }
const ROLE_ID: Record<Role, string> = { creator: 'pembuat', talent: 'talent', uploader: 'uploader' };

function roleChange(ctx: Ctx, t: string, today: string): Plan | null {
  const roles = rolesIn(t);
  if (!roles.length) return null;
  const removing = /\b(hapus|apus|copot|lepas|keluarin|ilangin|cabut|gak usah|ga usah|gausah|nggak usah|tanpa|no|kosongin|batalin)\b/.test(t);
  const setting = /\b(jadi|jadiin|sebagai|yang|yg|ganti|ubah|set|pake|pakai|dipegang|pegang|oleh|sama|sm|ke)\b/.test(t) || !removing;
  const ppl = people(ctx, t);
  const taskRef = (/ (post|konten|tugas|task|no) ?\d+ /.test(t) || (ctx.tasks || []).some((x) => norm(x.title).trim().length > 4 && t.includes(' ' + norm(x.title).trim() + ' '))) && findTasks(ctx, t, today).length > 0;
  const brands = findBrands(ctx, t);
  const scopeAll = / (semua brand|semua|semuanya) /.test(t) && !brands.length;
  const targets = scopeAll ? (ctx.brands || []).filter((b) => b.status === 'active') : brands;
  const acts: Act[] = [];
  const said: string[] = [];

  if (removing && roles.includes('talent') && !roles.includes('uploader') && !roles.includes('creator')) {
    // "hapus nofri dari talent solvely" / "solvely gak usah talent"
    const who = ppl[0];
    if (taskRef) {
      for (const x of findTasks(ctx, t, today)) { acts.push({ type: 'update_task', task_id: x.id, talent: null }); said.push(x.title); }
      return acts.length ? { reply: `Oke, talent di ${said.join(', ')} aku kosongin.`, actions: acts } : null;
    }
    const list = targets.length ? targets : who ? (ctx.brands || []).filter((b) => b.status === 'active' && b.talent === who) : [];
    for (const b of list) { if (who && b.talent && b.talent !== who) continue; acts.push({ type: 'update_brand', brand_id: b.id, talent: null }); said.push(b.name); }
    if (!acts.length) return { reply: who ? `${who} lagi nggak jadi talent di brand mana pun${targets.length ? ' yang kamu sebut' : ''}.` : 'Talent di brand mana yang mau dihapus?', actions: [] };
    return { reply: `Oke, talent ${said.join(', ')} aku hapus. Tugas yang belum beres ikut diupdate.`, actions: acts };
  }
  if (removing && (roles.includes('uploader') || roles.includes('creator')) && !setting) {
    return { reply: 'Pembuat dan uploader harus ada orangnya. Mau dialihin ke siapa? Misalnya: "upload Yope pindah ke Kira".', actions: [] };
  }
  if (!ppl.length) return null;
  // pasangkan orang ke peran: kalau ada 2 orang & 2 peran, urutkan sesuai posisi di kalimat
  const pos = (re: RegExp) => { const m = t.match(re); return m ? m.index ?? 0 : 1e9; };
  const rolePos = roles.map((r) => ({ r, i: pos(ROLE_RE.find(([x]) => x === r)![1]) })).sort((a, b) => a.i - b.i);
  const pplPos = ppl.map((p) => ({ p, i: t.indexOf(' ' + norm(p).trim() + ' ') >= 0 ? t.indexOf(' ' + norm(p).trim() + ' ') : pos(ME_WORDS) })).sort((a, b) => a.i - b.i);
  const pairs: Record<string, string> = {};
  if (rolePos.length === pplPos.length) rolePos.forEach((r, k) => (pairs[r.r] = pplPos[k].p));
  else for (const r of rolePos) pairs[r.r] = pplPos[0].p;
  const fields = Object.fromEntries(Object.entries(pairs)) as Partial<Record<Role, string>>;
  const desc = Object.entries(fields).map(([r, p]) => `${ROLE_ID[r as Role]} ${p}`).join(', ');

  if (taskRef) {
    for (const x of findTasks(ctx, t, today, { allowAll: true })) { acts.push({ type: 'update_task', task_id: x.id, ...fields }); said.push(x.title); }
    return acts.length ? { reply: `Oke, ${said.join(', ')}: ${desc}.`, actions: acts } : null;
  }
  if (!targets.length) return { reply: `Brand mana yang ${desc}?`, actions: [] };
  for (const b of targets) { acts.push({ type: 'update_brand', brand_id: b.id, ...fields }); said.push(b.name); }
  return { reply: `Oke, ${said.join(', ')} sekarang ${desc}. Tugas yang belum beres ikut diupdate.`, actions: acts };
}

// ---------------- duit ----------------
type EarnB = NonNullable<Ctx['earn']>['brands'][number];
function findEarn(ctx: Ctx, t: string): EarnB | undefined {
  const list = ctx.earn?.brands || [];
  const hit = list.filter((b) => {
    const n = norm(b.name).trim();
    const parts = n.split(' ').filter((w) => w.length >= 3 && !['dan', 'and'].includes(w));
    return t.includes(' ' + n + ' ') || parts.some((w) => t.includes(' ' + w + ' '));
  });
  return hit.sort((a, b) => b.name.length - a.name.length)[0];
}
/** "$120", "120 usd", "500rb", "1,2jt", "rp 750.000" */
function parseMoney(raw: string): { n: number; cur: 'USD' | 'IDR' } | null {
  const x = raw.toLowerCase();
  let m = x.match(/\$\s?(\d[\d.,]*)/) || x.match(/(\d[\d.,]*)\s?(usd|dolar|dollar|\$)/);
  if (m) { const v = m[1].replace(/,(?=\d{3}\b)/g, '').replace(',', '.'); return { n: Math.round(parseFloat(v) * 100) / 100, cur: 'USD' }; }
  m = x.match(/(\d+(?:[.,]\d+)?)\s?(rb|ribu|k|jt|juta)\b/);
  if (m) return { n: Math.round(parseFloat(m[1].replace(',', '.')) * (/jt|juta/.test(m[2]) ? 1e6 : 1e3)), cur: 'IDR' };
  m = x.match(/rp\.?\s?(\d[\d.,]*)/) || x.match(/(\d[\d.,]*)\s?(idr|rupiah)/);
  if (m) return { n: +m[1].replace(/[.,]/g, ''), cur: 'IDR' };
  return null;
}
const EARN_WORD = /\b(masuk|transfer|tf|dibayar|bayar|cair|fee|income|dapet|dapat|terima|pending|frozen|nyangkut|ketahan|gaji|payout)\b/;
const earnStatusOf = (t: string): 'masuk' | 'pending' | 'frozen' | undefined => (/\b(frozen|beku|ketahan|nyangkut)\b/.test(t) ? 'frozen' : /\b(pending|belum cair|nunggu cair|belum masuk)\b/.test(t) ? 'pending' : /\b(cair|masuk|transfer|tf|dibayar|lunas)\b/.test(t) ? 'masuk' : undefined);

function moneyPlan(ctx: Ctx, text: string): Plan | null {
  if (!ctx.earn) return null;
  const t = norm(text);
  // kurs
  const k = text.toLowerCase().match(/kurs[^0-9]*(\d[\d.,]*)/);
  if (k && /\bkurs\b/.test(t)) {
    const n = +k[1].replace(/[.,]/g, '');
    if (n > 1000) return { reply: `Oke, kurs jadi Rp${n.toLocaleString('id-ID')} per USD.`, actions: [{ type: 'set_rate', rate: n }] };
  }
  const segs = text.split(/,(?!\d)|;|\bterus\b|\blalu\b|\bsama\b(?= [a-z]+ (?:masuk|pending|cair))|\bdan\b/i).map((x) => x.trim()).filter(Boolean);
  const acts: Act[] = [];
  const said: string[] = [];
  let last: EarnB | undefined;
  for (const seg of segs) {
    const st = norm(seg);
    const e = findEarn(ctx, st) || (parseMoney(seg) && last);
    const amt = parseMoney(seg);
    if (!e) continue;
    last = e;
    const status = earnStatusOf(st);
    if (amt && (EARN_WORD.test(st) || EARN_WORD.test(t))) {
      acts.push({ type: 'add_income', earn_id: e.id, amount: amt.n, currency: amt.cur, ...(status && status !== e.status ? { earn_status: status } : {}) });
      said.push(`${e.name} +${amt.cur === 'USD' ? '$' + amt.n : 'Rp' + amt.n.toLocaleString('id-ID')}${status && status !== 'masuk' ? ' (' + status + ')' : ''}`);
    } else if (!amt && status && status !== e.status && /\b(udah|sudah|udh|jadi|status|lagi|masih)\b/.test(st)) {
      acts.push({ type: 'update_earn_brand', earn_id: e.id, earn_status: status });
      said.push(`${e.name} jadi ${status}`);
    }
  }
  if (acts.length) return { reply: `Oke, ${acts.length === 1 ? '' : acts.length + ' catatan: '}${said.join(', ')}.`, actions: acts };
  if (last && earnStatusOf(t) && earnStatusOf(t) === last.status && !parseMoney(text)) return { reply: `${last.name} statusnya udah ${last.status} kok.`, actions: [] };
  // brand duit baru: "tambah brand duit Misterbrewok $200"
  const nb = text.match(/(?:brand|klien|client)\s+(?:duit|baru di duit|baru)?\s*([A-Za-z0-9&.'\- ]+?)\s*(?:\$|\d|rp|$)/i);
  if (nb && /\b(duit|income|earning|fee)\b/.test(t) && /\b(tambah|tambahin|bikin|catat|baru)\b/.test(t)) {
    const name = nb[1].replace(/^(duit|baru)\s+/i, '').trim();
    const amt = parseMoney(text);
    if (name) return { reply: `Oke, ${name} aku tambahin ke tab Duit.`, actions: [{ type: 'create_earn_brand', name: name.replace(/\b\w/g, (c) => c.toUpperCase()), amount: amt?.n || 0, currency: amt?.cur || 'USD', earn_status: earnStatusOf(t) || 'masuk' }] };
  }
  return null;
}

// ---------------- tahapan ----------------
const STAGE_WORDS: [string, RegExp][] = [
  ['brand_review', /\b(approval brand|nunggu brand|nunggu approval|dikirim ke brand|kirim ke brand|ke klien|review brand|di ?review brand|nunggu klien|acc brand)\b/],
  ['revision', /\b(revisi|direvisi|minta revisi|ada revisi)\b/],
  ['review', /\b(review kira|dicek kira|cek kira|review internal|lagi review|direview|review)\b/],
  ['script', /\b(script|naskah|nulis script|bikin script|draft|ngedraft)\b/],
  ['shooting', /\b(lagi shooting|lagi syuting|syuting|shooting)\b/],
  ['edit', /\b(lagi edit|lagi ngedit|editing|ngedit|diedit)\b/],
  ['upload', /\b(siap upload|tinggal upload|siap post)\b/]
];

// ---------------- rencana ----------------
export function simplePlan(text: string, ctx: Ctx): Plan | null {
  const t = norm(text);
  const today = ctx.today || new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const taskWords = / (post|postingan|konten|tugas|task|todo) /.test(t);
  const urls = text.match(/https?:\/\/\S+/g) || [];

  // 0) Bersihin overdue
  if (/(overdue|telat|ketinggalan|lewat deadline)/.test(t) && /(hapus|apus|bersih|buang|clear|delete|ilangin)/.test(t)) {
    const b = findBrands(ctx, t, ['active', 'archived'])[0];
    const n = (ctx.tasks || []).filter((x) => x.status === 'overdue' && (!b || x.brand === b.name)).length;
    return { reply: n ? `Oke, ${n} tugas overdue${b ? ' ' + b.name : ''} bakal aku hapus.` : 'Nggak ada tugas overdue, aman!', actions: n ? [{ type: 'clear_overdue', ...(b ? { brand_id: b.id } : {}) }] : [] };
  }

  // 0b) Bank ide
  const idea = text.match(/^\s*(?:tolong\s+)?(?:catat|catet|simpen|simpan|tulis|tambah|tambahin)?\s*ide(?:\s+konten)?\s*[:\-]\s*(.+)$/i) || text.match(/^\s*(?:catat|catet|simpen|simpan)\s+ide\s+(.+)$/i);
  if (idea) {
    const b = findBrands(ctx, norm(idea[1]))[0];
    return { reply: 'Oke, ide aku catat di bank ide.', actions: [{ type: 'add_idea', title: idea[1].trim().replace(/^./, (c) => c.toUpperCase()), ...(b ? { brand_id: b.id } : {}) }] };
  }

  // 0c) Duit
  const mp = moneyPlan(ctx, text);
  if (mp) return mp;

  // 0d) Skip tugas
  if (/\b(skip|skipin|lewatin|lewati)\b/.test(t) && !/\bskip otomatis\b/.test(t)) {
    const l = findTasks(ctx, t, today, { allowAll: true, openOnly: true });
    if (l.length) return { reply: `Oke, ${l.length === 1 ? l[0].title : l.length + ' tugas'} aku skip. Tetap kecatat di statistik.`, actions: l.map((x) => ({ type: 'skip_task', task_id: x.id })) };
  }

  // 0e) Tahapan konten
  const stageHit = STAGE_WORDS.find(([, re]) => re.test(t));
  if (stageHit && stageHit[0] !== 'upload' && !/\b(bikin|buat|tambah|tambahin) (tugas|task)\b/.test(t) && !/\b(ingetin|remind|kabarin)\b/.test(t)) {
    const l = findTasks(ctx, t, today, { allowAll: true, openOnly: true });
    const label: Record<string, string> = { script: 'script', shooting: 'shooting', edit: 'editing', review: 'review Kira', brand_review: 'nunggu approval brand', revision: 'revisi' };
    if (l.length) return { reply: `Oke, ${l.length === 1 ? l[0].title : l.length + ' tugas'} → ${label[stageHit[0]]}.`, actions: l.map((x) => ({ type: 'set_stage', task_id: x.id, stage: stageHit[0] })) };
  }

  // 1) Reminder ke orang
  if (/\b(ingetin|ingatkan|ingatin|remind|reminder|kabarin|bilangin|kasih tau|kasi tau|kasitau|chat|colek)\b/.test(t)) {
    const to = (ctx.people || []).find((p) => t.includes(' ' + norm(p.name).trim() + ' ') && p.name !== ctx.me?.name)?.name;
    if (to) {
      const mins = minutesUntil(t, today) ?? 0;
      let msg = text.replace(/^.*?\b(ingetin|ingatkan|ingatin|remind|kabarin|bilangin|kasih tau|kasi tau|kasitau|chat|colek)\b\s*/i, '').replace(new RegExp('^' + to + '\\b[,\\s]*', 'i'), '')
        .replace(/\b(buat|untuk|soal|kalo|kalau|bahwa|biar|supaya)\b\s*/i, '').replace(/\b(jam|pukul)\s*\d{1,2}([:.]\d{2})?\s*(pagi|siang|sore|malem|malam|mlm)?\b/i, '').replace(/\b\d{1,3}\s*(menit|mnt|jam)\s*(lagi|kemudian)\b/i, '').replace(/\s+/g, ' ').trim();
      if (!msg) msg = 'Cek RUAGENTS ya!';
      msg = msg[0].toUpperCase() + msg.slice(1);
      const at = parseTime(t);
      return { reply: `Oke, aku kirim reminder ke ${to}${at && mins >= 60 ? ' jam ' + at + (mins > 1440 ? ' (' + (parseDay(t, today)?.label || '') + ')' : '') : mins ? ` ${mins} menit lagi` : ' sekarang'}.`, actions: [{ type: 'send_reminder', to, message: msg, send_in_minutes: mins }] };
    }
  }

  // 1b) Tugas baru (sekali)
  if (/\b(bikin|buat|tambah|tambahin|add|jadwalin|jadwalkan|catet|catat) (tugas|task|todo|jadwal|agenda|shooting|syuting|meeting|revisi|reminder tugas)\b/.test(t) && !/\b(yang|yg) (bikin|buat)\b/.test(t) && !/\b(brand baru|deal)\b/.test(t)) {
    const day = parseDay(t, today) || { d: today, label: 'hari ini' };
    const tm = parseTime(t);
    let title = text.replace(/^.*?\b(bikin|buat|tambah|tambahin|add|jadwalin|jadwalkan|catet|catat)\b\s*(tugas|task|todo|jadwal|agenda)?\s*(baru)?\s*/i, '')
      .replace(/\b(hari ini|besok|lusa|senin|selasa|rabu|kamis|jumat|sabtu|minggu|tanggal \d{1,2}( [a-z]+)?|tgl \d{1,2})\b/gi, '')
      .replace(/\b(jam|pukul)\s*\d{1,2}([:.]\d{2})?\s*(pagi|siang|sore|malem|malam|mlm)?\b/gi, '').replace(/\b(nofri|kira|gw|gue|aku)\s+(yang |yg |jadi |sebagai )?(talent|tampil|upload|uploader|bikin|editor)\b/gi, '').replace(/\b(talent|upload|uploader)(nya)?\s+(nofri|kira|gw|aku)\b/gi, '').replace(/[,\s]*\b(buat|untuk|di|pada)\s*$/i, '').replace(/\s+/g, ' ').trim();
    title = title.replace(/[\s,.;:-]+$/, '').replace(/\s+,/g, ',').trim();
    if (!title) return { reply: 'Tugasnya apa? Misalnya: "bikin tugas shooting collab Solvely besok jam 3 sore".', actions: [] };
    title = title[0].toUpperCase() + title.slice(1);
    const b = findBrands(ctx, t)[0];
    const ppl = people(ctx, t).filter((p) => p !== ctx.me?.name);
    const a: Act = { type: 'create_task', title, date: day.d, ...(b ? { brand_id: b.id } : {}), ...(tm ? { due_time: tm } : {}) };
    if (ppl[0] && /\b(talent|tampil|shooting|syuting)\b/.test(t)) a.talent = ppl[0];
    else if (ppl[0]) { a.creator = ppl[0]; a.uploader = ppl[0]; }
    return { reply: `Oke, tugas "${title}" ${day.label}${tm ? ' jam ' + tm : ''}${b ? ' (' + b.name + ')' : ''}.`, actions: [a] };
  }

  // 2) Peran: talent / uploader / pembuat
  if (rolesIn(t).length && !/\b(deal|brand baru|kontrak)\b/.test(t)) {
    const r = roleChange(ctx, t, today);
    if (r) return r;
  }

  // 3) Hapus tugas tertentu
  if (/\b(hapus|apus|buang|delete|ilangin)\b/.test(t) && taskWords && !/ (dari )?board /.test(t)) {
    const l = findTasks(ctx, t, today, { allowAll: true });
    if (l.length) return { reply: `Oke, ${l.length === 1 ? l[0].title : l.length + ' tugas'} aku hapus.`, actions: l.map((x) => ({ type: 'delete_task', task_id: x.id })) };
  }

  // 4) Lepas brand dari board (deal selesai)
  const archiveVerb = /\b(apus|hapus|lepas|buang|keluarin|arsip|arsipin|ilangin)\b/.test(t) && !/\b(talent|uploader|upload|ide|link|catatan)\b/.test(t);
  const dealDone = /\b(kelar|selesai|putus|udahan|berhenti|stop|abis|habis)\b/.test(t) && /\b(deal|kontrak|kerja ?sama|collab|kolab|brand|endorse|sama|sm)\b/.test(t) && !/ (hari ini|post|konten|tugas) /.test(t);
  if ((archiveVerb || dealDone) && !taskWords) {
    const hits = findBrands(ctx, t);
    if (hits.length) {
      const permanent = /permanen|total|sama riwayat|beserta riwayat/.test(t);
      return {
        reply: permanent ? `Oke, ${hits.map((b) => b.name).join(', ')} bakal dihapus permanen beserta riwayatnya.` : `Oke, ${hits.map((b) => b.name).join(', ')} aku lepas dari board. Riwayatnya tetap aman di arsip.`,
        actions: hits.map((b) => ({ type: permanent ? 'delete_brand' : 'archive_brand', brand_id: b.id }))
      };
    }
  }

  // 5) Balikin brand yang diarsip
  if (/\b(balik|balikin|aktifin|aktifkan|restore|lanjut lagi|deal lagi|buka lagi)\b/.test(t)) {
    const hits = findBrands(ctx, t, ['archived']);
    if (hits.length) return { reply: `Siap, ${hits.map((b) => b.name).join(', ')} aku aktifin lagi.`, actions: hits.map((b) => ({ type: 'restore_brand', brand_id: b.id })) };
    const live = findBrands(ctx, t);
    if (live.length) return { reply: `${live[0].name} masih aktif di board kok, nggak perlu dibalikin.`, actions: [] };
  }

  // 6) Pindah tugas
  if (/\b(pindah|pindahin|geser|undur|mundurin|tunda|tundain|reschedule|majuin|ubah tanggal)\b/.test(t)) {
    const day = parseDay(t.replace(/ (hari ini|sekarang) (ke|jadi) /, ' ke '), today);
    const target = (() => { const m = t.match(/ (?:ke|jadi|jd) (.+)$/); return m ? parseDay(' ' + m[1] + ' ', today) : day; })();
    const l = findTasks(ctx, t.replace(/ (?:ke|jadi|jd) .+$/, ' '), today, { allowAll: true, openOnly: true });
    if (l.length && target) return { reply: `Oke, ${l.length === 1 ? l[0].title : l.length + ' tugas'} aku pindah ke ${target.label}.`, actions: l.map((x) => ({ type: 'move_task', task_id: x.id, date: target.d })) };
    if (l.length) return { reply: `Mau dipindah ke kapan? (besok, lusa, Senin, tanggal 3)`, actions: [] };
  }

  // 7) Status / selesai
  const st = /\b(lagi dikerjain|lagi ngerjain|dikerjain|on progress|progress|proses|otw|ngerjain)\b/.test(t) ? 'in_progress'
    : /\b(siap upload|ready|tinggal upload|siap posting|siap post)\b/.test(t) ? 'ready'
    : /\b(belum|reset|ulang|todo|batal selesai|batalin selesai)\b/.test(t) && /\b(jadi|balikin|set|ubah|tandain)\b/.test(t) ? 'todo'
    : /\b(tandain|tandai|done|udah|sudah|beres|selesai|kelar|centang|checklist|ceklis|upload(ed)? udah|udah upload|udah post|udah naik)\b/.test(t) ? 'done' : null;
  if (st) {
    const l = findTasks(ctx, t, today, { allowAll: true, openOnly: st === 'done' });
    if (l.length) {
      const label = { done: 'selesai', in_progress: 'lagi dikerjain', ready: 'siap upload', todo: 'belum' }[st];
      return { reply: `Oke, ${l.length === 1 ? l[0].title : l.length + ' tugas'} aku tandain ${label}.`, actions: l.map((x) => (st === 'done' ? { type: 'complete_task', task_id: x.id } : { type: 'update_task', task_id: x.id, status: st })) };
    }
  }

  // 8) Link drive / publish / referensi
  if (urls.length) {
    const l = findTasks(ctx, t, today);
    if (l.length === 1) {
      const u = (urls[0] || '').toLowerCase();
      const field = /drive\.google|\bdrive\b/.test(t + u) ? 'drive_url'
        : /tiktok/.test(t + u) ? 'tiktok_url' : /\b(ig|instagram|reels)\b/.test(t) || /instagram\.com/.test(u) ? 'instagram_url' : /youtube|youtu\.be|\byt\b|shorts/.test(t + u) ? 'youtube_url'
        : /\b(ref|referensi|contoh|inspirasi)\b/.test(t) ? 'reference_url' : /\b(publish|published|live|postingan|link post)\b/.test(t) ? 'published_url' : 'drive_url';
      return { reply: `Oke, link aku simpen di ${l[0].title}.`, actions: [{ type: 'update_task', task_id: l[0].id, [field]: urls[0] }] };
    }
  }

  // 9) Catatan tugas
  const note = text.match(/\b(?:catatan|catet|note|notes)\b\s*(?:buat|di|ke)?\s*(.+?)\s*[:\-]\s*(.+)$/i);
  if (note) {
    const l = findTasks(ctx, norm(note[1]), today);
    if (l.length === 1) return { reply: `Oke, catatan aku tambahin di ${l[0].title}.`, actions: [{ type: 'update_task', task_id: l[0].id, notes: note[2].trim() }] };
  }

  const count = parseCount(t);
  const weekly = /(seminggu|per ?minggu|tiap minggu|\/minggu|sepekan)/.test(t);
  const daily = /(sehari|per ?hari|perhari|tiap hari|\/hari|setiap hari)/.test(t);
  const existing = findBrands(ctx, t);

  // 10) Ubah brand: target, deadline, jam shooting, masa deal
  if (existing.length && !/(deal baru|brand baru)/.test(t)) {
    const b = existing[0];
    const a: Act = { type: 'update_brand', brand_id: b.id };
    const said: string[] = [];
    if (count && (weekly || daily)) { Object.assign(a, { schedule: weekly ? 'flex' : 'daily', target_min: count.min, target_max: count.max }); said.push(`target ${count.min === count.max ? count.min : count.min + '–' + count.max}x ${weekly ? 'per minggu' : 'per hari'}`); }
    const tm = parseTime(t);
    if (tm && /\b(deadline|dl|batas|upload)\b/.test(t)) { a.deadline = tm; said.push('deadline ' + tm); }
    else if (tm && /\b(shoot|shooting|syuting|take|rekam)\b/.test(t)) { a.shoot_time = tm; said.push('shooting ' + tm); }
    const until = parseUntil(t, today);
    if (until && /\b(deal|kontrak|sampe|sampai|hingga)\b/.test(t)) { a.deal_until = until; said.push('deal sampai ' + fmt(until)); }
    if (/\b(tanpa batas|selamanya|ongoing|seterusnya)\b/.test(t)) { a.deal_until = null; said.push('deal tanpa batas'); }
    const rn = text.match(/\b(?:ganti nama|rename|namanya jadi|nama jadi)\b\s*(?:ke|jadi)?\s*([A-Za-z0-9&.'\- ]{2,40})$/i);
    if (rn) { a.name = rn[1].trim(); said.push('nama jadi ' + a.name); }
    if (said.length) return { reply: `Oke, ${b.name}: ${said.join(', ')}.`, actions: [a] };
  }

  // 12) Deal / brand baru
  if (/(deal|brand baru|kerja ?sama|collab|kolab|kontrak|endorse)/.test(t) || (count && (weekly || daily))) {
    const name = guessNewBrandName(text);
    if (!name) return { reply: 'Nama brand-nya apa? Coba tulis kayak: "deal sama brand Glowly, 2 post per hari".', actions: [] };
    if (!count) return { reply: `Brand ${name} mau berapa post, per hari atau per minggu?`, actions: [] };
    const me = ctx.me?.name;
    const ppl = people(ctx, t);
    const talent = /talent|tampil|di ?kamera|muka|on ?cam/.test(t) ? ppl.find((p) => p !== me) || (ME_WORDS.test(t) ? me : undefined) : undefined;
    const uploader = /\b(upload|uploader|ngupload|ngepost)\b/.test(t) ? ppl.find((p) => p !== talent) : undefined;
    const tm = parseTime(t);
    const a: Act = {
      type: 'create_brand', name, schedule: weekly ? 'flex' : 'daily', target_min: count.min, target_max: count.max,
      creator: me, uploader: uploader || me, talent: talent || null, deadline: tm || '20:00', deal_until: parseUntil(t, today)
    };
    return { reply: `Siap, aku bikin brand ${name} dengan target ${count.min === count.max ? count.min : count.min + '–' + count.max}x ${weekly ? 'per minggu' : 'per hari'}.`, actions: [a] };
  }

  return null;
}
