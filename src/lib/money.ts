// Helper tab Duit (UGC earnings): format, parse, total & filter
import type { Currency, EarnBrand, EarnHistory, EarnStatus } from './types';
import { addDays, monthStart, today, tsDate } from './date';
import { convert } from './store';

export const EARN_LABEL: Record<EarnStatus, string> = { masuk: 'Masuk', pending: 'Pending', frozen: 'Frozen' };
export const EARN_STYLE: Record<EarnStatus, [string, string]> = { masuk: ['#EEF9CC', '#3F5A00'], pending: ['#FBEFB8', '#7A5A00'], frozen: ['#DDE2FF', '#3A49C9'] };

export const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID');
export const usd = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
export const money = (n: number, c: Currency) => (c === 'USD' ? usd(n) : rp(n));
export const signed = (n: number, c: Currency) => (n < 0 ? '−' : '+') + money(Math.abs(n), c);
/** ringkas: 1,2 jt / 450rb */
export function short(n: number) {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M';
  if (a >= 1e6) return (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
  if (a >= 1e3) return Math.round(n / 1e3) + 'rb';
  return String(Math.round(n));
}

/** USD: 1,386.76 / 25,50. IDR: titik & koma cuma pemisah ribuan. Dukung "500rb", "1,2jt". */
export function parseAmount(s: string, c: Currency): number {
  let x = s.trim().toLowerCase().replace(/[\s$]|rp|idr|usd/g, '');
  if (!x) return 0;
  const mult = /(jt|juta)$/.test(x) ? 1e6 : /(rb|ribu|k)$/.test(x) ? 1e3 : 1;
  x = x.replace(/(jt|juta|rb|ribu|k)$/, '');
  if (!/^[\d.,]+$/.test(x)) return NaN;
  if (mult > 1) return Math.round(parseFloat(x.replace(',', '.')) * mult);
  if (c === 'IDR') return +x.replace(/[.,]/g, '') || 0;
  x = /^\d+,\d{1,2}$/.test(x) ? x.replace(',', '.') : x.replace(/,/g, '');
  return Math.round(+x * 100) / 100;
}

export type Period = 'all' | 'month' | 'prev' | '30d';
export const PERIOD_LABEL: Record<Period, string> = { all: 'Semua waktu', month: 'Bulan ini', prev: 'Bulan lalu', '30d': '30 hari' };
export function periodRange(p: Period, day = today()): [string, string] | null {
  if (p === 'all') return null;
  if (p === 'month') return [monthStart(day), day];
  if (p === '30d') return [addDays(day, -29), day];
  const ms = monthStart(day);
  return [monthStart(addDays(ms, -1)), addDays(ms, -1)];
}

export type EarnFilter = { owner: string | 'all'; status: EarnStatus | 'all'; currency: Currency | 'all'; period: Period };

export function filterBrands(list: EarnBrand[], f: EarnFilter) {
  return list.filter((b) => (f.owner === 'all' || b.owner_id === f.owner) && (f.status === 'all' || b.status === f.status) && (f.currency === 'all' || b.currency === f.currency));
}
export function filterHistory(list: EarnHistory[], brands: EarnBrand[], f: EarnFilter, day = today()) {
  const ok = new Set(filterBrands(brands, { ...f, status: 'all' }).map((b) => b.id));
  const range = periodRange(f.period, day);
  return list.filter((h) => ok.has(h.earn_brand_id) && (!range || (tsDate(h.created_at) >= range[0] && tsDate(h.created_at) <= range[1])) && (f.status === 'all' || (h.status || 'masuk') === f.status));
}
export const toIdr = (n: number, c: Currency, rate: number) => convert(n, c, 'IDR', rate);
export function totals(list: EarnBrand[], rate: number) {
  const sum = (s: EarnStatus[], c?: Currency) => list.filter((b) => s.includes(b.status) && (!c || b.currency === c)).reduce((a, b) => a + (c ? b.amount : toIdr(b.amount, b.currency, rate)), 0);
  const masuk = sum(['masuk']), hold = sum(['pending', 'frozen']);
  return { masuk, hold, masukUsd: sum(['masuk'], 'USD'), masukIdr: sum(['masuk'], 'IDR'), pct: masuk + hold ? Math.round((masuk / (masuk + hold)) * 100) : 0 };
}
