// Perhitungan: saldo, agregat dashboard, tagihan, target, dan deteksi pola impulsif.
import { rows, book, state } from './db.js';
import { sum, groupBy, ymd, ym, addDays, addMonths, startOfDay, daysBetween, toDate, rpShort, mName, pct } from './util.js';
import { t } from './i18n.js';
import { kindOf } from './personas.js';

// ---------- dasar ----------
export const txs = () => rows('transactions');
export const isSale = (x) => x.type === 'income' && x.category === 'Penjualan';
export const cogsOf = (x) => sum(x.items || [], i => (Number(i.qty) || 0) * (Number(i.cost) || 0));

export function filterTx(list, f = {}) {
  return list.filter(x => {
    const d = toDate(x.date);
    if (f.year && d.getFullYear() !== f.year) return false;
    if (f.months && f.months.size && f.months.size < 12 && !f.months.has(d.getMonth())) return false;
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (f.wallets && f.wallets.size && x.type !== 'transfer' && !f.wallets.has(x.wallet_id)) return false;
    if (f.channels && f.channels.size && x.channel && !f.channels.has(x.channel)) return false;
    if (f.sessions && f.sessions.size && x.division && !f.sessions.has(x.division)) return false;
    if (f.divisions && f.divisions.size && x.division && !f.divisions.has(x.division)) return false;
    return true;
  });
}

export function walletBalance(w, list = txs()) {
  let b = Number(w.opening) || 0;
  for (const x of list) {
    if (x.type === 'income' && x.wallet_id === w.id) b += x.amount;
    else if (x.type === 'expense' && x.wallet_id === w.id) b -= x.amount;
    else if (x.type === 'transfer') { if (x.wallet_id === w.id) b -= x.amount; if (x.to_wallet_id === w.id) b += x.amount; }
  }
  return b;
}
export const totalBalance = () => sum(rows('wallets').filter(w => !w.archived && w.kind !== 'receivable'), w => walletBalance(w));

export function monthly(list, year) {
  const inc = Array(12).fill(0), exp = Array(12).fill(0);
  for (const x of list) {
    const d = toDate(x.date); if (d.getFullYear() !== year) continue;
    if (x.type === 'income') inc[d.getMonth()] += x.amount;
    else if (x.type === 'expense') exp[d.getMonth()] += x.amount;
  }
  return { inc, exp };
}

export function rank(list, keyFn, valFn = x => x.amount, n = 0) {
  const m = new Map();
  for (const x of list) { const k = keyFn(x); if (k == null || k === '') continue; m.set(k, (m.get(k) || 0) + (Number(valFn(x)) || 0)); }
  const out = [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  return n ? out.slice(0, n) : out;
}

export function peakText(values, labels) {
  const nz = values.map((v, i) => [v, i]).filter(([v]) => v > 0);
  if (nz.length < 2) return '';
  const hi = nz.reduce((a, b) => (b[0] > a[0] ? b : a)); const lo = nz.reduce((a, b) => (b[0] < a[0] ? b : a));
  return t('Puncak di {a} ({b}), terendah di {c} ({d})', { a: labels[hi[1]], b: rpShort(hi[0]), c: labels[lo[1]], d: rpShort(lo[0]) });
}

// ---------- pos/amplop ----------
export function pocketSpent(pocketId, month = ym(new Date())) {
  return sum(txs().filter(x => x.pocket_id === pocketId && x.type === 'expense' && ym(x.date) === month), x => x.amount);
}

// ---------- target tabungan ----------
export function goalSaved(g) {
  return sum(txs().filter(x => x.goal_id === g.id), x => (x.type === 'income' ? -x.amount : x.amount));
}
export function goalDeposits(g) { return txs().filter(x => x.goal_id === g.id).sort((a, b) => toDate(a.date) - toDate(b.date)); }
export function goalStreak(g) {
  // jumlah minggu berturut-turut (hingga minggu ini) yang ada setorannya
  const weeks = new Set(goalDeposits(g).map(x => Math.floor(startOfDay(x.date) / (7 * 864e5))));
  let w = Math.floor(startOfDay(new Date()) / (7 * 864e5)), n = 0;
  if (!weeks.has(w)) w--;
  while (weeks.has(w)) { n++; w--; }
  return n;
}
export function goalLevel(totalSaved) {
  const lv = [0, 500e3, 2e6, 5e6, 15e6, 40e6, 100e6];
  let i = 0; while (i < lv.length - 1 && totalSaved >= lv[i + 1]) i++;
  const names = ['Pemula', 'Penabung', 'Konsisten', 'Disiplin', 'Juragan', 'Sultan', 'Legenda'];
  const next = lv[i + 1]; return { level: i + 1, name: names[i], next, progress: next ? (totalSaved - lv[i]) / (next - lv[i]) : 1 };
}

// ---------- tagihan ----------
export function billOccurrences(b, from, to) {
  const out = []; let d = startOfDay(b.due_date);
  if (!b.repeat || b.repeat === 'none') { if (d >= startOfDay(from) && d <= to) out.push(d); return out; }
  let guard = 0;
  while (d < startOfDay(from) && guard++ < 1000) d = nextOcc(b, d);
  while (d <= to && guard++ < 2000) { out.push(d); d = nextOcc(b, d); }
  return out;
}
const nextOcc = (b, d) => (b.repeat === 'weekly' ? addDays(d, 7) : b.repeat === 'yearly' ? addMonths(d, 12) : addMonths(d, 1));
export const isPaid = (b, d) => (b.paid || []).includes(ymd(d));
export function upcomingBills(days = 30) {
  const now = startOfDay(new Date()), to = addDays(now, days);
  const out = [];
  for (const b of rows('bills')) {
    // termasuk yang terlambat (30 hari terakhir) dan belum dibayar
    for (const d of billOccurrences(b, addDays(now, -30), to)) if (!isPaid(b, d)) out.push({ bill: b, date: d, days: daysBetween(now, d) });
  }
  return out.sort((a, b) => a.date - b.date);
}

// ---------- deteksi pola impulsif (berbasis aturan, berjalan tanpa AI) ----------
const STRESS = ['stres', 'stress', 'capek', 'lelah', 'sedih', 'galau', 'bosan', 'kesel', 'kesal', 'marah', 'cemas', 'insecure', 'overthinking', 'burnout', 'kecewa', 'sendiri', 'putus', 'pusing', 'tertekan', 'anxious', 'sad', 'tired', 'bored', 'angry'];
const FOMO = ['fomo', 'diskon', 'flash sale', 'promo', 'checkout', 'co ', 'viral', 'trending', 'semua orang', 'temen udah', 'teman sudah', 'limited', 'cuma hari ini', 'sale', 'payday', 'tanggal kembar', '12.12', '11.11', 'harbolnas', 'racun', 'haul'];
export const journalFlags = (text = '') => {
  const s = ' ' + text.toLowerCase() + ' ';
  return { stress: STRESS.filter(w => s.includes(w)), fomo: FOMO.filter(w => s.includes(w)) };
};

export function impulseWarnings(now = new Date()) {
  const b = book(); if (!b || b.mode !== 'personal') return [];
  const custom = rows('categories');
  const exp = txs().filter(x => x.type === 'expense' && !x.goal_id);
  const kind = x => x.kind || kindOf(b, x.category, custom);
  const wants = exp.filter(x => kind(x) === 'want');
  const out = [];
  const d3 = addDays(now, -3), d30 = addDays(now, -33);
  // 1) lonjakan frekuensi belanja "keinginan"
  const recent = wants.filter(x => toDate(x.date) > d3 && toDate(x.date) <= now);
  const base = wants.filter(x => toDate(x.date) > d30 && toDate(x.date) <= d3);
  const baseRate = base.length / 10; // per 3 hari (30 hari = 10 jendela)
  if (recent.length >= 3 && recent.length > Math.max(1.5, baseRate * 2)) {
    out.push({ id: 'spike-' + ymd(now), level: 'high', title: t('Belanja "keinginan" melonjak'),
      text: t('{n} transaksi keinginan dalam 3 hari terakhir (biasanya sekitar {m}). Total {v}. Coba tahan pembelian berikutnya 24 jam dulu.', { n: recent.length, m: baseRate.toFixed(1), v: rpShort(sum(recent, x => x.amount)) }) });
  }
  // 2) jam rawan (22.00–03.59)
  const late = exp.filter(x => { const d = toDate(x.date), h = d.getHours(); return d > addDays(now, -7) && (h >= 22 || h < 4); });
  if (late.length >= 2) {
    out.push({ id: 'late-' + ymd(now), level: 'mid', title: t('Sering belanja larut malam'),
      text: t('{n} transaksi terjadi antara pukul 22.00–04.00 minggu ini ({v}). Saat lelah, keputusan belanja cenderung impulsif. Coba simpan dulu di daftar keinginan.', { n: late.length, v: rpShort(sum(late, x => x.amount)) }) });
  }
  // 3) jurnal stres/FOMO diikuti pengeluaran di atas wajar dalam 48 jam
  const amounts = exp.filter(x => toDate(x.date) > addDays(now, -90)).map(x => x.amount).sort((a, c) => a - c);
  const p75 = amounts.length ? amounts[Math.floor(amounts.length * 0.75)] : Infinity;
  for (const j of rows('journals').filter(j => toDate(j.date) > addDays(now, -7))) {
    const f = journalFlags(j.content);
    const flagged = f.stress.length || f.fomo.length || (j.mood && j.mood <= 2);
    if (!flagged) continue;
    const after = wants.filter(x => toDate(x.date) >= toDate(j.date) && toDate(x.date) <= addDays(j.date, 2) && x.amount >= p75);
    if (after.length) {
      const words = [...f.stress, ...f.fomo].slice(0, 3).join(', ');
      out.push({ id: 'journal-' + j.id, level: 'high', title: t('Emosi & belanja saling terkait'),
        text: t('Setelah jurnal {d}{w}, ada {n} pembelian keinginan di atas biasanya ({v}). Ini pola belanja emosional; beri jeda dan bicarakan perasaanmu dulu.', { d: ymd(j.date), w: words ? ` (“${words}”)` : '', n: after.length, v: rpShort(sum(after, x => x.amount)) }) });
      break;
    }
  }
  // 4) pos/amplop terlampaui
  const month = ym(now);
  for (const p of rows('pockets').filter(p => !p.archived && p.budget > 0)) {
    const s = pocketSpent(p.id, month);
    if (s > p.budget) out.push({ id: 'pocket-' + p.id + month, level: 'mid', title: t('Pos "{p}" terlampaui', { p: p.name }), text: t('Terpakai {s} dari alokasi {b} bulan ini.', { s: rpShort(s), b: rpShort(p.budget) }) });
    else if (s > p.budget * 0.85 && now.getDate() < 22) out.push({ id: 'pocket85-' + p.id + month, level: 'low', title: t('Pos "{p}" hampir habis', { p: p.name }), text: t('Sudah {x} terpakai padahal bulan baru berjalan {d} hari.', { x: pct(s / p.budget), d: now.getDate() }) });
  }
  // 5) porsi keinginan bulan ini melebihi batas
  const limit = Number(b.settings?.wants_limit) || 0.3;
  const mExp = exp.filter(x => ym(x.date) === month);
  const share = sum(mExp.filter(x => kind(x) === 'want'), x => x.amount) / (sum(mExp, x => x.amount) || 1);
  if (mExp.length >= 5 && share > limit) out.push({ id: 'share-' + month, level: 'mid', title: t('Porsi "keinginan" {x} bulan ini', { x: pct(share) }), text: t('Batas yang kamu tetapkan {l}. Kurangi jajan/belanja online agar target tabungan tetap jalan.', { l: pct(limit) }) });
  const dismissed = new Set(JSON.parse(localStorage.getItem('moneva.dismissed') || '[]'));
  return out.filter(w => !dismissed.has(w.id));
}
export function dismissWarning(id) {
  const s = new Set(JSON.parse(localStorage.getItem('moneva.dismissed') || '[]')); s.add(id);
  localStorage.setItem('moneva.dismissed', JSON.stringify([...s].slice(-200)));
}

// ---------- ringkasan untuk AI (agregat, tanpa data mentah berlebihan) ----------
export function aiContext() {
  const b = book(); if (!b) return {};
  const now = new Date(), y = now.getFullYear();
  const all = txs();
  const m = monthly(all, y);
  const last90 = all.filter(x => toDate(x.date) > addDays(now, -90));
  const ctx = {
    mode: b.mode, sector: b.sector, book: b.name, today: ymd(now), currency: 'IDR',
    monthly_income: m.inc.map(Math.round), monthly_expense: m.exp.map(Math.round),
    balance_total: Math.round(totalBalance()),
    top_expense_categories_90d: rank(last90.filter(x => x.type === 'expense'), x => x.category, x => x.amount, 8).map(r => ({ ...r, value: Math.round(r.value) })),
  };
  if (b.mode === 'personal') {
    const custom = rows('categories');
    ctx.wants_vs_needs_90d = rank(last90.filter(x => x.type === 'expense'), x => x.kind || kindOf(b, x.category, custom), x => x.amount);
    ctx.pockets = rows('pockets').map(p => ({ name: p.name, budget: p.budget, spent_this_month: Math.round(pocketSpent(p.id)) }));
    ctx.goals = rows('goals').map(g => ({ name: g.name, target: g.target, saved: Math.round(goalSaved(g)), deadline: g.deadline }));
    ctx.warnings = impulseWarnings().map(w => w.title);
    ctx.recent_journals = rows('journals').sort((a, c) => toDate(c.date) - toDate(a.date)).slice(0, 5).map(j => ({ date: ymd(j.date), mood: j.mood, text: (j.content || '').slice(0, 400) }));
    ctx.late_night_tx_30d = all.filter(x => x.type === 'expense' && toDate(x.date) > addDays(now, -30) && (toDate(x.date).getHours() >= 22 || toDate(x.date).getHours() < 4)).length;
  }
  if (b.mode === 'umkm') {
    const sales = last90.filter(isSale);
    ctx.sales_90d = Math.round(sum(sales, x => x.amount)); ctx.cogs_90d = Math.round(sum(sales, cogsOf));
    ctx.transactions_90d = sales.length;
    ctx.by_channel_90d = rank(sales, x => x.channel).map(r => ({ ...r, value: Math.round(r.value) }));
    const items = sales.flatMap(x => (x.items || []).map(i => ({ ...i, month: ym(x.date) })));
    ctx.top_products_90d = rank(items, i => i.name, i => i.qty * i.price, 10).map(r => ({ ...r, value: Math.round(r.value) }));
    ctx.weekday_sales_90d = [0, 1, 2, 3, 4, 5, 6].map(d => Math.round(sum(sales.filter(x => toDate(x.date).getDay() === d), x => x.amount)));
    ctx.hour_sales_90d = Object.fromEntries(Object.entries(groupBy(sales, x => toDate(x.date).getHours())).map(([h, l]) => [h, Math.round(sum(l, x => x.amount))]));
    ctx.next_move_rules = nextMoves().map(n => n.title + ': ' + n.text);
  }
  if (b.mode === 'bendahara') {
    ctx.org = b.settings || {};
    ctx.budget_vs_actual = rows('budgets').map(bg => ({ category: bg.category, budget: bg.amount, actual: Math.round(sum(all.filter(x => x.type === 'expense' && x.category === bg.category), x => x.amount)) }));
    ctx.income_sources = rank(all.filter(x => x.type === 'income'), x => x.category);
    ctx.by_division = rank(all.filter(x => x.type === 'expense'), x => x.division);
  }
  return ctx;
}

// ---------- rekomendasi "next move" UMKM (aturan) ----------
export function nextMoves(now = new Date()) {
  const b = book(); if (!b || b.mode !== 'umkm') return [];
  const sales = txs().filter(isSale);
  if (sales.length < 10) return [];
  const out = [];
  const inRange = (x, a, c) => { const d = toDate(x.date); return d > a && d <= c; };
  const p2 = sales.filter(x => inRange(x, addDays(now, -60), now));
  const p1 = sales.filter(x => inRange(x, addDays(now, -120), addDays(now, -60)));
  const items = (l) => rank(l.flatMap(x => x.items || []), i => i.name, i => i.qty * i.price);
  const a = new Map(items(p1).map(r => [r.label, r.value])), c = items(p2);
  // produk naik daun
  const rising = c.map(r => ({ ...r, g: a.get(r.label) ? r.value / a.get(r.label) - 1 : 0 })).filter(r => a.get(r.label) > 0 && r.value > 0).sort((x, y) => y.g - x.g)[0];
  if (rising && rising.g > 0.15) out.push({ icon: 'trend', title: t('Dorong produk yang naik daun'), text: t('{p} tumbuh {g} dibanding 2 bulan sebelumnya. Pastikan stok aman dan jadikan menu/produk unggulan di promosi.', { p: rising.label, g: pct(rising.g) }) });
  // margin rendah per kategori
  const prods = rows('products');
  const catOf = (n) => prods.find(p => p.name === n)?.category || '—';
  const allItems = sales.flatMap(x => x.items || []);
  const byCat = groupBy(allItems, i => i.category || catOf(i.name));
  const margins = Object.entries(byCat).map(([k, l]) => { const rev = sum(l, i => i.qty * i.price), cg = sum(l, i => i.qty * (i.cost || 0)); return { k, m: rev ? (rev - cg) / rev : 0, rev }; }).filter(x => x.rev > 0).sort((x, y) => x.m - y.m);
  if (margins[0] && margins[0].m < 0.45) out.push({ icon: 'scale', title: t('Tinjau harga kategori {k}', { k: margins[0].k }), text: t('Margin kotornya hanya {m}. Naikkan harga 5–10%, cari pemasok bahan yang lebih murah, atau buat paket bundling dengan kategori bermargin tinggi.', { m: pct(margins[0].m) }) });
  // channel berbiaya komisi tinggi
  const commission = ['GoFood', 'GrabFood', 'ShopeeFood', 'Shopee', 'Tokopedia', 'TikTok Shop'];
  const ch = rank(p2, x => x.channel); const tot = sum(ch, r => r.value) || 1;
  const online = sum(ch.filter(r => commission.includes(r.label)), r => r.value) / tot;
  if (online > 0.35) out.push({ icon: 'store', title: t('Kurangi ketergantungan pada marketplace/ojol'), text: t('{x} penjualan lewat platform berkomisi. Tawarkan pemesanan langsung (WA/website) dengan potongan kecil atau poin loyalitas agar margin lebih besar.', { x: pct(online) }) });
  // hari terlemah
  const wd = [0, 1, 2, 3, 4, 5, 6].map(d => sum(p2.filter(x => toDate(x.date).getDay() === d), x => x.amount));
  const open = wd.map((v, i) => [v, i]).filter(([v]) => v > 0);
  if (open.length >= 4) {
    const lo = open.reduce((m, x) => (x[0] < m[0] ? x : m)), hi = open.reduce((m, x) => (x[0] > m[0] ? x : m));
    const dn = (i) => t(['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][i]);
    if (hi[0] > lo[0] * 1.6) out.push({ icon: 'calendar', title: t('Hidupkan hari {d}', { d: dn(lo[1]) }), text: t('Penjualan hari {d} hanya {r} dari hari terbaik ({h}). Coba promo khusus hari itu, paket hemat, atau atur jadwal staf lebih ramping.', { d: dn(lo[1]), r: pct(lo[0] / hi[0]), h: dn(hi[1]) }) });
  }
  // produk lambat
  const slow = items(p2).slice(-3).reverse().filter(r => r.value > 0);
  if (slow.length >= 2) out.push({ icon: 'box', title: t('Evaluasi produk yang lambat laku'), text: t('{p} paling sedikit terjual 2 bulan terakhir. Pertimbangkan bundling, promo habiskan stok, atau ganti dengan varian baru.', { p: slow.map(r => r.label).join(', ') }) });
  // rasio biaya
  const opex = sum(txs().filter(x => x.type === 'expense' && inRange(x, addDays(now, -60), now)), x => x.amount);
  const rev2 = sum(p2, x => x.amount);
  if (rev2 && opex / rev2 > 0.45) out.push({ icon: 'alert', title: t('Biaya operasional tinggi'), text: t('Biaya operasional {x} dari penjualan 2 bulan terakhir. Periksa pos biaya terbesar di tab Operasional.', { x: pct(opex / rev2) }) });
  return out;
}
