// Semua tanggal pakai zona waktu WIB (Asia/Jakarta, UTC+7, tanpa DST).
const OFFSET_MS = 7 * 3600 * 1000;

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

/** Date → 'YYYY-MM-DD' di WIB */
export function wibDate(d: Date = new Date()): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}
/** Date → 'HH:MM' di WIB */
export function wibHM(d: Date = new Date()): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(11, 16);
}
export const today = () => wibDate();

/** 'YYYY-MM-DD' + 'HH:MM' (WIB) → Date */
export function fromWib(date: string, hm: string): Date {
  const [h, m] = hm.slice(0, 5).split(':').map(Number);
  const base = Date.parse(date + 'T00:00:00Z');
  return new Date(base + (h * 60 + m) * 60000 - OFFSET_MS);
}

export function addDays(date: string, n: number): string {
  const t = Date.parse(date + 'T00:00:00Z') + n * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}
export function dayOfWeek(date: string): number {
  return new Date(date + 'T00:00:00Z').getUTCDay(); // 0 = Minggu
}
/** Senin di minggu tanggal tsb */
export function weekStart(date: string): string {
  const dow = dayOfWeek(date);
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}
export function monthStart(date: string): string { return date.slice(0, 8) + '01'; }
export function diffDays(a: string, b: string): number {
  return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
}

export function hm(t: string | null | undefined): string { return t ? t.slice(0, 5) : ''; }
export function minutes(t: string): number { const [h, m] = t.slice(0, 5).split(':').map(Number); return h * 60 + m; }
export function clock(m: number): string {
  const x = ((m % 1440) + 1440) % 1440;
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
}

export function fmtShort(date: string): string {
  return Number(date.slice(8, 10)) + ' ' + BULAN[Number(date.slice(5, 7)) - 1];
}
export function fmtLong(date: string): string {
  return HARI[dayOfWeek(date)] + ', ' + Number(date.slice(8, 10)) + ' ' + BULAN_PANJANG[Number(date.slice(5, 7)) - 1];
}
export function monthName(date: string): string {
  return BULAN_PANJANG[Number(date.slice(5, 7)) - 1] + ' ' + date.slice(0, 4);
}
export function monthShort(date: string): string { return BULAN[Number(date.slice(5, 7)) - 1]; }

export function relDay(date: string): string {
  const d = diffDays(date, today());
  if (d === 0) return 'Hari ini';
  if (d === 1) return 'Besok';
  if (d === -1) return 'Kemarin';
  if (d > 1 && d < 7) return HARI[dayOfWeek(date)];
  return fmtShort(date);
}

/** ISO timestamp → 'HH:MM' WIB */
export function tsHM(iso: string): string { return wibHM(new Date(iso)); }
export function tsDate(iso: string): string { return wibDate(new Date(iso)); }
