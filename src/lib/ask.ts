// "Otak lokal" RUAGENTS: jawab pertanyaan soal data yang ada di app (brand, tugas, overdue,
// riwayat, statistik) langsung dari data di HP. Jalan tanpa AI, cepat, dan angkanya pasti akurat.
import type { Store } from './store';
import type { Brand, Task } from './types';
import { addDays, dayOfWeek, fmtShort, hm, monthStart, relDay, tsDate, weekStart } from './date';
import { STAGE_LABEL, isOverdue, scheduleLabel, weekQuota } from './derive';
import { EARN_LABEL, filterHistory, money, rp, toIdr, totals, type Period } from './money';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const STATUS: Record<string, string> = { todo: 'belum', in_progress: 'lagi dikerjain', ready: 'siap upload', done: 'beres' };
const BULAN: Record<string, number> = { januari: 1, jan: 1, februari: 2, feb: 2, maret: 3, mar: 3, april: 4, apr: 4, mei: 5, juni: 6, jun: 6, juli: 7, jul: 7, agustus: 8, agu: 8, agt: 8, september: 9, sep: 9, oktober: 10, okt: 10, november: 11, nov: 11, desember: 12, des: 12 };

const norm = (s: string) => ' ' + s.toLowerCase().replace(/[^a-z0-9\s&]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const has = (t: string, re: RegExp) => re.test(t);
const plural = (n: number, w: string) => `${n} ${w}`;

// Perintah (ubah data) dibiarkan ke perencana aksi, bukan dijawab di sini
const ACTION = /\b(hapus|apus|buang|bersihin|tambah|tambahin|bikin|buat|deal|ubah|ganti|jadiin|tandain|tandai|ingetin|ingatkan|pindah|pindahin|geser|balikin|aktifin|lepas|arsip|kirim|set|atur)\b/;
// kata kerja status/peran: kalimat begini perintah, bukan pertanyaan
const DOING = /\b(jadi|jd|udah|udh|sudah|beres|done|selesai|kelar|dikerjain|ngerjain|siap upload|ready|talent|uploader|ingetin|remind|kabarin|bilangin|link|catatan|dikirim|kirim|review|direview|revisi|approval|skip|skipin|masuk|transfer|tf|dibayar|cair|pending|frozen|ide|catat|kurs)\b|https?:/;
const QUESTION = /(\?|\b(apa|apa aja|apa saja|apaan|berapa|gimana|bagaimana|mana|kapan|siapa|kasi tau|kasih tau|kasitau|tunjukin|tampilin|liat|lihat|cek|show|list|daftar|rekap|ringkas|riwayat|history|histori|statistik|stats|progress|progres|performa|laporan|report|ngapain|ada apa|kegiatan|agenda|jadwal)\b)/;

function findBrands(s: Store, t: string): Brand[] {
  return s.brands
    .filter((b) => b.status !== 'deleted')
    .filter((b) => { const n = norm(b.name).trim(); return t.includes(' ' + n + ' ') || (n.split(' ')[0].length >= 4 && t.includes(' ' + n.split(' ')[0] + ' ')); })
    .sort((a, b) => b.name.length - a.name.length);
}
const bname = (s: Store, id: string | null) => s.brands.find((b) => b.id === id)?.name || 'Internal';
const pname = (s: Store, id: string | null) => s.profiles.find((p) => p.id === id)?.name || '—';

function taskLine(s: Store, t: Task, day: string, withDay = false) {
  const st = isOverdue(t, day) ? 'telat' : STATUS[t.status];
  const when = withDay ? relDay(t.date) + ' ' : '';
  return `• ${t.title} (${when}${hm(t.due_time)}) · ${st}`;
}

/** Rentang waktu dari kalimat: kemarin, minggu ini/lalu, bulan ini/lalu, N hari terakhir, nama bulan, tanggal */
function period(t: string, day: string): { from: string; to: string; label: string } | null {
  if (has(t, / kemarin /)) { const d = addDays(day, -1); return { from: d, to: d, label: 'kemarin' }; }
  if (has(t, / hari ini /)) return { from: day, to: day, label: 'hari ini' };
  if (has(t, / minggu (lalu|kemarin) /)) { const ws = addDays(weekStart(day), -7); return { from: ws, to: addDays(ws, 6), label: 'minggu lalu' }; }
  if (has(t, / (minggu|pekan) ini /)) return { from: weekStart(day), to: day, label: 'minggu ini' };
  if (has(t, / bulan (lalu|kemarin) /)) { const ms = monthStart(addDays(monthStart(day), -1)); return { from: ms, to: addDays(monthStart(day), -1), label: 'bulan lalu' }; }
  if (has(t, / bulan ini /)) return { from: monthStart(day), to: day, label: 'bulan ini' };
  const n = t.match(/ (\d{1,3}) (hari|minggu|bulan) (terakhir|kebelakang|ke belakang|lalu|belakangan) /);
  if (n) { const k = +n[1] * (n[2] === 'hari' ? 1 : n[2] === 'minggu' ? 7 : 30); return { from: addDays(day, -(k - 1)), to: day, label: `${n[1]} ${n[2]} terakhir` }; }
  for (const [w, m] of Object.entries(BULAN)) {
    if (t.includes(' ' + w + ' ')) {
      let y = +day.slice(0, 4); if (m > +day.slice(5, 7)) y -= 1;
      const from = `${y}-${String(m).padStart(2, '0')}-01`;
      const to = addDays(monthStart(addDays(from, 32)), -1);
      return { from, to: to > day ? day : to, label: w.length > 3 ? w[0].toUpperCase() + w.slice(1) + ' ' + y : fmtShort(from).split(' ')[1] + ' ' + y };
    }
  }
  return null;
}

function dayFromText(t: string, day: string): { d: string; label: string } | null {
  if (has(t, / (besok|bsk) /)) return { d: addDays(day, 1), label: 'besok' };
  if (has(t, / lusa /)) return { d: addDays(day, 2), label: 'lusa' };
  if (has(t, / kemarin /)) return { d: addDays(day, -1), label: 'kemarin' };
  for (let i = 0; i < 7; i++) {
    const h = HARI[i].toLowerCase();
    if (t.includes(' ' + h + ' ') && !t.includes(' ' + h + ' ini ')) {
      let k = (i - dayOfWeek(day) + 7) % 7; if (k === 0) k = 7;
      return { d: addDays(day, k), label: HARI[i] + ' (' + fmtShort(addDays(day, k)) + ')' };
    }
  }
  return null;
}

function brandsAnswer(s: Store, day: string, archivedOnly: boolean) {
  const act = s.brands.filter((b) => b.status === 'active');
  const arc = s.brands.filter((b) => b.status === 'archived');
  const lines: string[] = [];
  if (!archivedOnly) {
    lines.push(act.length ? `Ada ${plural(act.length, 'brand')} aktif di board:` : 'Belum ada brand aktif di board.');
    for (const b of act) {
      const q = weekQuota(b, s.tasks, day);
      const extra = [b.default_talent ? 'talent ' + pname(s, b.default_talent) : '', b.deal_until ? 's/d ' + fmtShort(b.deal_until) : ''].filter(Boolean).join(' · ');
      lines.push(`• ${b.name} · ${scheduleLabel(b)} · minggu ini ${q.done}/${q.label}${extra ? ' · ' + extra : ''}`);
    }
  }
  if (arc.length) {
    lines.push('', `Arsip (${arc.length}): ${arc.map((b) => b.name).join(', ')}`);
  } else if (archivedOnly) lines.push('Nggak ada brand di arsip.');
  return lines.join('\n');
}

function brandDetail(s: Store, b: Brand, day: string, p: ReturnType<typeof period>) {
  const all = s.tasks.filter((t) => t.brand_id === b.id);
  const done = all.filter((t) => t.status === 'done');
  const q = weekQuota(b, s.tasks, day);
  const month = done.filter((t) => t.date >= monthStart(day));
  const od = all.filter((t) => isOverdue(t, day));
  const todays = all.filter((t) => t.date === day);
  const last = done.slice().sort((x, y) => (y.completed_at || y.date).localeCompare(x.completed_at || x.date))[0];
  const first = all.map((t) => t.date).sort()[0];
  const lines = [
    `${b.name}${b.status === 'archived' ? ' (diarsip)' : ''} · ${scheduleLabel(b)}`,
    `• Minggu ini: ${q.done}/${q.label} beres`,
    `• Bulan ini: ${month.length} konten beres`,
    `• Total tercatat: ${done.length} beres${first ? ' sejak ' + fmtShort(first) : ''}`
  ];
  if (p && p.label !== 'bulan ini' && p.label !== 'minggu ini') {
    const inP = done.filter((t) => t.date >= p.from && t.date <= p.to).length;
    const plan = all.filter((t) => t.date >= p.from && t.date <= p.to).length;
    lines.push(`• ${cap(p.label)}: ${inP}/${plan} beres`);
  }
  if (b.status === 'active') lines.push(`• Hari ini: ${todays.filter((t) => t.status === 'done').length}/${todays.length} beres`);
  if (od.length) lines.push(`• Overdue: ${od.length}`);
  if (last) lines.push(`• Terakhir beres: ${last.title}, ${relDay(last.date).toLowerCase()}`);
  lines.push(`• Tim: bikin ${pname(s, b.default_creator)} · upload ${pname(s, b.default_uploader)}${b.default_talent ? ' · talent ' + pname(s, b.default_talent) : ''} · deadline ${hm(b.default_deadline)}`);
  if (b.deal_until) lines.push(`• Deal sampai ${fmtShort(b.deal_until)}`);
  return lines.join('\n');
}

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

function historyAnswer(s: Store, day: string, p: { from: string; to: string; label: string }, brand?: Brand, personId?: string) {
  let list = s.tasks.filter((t) => t.date >= p.from && t.date <= p.to && (!brand || t.brand_id === brand.id));
  if (personId) list = list.filter((t) => t.creator_id === personId || t.uploader_id === personId || t.talent_id === personId);
  const done = list.filter((t) => t.status === 'done');
  const ontime = done.filter((t) => t.completed_at && t.completed_at.slice(0, 10) <= t.due_date).length;
  const who = personId ? ' ' + pname(s, personId) : '';
  if (!list.length) return `Nggak ada catatan tugas${brand ? ' ' + brand.name : ''}${who} ${p.label}.`;
  const lines = [`Riwayat${brand ? ' ' + brand.name : ''}${who} ${p.label}: ${done.length}/${list.length} beres (${Math.round((done.length / list.length) * 100)}%)${done.length ? ', ' + ontime + ' tepat waktu' : ''}.`];
  if (!brand) {
    const per = new Map<string, { d: number; n: number }>();
    for (const t of list) { const k = bname(s, t.brand_id); const v = per.get(k) || { d: 0, n: 0 }; v.n++; if (t.status === 'done') v.d++; per.set(k, v); }
    lines.push('', 'Per brand:');
    for (const [k, v] of [...per.entries()].sort((a, b) => b[1].d - a[1].d)) lines.push(`• ${k}: ${v.d}/${v.n}`);
  }
  const miss = list.filter((t) => t.status !== 'done');
  if (miss.length && p.from === p.to) {
    lines.push('', 'Yang belum beres:');
    for (const t of miss.slice(0, 10)) lines.push(taskLine(s, t, day));
  }
  const recent = done.slice().sort((a, b) => (b.completed_at || b.date).localeCompare(a.completed_at || a.date)).slice(0, p.from === p.to ? 12 : 6);
  if (recent.length) {
    lines.push('', p.from === p.to ? 'Yang beres:' : 'Terakhir beres:');
    for (const t of recent) lines.push(`• ${t.title}${p.from === p.to ? '' : ' · ' + relDay(t.date).toLowerCase()}`);
  }
  return lines.join('\n');
}

function dayAnswer(s: Store, day: string, d: string, label: string, personId?: string) {
  let list = s.tasks.filter((t) => t.date === d || (d === day && t.status !== 'done' && t.date < d && t.due_date >= d));
  if (personId) list = list.filter((t) => t.creator_id === personId || t.uploader_id === personId || t.talent_id === personId);
  list.sort((a, b) => hm(a.due_time).localeCompare(hm(b.due_time)));
  const who = personId ? ' ' + pname(s, personId) : '';
  // tugas harian dibuat otomatis tiap pagi, jadi buat hari ke depan tampilkan rencananya
  const planned = d > day ? s.brands.filter((b) => b.status === 'active' && b.schedule === 'daily' && (!b.deal_until || b.deal_until >= d)
    && !list.some((t) => t.brand_id === b.id)
    && (!personId || b.default_creator === personId || b.default_uploader === personId || b.default_talent === personId)) : [];
  if (!list.length && !planned.length) return `Nggak ada tugas${who} ${label}.`;
  const lines: string[] = [];
  if (list.length) {
    const done = list.filter((t) => t.status === 'done').length;
    lines.push(`Tugas${who} ${label}: ${done}/${list.length} beres.`);
    for (const t of list.slice(0, 25)) lines.push(taskLine(s, t, day));
    if (list.length > 25) lines.push(`…dan ${list.length - 25} lagi`);
  }
  if (planned.length) {
    if (lines.length) lines.push('');
    lines.push(`Rencana harian${who} ${label} (dibuat otomatis pagi itu):`);
    for (const b of planned) {
      const roles = personId ? [b.default_creator === personId && 'bikin', b.default_talent === personId && 'talent', b.default_uploader === personId && 'upload'].filter(Boolean).join(', ') : '';
      lines.push(`• ${b.name} · ${b.target_min === b.target_max ? b.target_min : b.target_min + '–' + b.target_max} post · deadline ${hm(b.default_deadline)}${b.default_shoot && (!personId || b.default_talent === personId) ? ' · shooting ' + hm(b.default_shoot) : ''}${roles ? ' · ' + roles : ''}`);
    }
  }
  if (personId) {
    const rem = s.reminders.filter((r) => r.person_id === personId && tsDate(r.remind_at) === d);
    if (rem.length) lines.push('', `On camera: ${rem.filter((r) => r.kind === 'shooting').length}x`);
  }
  return lines.join('\n');
}

function moneyAnswer(s: Store, t: string, day: string): string | null {
  if (!s.v2) return 'Tab Duit butuh update database v2 dulu.';
  const person = s.profiles.find((x) => t.includes(' ' + x.name.toLowerCase() + ' '));
  const owner = person?.id || (/\b(gw|gue|aku|saya)\b/.test(t) && !/\b(kita|berdua)\b/.test(t) ? s.me?.id : undefined);
  const period: Period = / bulan (lalu|kemarin) /.test(t) ? 'prev' : / bulan ini /.test(t) ? 'month' : / 30 hari /.test(t) ? '30d' : 'all';
  const eb = s.earnBrands.find((b) => { const n = norm(b.name).trim(); return t.includes(' ' + n + ' ') || n.split(' ').some((w) => w.length >= 4 && t.includes(' ' + w + ' ')); });
  const fmt = (n: number, c: 'USD' | 'IDR') => money(n, c) + (c === 'USD' ? ' (± ' + rp(toIdr(n, 'USD', s.usdRate)) + ')' : '');
  if (eb) {
    const h = s.earnHistory.filter((x) => x.earn_brand_id === eb.id);
    const last = h[0];
    return [`${eb.name}: ${fmt(eb.amount, eb.currency)} · ${EARN_LABEL[eb.status]}`, last ? `Terakhir: ${last.amount < 0 ? '−' : '+'}${money(Math.abs(last.amount), last.currency)} ${relDay(last.created_at.slice(0, 10)).toLowerCase()}` : ''].filter(Boolean).join('\n');
  }
  const f = { owner: owner || 'all', status: 'all' as const, currency: 'all' as const, period };
  const list = s.earnBrands.filter((b) => !owner || b.owner_id === owner);
  const tt = totals(list, s.usdRate);
  const who = owner ? ' ' + (s.profiles.find((x) => x.id === owner)?.name || '') : '';
  if (/\b(pending|frozen|belum cair|nyangkut)\b/.test(t)) {
    const hold = list.filter((b) => b.status !== 'masuk');
    if (!hold.length) return 'Nggak ada yang pending atau frozen, semua udah cair. 🎉';
    return [`Belum cair${who}: ${rp(tt.hold)}`, ...hold.map((b) => `• ${b.name} · ${money(b.amount, b.currency)} · ${EARN_LABEL[b.status]}`)].join('\n');
  }
  const lines: string[] = [];
  if (period === 'all') {
    lines.push(`Sudah masuk${who}: ${rp(tt.masuk)} (${money(tt.masukUsd, 'USD')} + ${rp(tt.masukIdr)})`);
    if (tt.hold) lines.push(`Belum cair: ${rp(tt.hold)}`);
  } else {
    const hist = filterHistory(s.earnHistory, s.earnBrands, f, day).filter((h) => (h.status || 'masuk') === 'masuk');
    const sum = hist.reduce((a, h) => a + toIdr(h.amount, h.currency, s.usdRate), 0);
    lines.push(`Masuk${who} ${period === 'prev' ? 'bulan lalu' : period === 'month' ? 'bulan ini' : '30 hari terakhir'}: ${rp(sum)} dari ${hist.length} catatan`);
  }
  const top = [...list].sort((a, b) => toIdr(b.amount, b.currency, s.usdRate) - toIdr(a.amount, a.currency, s.usdRate)).slice(0, 5);
  if (top.length) lines.push('', 'Terbesar:', ...top.map((b) => `• ${b.name} · ${money(b.amount, b.currency)}`));
  lines.push('', `Kurs ${rp(s.usdRate)}/USD`);
  return lines.join('\n');
}

export function localAnswer(s: Store, text: string): string | null {
  const t = norm(text);
  const strongQ = /\?/.test(text) || /\b(apa|apa aja|apaan|berapa|gimana|bagaimana|kapan|siapa|ngapain|mana aja|riwayat|history|histori|rekap|laporan|statistik|report)\b/.test(t) || /^ (kasi|kasih|tolong kasih) tau /.test(t);
  if ((ACTION.test(t) || DOING.test(t)) && !strongQ) return null;
  if (!QUESTION.test(t) && !/\b(brand|board|riwayat|history|overdue|telat|tugas|jadwal)\b/.test(t)) return null;
  const day = s.day;
  // duit
  const moneyWord = /\b(duit|uang|income|pendapatan|penghasilan|earning|earnings|cuan|fee|gaji|kurs|belum cair|pending|frozen|nyangkut)\b/.test(t) || /\b(masuk|dapet|dapat) berapa\b/.test(t);
  if (moneyWord && strongQ) return moneyAnswer(s, t, day);
  // ide & tahapan
  if (/\b(ide|ideas)\b/.test(t) && strongQ && s.v2) {
    const open = s.ideas.filter((i) => !i.used_task_id);
    return open.length ? [`Ada ${open.length} ide:`, ...open.slice(0, 15).map((i) => `• ${i.title}${i.brand_id ? ' · ' + bname(s, i.brand_id) : ''}`)].join('\n') : 'Bank ide masih kosong. Ketik "catat ide: …" buat nambah.';
  }
  if (/\b(approval|nunggu brand|revisi|review)\b/.test(t) && strongQ && s.v2) {
    const st = /revisi/.test(t) ? 'revision' : /review kira|review internal/.test(t) ? 'review' : 'brand_review';
    const l = s.tasks.filter((x) => x.stage === st && x.status !== 'done' && x.status !== 'skipped');
    return l.length ? [`${STAGE_LABEL[st as 'review']} (${l.length}):`, ...l.map((x) => `• ${x.title} · ${relDay(x.date).toLowerCase()}${x.revisions ? ' · revisi ' + x.revisions + 'x' : ''}`)].join('\n') : `Nggak ada konten di tahap ${STAGE_LABEL[st as 'review'].toLowerCase()}.`;
  }
  const brands = findBrands(s, t);
  const p = period(t, day);
  const person = s.profiles.find((x) => t.includes(' ' + x.name.toLowerCase() + ' ') && x.id !== s.me?.id);
  const personId = person?.id || (/\b(gw|gue|aku|saya|ku)\b/.test(t) && /\b(tugas|jadwal|kerjaan|ngapain|kegiatan|agenda)\b/.test(t) ? s.me?.id : undefined);

  // riwayat / history
  if (/\b(riwayat|history|histori|rekap|laporan|report|udah beres|sudah beres|udah dikerjain|udah selesai|berapa yang beres|performa|statistik|stats)\b/.test(t)) {
    const range = p || { from: addDays(day, -6), to: day, label: '7 hari terakhir' };
    if (brands.length === 1 && !p && /\b(riwayat|history|histori)\b/.test(t)) return brandDetail(s, brands[0], day, null);
    return historyAnswer(s, day, range, brands[0], personId);
  }
  // overdue
  if (/\b(overdue|telat|ketinggalan|lewat deadline)\b/.test(t)) {
    const od = s.tasks.filter((x) => isOverdue(x, day) && (!brands[0] || x.brand_id === brands[0].id) && (!personId || x.creator_id === personId || x.uploader_id === personId)).sort((a, b) => a.due_date.localeCompare(b.due_date));
    if (!od.length) return 'Nggak ada yang overdue, aman! 🎉';
    const lines = [`Ada ${od.length} tugas overdue:`];
    for (const x of od.slice(0, 25)) lines.push(`• ${x.title} · telat dari ${relDay(x.due_date).toLowerCase()} ${hm(x.due_time)}`);
    if (od.length > 25) lines.push(`…dan ${od.length - 25} lagi`);
    lines.push('', 'Mau dibersihin? Ketik "hapus semua yang overdue".');
    return lines.join('\n');
  }
  // satu brand spesifik
  if (brands.length === 1 && !/\b(semua brand|brand apa|brands)\b/.test(t)) return brandDetail(s, brands[0], day, p);
  // daftar brand
  if (/\b(brand|brands|klien|client|board)\b/.test(t)) return brandsAnswer(s, day, /\b(arsip|diarsip|archived|lama|udah kelar)\b/.test(t));
  // tugas per hari
  const d = dayFromText(t, day);
  if (/\b(tugas|task|konten|post|postingan|jadwal|kerjaan|agenda|upload|shooting|ngapain|kegiatan)\b/.test(t) || d || / hari ini /.test(t)) {
    if (/\b(minggu ini|pekan ini|seminggu)\b/.test(t)) {
      const ws = weekStart(day), lines: string[] = [];
      for (let i = 0; i < 7; i++) {
        const dd = addDays(ws, i), l = s.tasks.filter((x) => x.date === dd && (!personId || x.creator_id === personId || x.uploader_id === personId || x.talent_id === personId));
        if (l.length) lines.push(`• ${HARI[dayOfWeek(dd)]} ${fmtShort(dd)}: ${l.filter((x) => x.status === 'done').length}/${l.length} beres`);
      }
      return lines.length ? 'Minggu ini:\n' + lines.join('\n') : 'Belum ada tugas minggu ini.';
    }
    return dayAnswer(s, day, d?.d || day, d?.label || 'hari ini', personId);
  }
  return null;
}
