// Logika bisnis bersama: WhatsApp, stok & safety stock, kasbon (dompet piutang),
// iuran anggota, target harian & titik impas, estimasi PPh final UMKM.
import * as db from './db.js';
import { t } from './i18n.js';
import { sum, toDate, addDays, ym, rp } from './util.js';
import { txs, isSale } from './analytics.js';

// ---------- WhatsApp ----------
export function waPhone(p) {
  let d = String(p || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d.length >= 9 ? d : '';
}
export const waLink = (phone, text) => `https://wa.me/${waPhone(phone)}?text=${encodeURIComponent(text)}`;
export const openWA = (phone, text) => window.open(waLink(phone, text), '_blank', 'noopener');

// ---------- stok ----------
const LEAD_DAYS = 3; // perkiraan waktu tunggu restock (hari)
export const stockOf = (p) => Number(p.stock) || 0;
export function stockStatus(p) {
  if (!p.track_stock) return 'off';
  const s = stockOf(p), m = Number(p.min_stock) || 0;
  if (s <= 0) return 'out';
  if (m > 0 && s <= m) return 'low';
  return 'ok';
}
export const lowStock = () => db.rows('products').filter(p => !p.archived && ['low', 'out'].includes(stockStatus(p)))
  .sort((a, b) => stockOf(a) - stockOf(b));
// rata-rata terjual per hari (30 hari terakhir)
export function dailySold(p, days = 30) {
  const since = addDays(new Date(), -days); let q = 0;
  for (const x of txs()) if (isSale(x) && toDate(x.date) > since) for (const i of x.items || []) if (i.pid === p.id || (!i.pid && i.name === p.name)) q += Number(i.qty) || 0;
  return q / days;
}
// saran safety stock = rata-rata harian × (waktu tunggu + 1 hari cadangan)
export const suggestMin = (p) => Math.max(1, Math.ceil(dailySold(p) * (LEAD_DAYS + 1)));
export const daysLeft = (p) => { const d = dailySold(p); return d > 0 ? Math.floor(stockOf(p) / d) : null; };
// ubah stok untuk item penjualan (sign -1 = keluar, +1 = kembali)
export async function applyStock(items, sign = -1) {
  const crossed = [];
  for (const i of items || []) {
    const p = db.rows('products').find(x => x.id === i.pid) || db.rows('products').find(x => !i.pid && x.name === i.name);
    if (!p || !p.track_stock) continue;
    const before = stockStatus(p);
    await db.update('products', p.id, { stock: stockOf(p) + sign * (Number(i.qty) || 0) });
    const after = stockStatus(p);
    if (sign < 0 && after !== 'ok' && before !== after) crossed.push(p);
  }
  return crossed;
}

// ---------- kasbon (piutang pelanggan) ----------
export async function receivableWallet() {
  let w = db.rows('wallets').find(x => x.kind === 'receivable');
  if (!w) w = await db.add('wallets', { name: t('Piutang Kasbon'), kind: 'receivable', opening: 0, color: '#F2643D', archived: false });
  return w;
}
export const creditPaid = (c) => sum(txs().filter(x => x.link === 'credit:' + c.id && x.type === 'transfer'), x => x.amount);
export const creditLeft = (c) => Math.max(0, (Number(c.amount) || 0) - creditPaid(c));
export const openCredits = () => db.rows('credits').filter(c => c.status !== 'paid');
export function creditDue(c) {
  if (!c.due_date) return 'none';
  const d = Math.floor((new Date(c.due_date + 'T23:59') - new Date()) / 864e5);
  return d < 0 ? 'overdue' : d <= 3 ? 'soon' : 'later';
}
export async function payCredit(c, amount, walletId, date = new Date()) {
  const w = await receivableWallet();
  const left = creditLeft(c);
  const amt = Math.min(left, Math.round(amount));
  if (amt <= 0) return;
  await db.add('transactions', { type: 'transfer', amount: amt, wallet_id: w.id, to_wallet_id: walletId, date: new Date(date).toISOString(), category: 'Transfer', source: 'manual', link: 'credit:' + c.id, customer: c.customer, note: t('Pelunasan kasbon {n}', { n: c.customer }) });
  if (creditLeft(c) <= 0) await db.update('credits', c.id, { status: 'paid' });
}

// ---------- iuran anggota ----------
export const duesAmount = (m, b = db.book()) => Number(m.dues) || Number(b.settings?.dues_amount) || 0;
export const duesPayments = (m) => txs().filter(x => x.link === 'member:' + m.id && x.type === 'income');
export function duesPaidFor(m, period) { return sum(duesPayments(m).filter(x => x.period === period), x => x.amount); }
// daftar periode (YYYY-MM) yang sudah wajib dibayar sampai bulan ini
export function duesPeriods(m, upto = new Date()) {
  const b = db.book(); const from = m.since || b.settings?.dues_start || ym(new Date(toDate(m.created_at || new Date())));
  const out = []; let [y, mo] = from.split('-').map(Number);
  const end = upto.getFullYear() * 12 + upto.getMonth();
  while (y * 12 + (mo - 1) <= end && out.length < 120) { out.push(`${y}-${String(mo).padStart(2, '0')}`); mo++; if (mo > 12) { mo = 1; y++; } }
  return out;
}
export function duesArrears(m) {
  if (m.active === false) return [];
  const amt = duesAmount(m);
  return duesPeriods(m).filter(p => duesPaidFor(m, p) < amt).map(p => ({ period: p, left: amt - duesPaidFor(m, p) }));
}

// ---------- target harian & titik impas (UMKM) ----------
const FIXED_RX = /sewa|gaji|upah|listrik|air|internet|wifi|langganan|asuransi|cicilan|keamanan|kebersihan|pajak|retribusi|penyusutan/i;
export function bepInfo(b = db.book()) {
  const now = new Date();
  const since90 = addDays(now, -90), since30 = addDays(now, -30);
  const all = txs();
  const fixedAuto = sum(all.filter(x => x.type === 'expense' && toDate(x.date) > since90 && FIXED_RX.test(x.category || '')), x => x.amount) / 3;
  const fixed = Number(b.settings?.fixed_costs) || Math.round(fixedAuto);
  const sales30 = all.filter(x => isSale(x) && toDate(x.date) > since30);
  const rev = sum(sales30, x => x.amount);
  const cogs = sum(sales30, x => sum(x.items || [], i => (Number(i.qty) || 0) * (Number(i.cost) || 0)));
  const units = sum(sales30, x => sum(x.items || [], i => Number(i.qty) || 0));
  const cmr = rev > 0 ? Math.max(0.05, (rev - cogs) / rev) : 0.5;
  const bepMonth = fixed / cmr;
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const bepDay = bepMonth / dim;
  const target = Number(b.settings?.daily_target) || Math.ceil(bepDay / 1000) * 1000;
  const today = sum(all.filter(x => isSale(x) && toDate(x.date).toDateString() === now.toDateString()), x => x.amount);
  const mtd = sum(all.filter(x => isSale(x) && toDate(x.date).getMonth() === now.getMonth() && toDate(x.date).getFullYear() === now.getFullYear()), x => x.amount);
  const avgUnit = units ? rev / units : 0;
  const leftToday = Math.max(0, target - today);
  return { fixed, fixedAuto: Math.round(fixedAuto), cmr, bepMonth, bepDay, target, today, mtd, avgUnit, leftToday, unitsLeft: avgUnit ? Math.ceil(leftToday / avgUnit) : 0, manualFixed: !!Number(b.settings?.fixed_costs), manualTarget: !!Number(b.settings?.daily_target) };
}

// ---------- estimasi PPh final UMKM (PP 55/2022 jo. PP 20/2026) ----------
export const TAX_RATE = 0.005, TAX_FREE_OP = 500_000_000, TAX_LIMIT = 4_800_000_000;
export const TAX_ENTITIES = { op: 'Orang pribadi', ptp: 'PT Perorangan (didirikan 1 orang)', kop: 'Koperasi', other: 'CV, firma, PT biasa, atau badan lain' };
const NON_OMZET = /modal|kas awal|pinjaman|hibah|setoran/i;
export const isOmzet = (x) => x.type === 'income' && !NON_OMZET.test(x.category || '');
export function taxEstimate(year, b = db.book()) {
  const entity = b.settings?.tax_entity || 'op';
  const months = Array.from({ length: 12 }, (_, m) => sum(txs().filter(x => isOmzet(x) && toDate(x.date).getFullYear() === year && toDate(x.date).getMonth() === m), x => x.amount));
  let cum = 0;
  const rows = months.map((omzet, m) => {
    const prev = cum; cum += omzet;
    let base = omzet;
    if (entity === 'op') base = Math.max(0, cum - TAX_FREE_OP) - Math.max(0, prev - TAX_FREE_OP);
    const tax = entity === 'other' ? null : Math.round(base * TAX_RATE);
    return { m, omzet, cum, base, tax };
  });
  return { entity, rows, total: sum(rows, r => r.omzet), tax: entity === 'other' ? null : sum(rows, r => r.tax || 0), overLimit: cum > TAX_LIMIT };
}
export const taxSummaryText = (e) => e.entity === 'other' ? t('Tidak memakai tarif final 0,5%') : rp(e.tax);
