// Mesin akuntansi Moneva (Bendahara & UMKM): siklus akuntansi lengkap.
//   Jurnal umum (otomatis dari buku kas + manual) → Buku besar → Neraca saldo
//   → Jurnal penyesuaian → NS setelah penyesuaian → Neraca lajur
//   → Laporan keuangan (format Umum atau Nirlaba/ISAK 35) → Jurnal penutup → NS setelah penutupan
// Kunci akun (bukan kode) disimpan di jurnal sehingga perubahan kode tidak merusak data.
import * as db from './db.js';
import { t } from './i18n.js';
import { categoriesFor } from './personas.js';
import { toDate, sum } from './util.js';

export const TYPES = {
  asset: { normal: 'debit', label: 'Aset', real: true },
  contra: { normal: 'credit', label: 'Kontra aset', real: true },
  liability: { normal: 'credit', label: 'Liabilitas', real: true },
  equity: { normal: 'credit', label: 'Ekuitas / Aset neto', real: true },
  drawing: { normal: 'debit', label: 'Prive', real: false },
  revenue: { normal: 'credit', label: 'Pendapatan', real: false },
  expense: { normal: 'debit', label: 'Beban', real: false },
  summary: { normal: 'credit', label: 'Ikhtisar', real: false },
};

export const accFormat = (book) => book?.settings?.acc_format || (book?.mode === 'umkm' ? 'umum' : 'nirlaba');
const EQUITY_OPEN = ['Kas Awal', 'Modal Awal', 'Setoran Modal'];

// ---------- bagan akun ----------
export function chartOfAccounts(book = db.book()) {
  const fmt = accFormat(book), umkm = book.mode === 'umkm';
  const out = [];
  const add = (key, code, name, type, extra = {}) => out.push({ key, code, name, type, normal: TYPES[type].normal, ...extra });
  db.rows('wallets').forEach((w, i) => add('w:' + w.id, w.kind === 'receivable' ? '1-209' : `1-1${String(i + 1).padStart(2, '0')}`, w.name, 'asset', { cash: w.kind !== 'receivable', auto: true, archived: w.archived }));
  add('std:piutang', '1-201', umkm ? 'Piutang Usaha' : 'Piutang', 'asset', { std: true });
  add('std:perlengkapan', '1-301', 'Perlengkapan', 'asset', { std: true });
  if (umkm) add('std:persediaan', '1-302', 'Persediaan Barang', 'asset', { std: true });
  add('std:dibayardimuka', '1-401', 'Beban Dibayar di Muka', 'asset', { std: true });
  add('std:peralatan', '1-501', 'Peralatan', 'asset', { std: true, fixed: true });
  add('std:akum', '1-502', 'Akumulasi Penyusutan Peralatan', 'contra', { std: true, fixed: true });
  add('std:utang', '2-101', umkm ? 'Utang Usaha' : 'Utang', 'liability', { std: true });
  add('std:bmhd', '2-102', 'Beban Masih Harus Dibayar', 'liability', { std: true });
  add('std:pdd', '2-103', 'Pendapatan Diterima di Muka', 'liability', { std: true });
  if (fmt === 'nirlaba') {
    add('std:equity', '3-101', 'Aset Neto Tanpa Pembatasan', 'equity', { std: true });
    add('std:andp', '3-102', 'Aset Neto Dengan Pembatasan', 'equity', { std: true, restricted: true });
    add('std:ikhtisar', '3-201', 'Ikhtisar Surplus/Defisit', 'summary', { std: true });
  } else {
    add('std:equity', '3-101', 'Modal Pemilik', 'equity', { std: true });
    add('std:prive', '3-102', 'Prive', 'drawing', { std: true });
    add('std:ikhtisar', '3-201', 'Ikhtisar Laba Rugi', 'summary', { std: true });
  }
  // kategori → akun pendapatan & beban (termasuk kategori yang hanya muncul di transaksi)
  const cats = categoriesFor(book, db.rows('categories'));
  const inc = cats.income.map(c => c.name).filter(n => !EQUITY_OPEN.includes(n));
  const exp = cats.expense.map(c => c.name);
  for (const x of db.rows('transactions')) {
    if (x.type === 'income' && x.category && !EQUITY_OPEN.includes(x.category) && !inc.includes(x.category)) inc.push(x.category);
    if (x.type === 'expense' && x.category && !exp.includes(x.category)) exp.push(x.category);
  }
  const restricted = new Set(fmt === 'nirlaba' ? (book.settings?.acc_restricted || []) : []);
  inc.forEach((n, i) => add('r:' + n, `4-1${String(i + 1).padStart(2, '0')}`, n, 'revenue', { auto: true, restricted: restricted.has('r:' + n) }));
  exp.forEach((n, i) => add('e:' + n, `5-1${String(i + 1).padStart(2, '0')}`, n, 'expense', { auto: true }));
  add('std:bperlengkapan', '5-901', 'Beban Perlengkapan', 'expense', { std: true });
  add('std:bpenyusutan', '5-902', 'Beban Penyusutan Peralatan', 'expense', { std: true });
  for (const a of db.rows('accounts')) add('c:' + a.id, a.code || '9-999', a.name, a.type, { custom: true, id: a.id, restricted: !!a.restricted, archived: a.archived });
  return out.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
}
export const accMap = (coa) => Object.fromEntries(coa.map(a => [a.key, a]));
export const accLabel = (a) => (a ? `${a.code} · ${t(a.name)}` : '—');

// ---------- jurnal ----------
// Jurnal otomatis dari buku kas. Bila transaksi sangat banyak, diringkas per hari.
export function autoEntries(book = db.book(), { aggregate = 'auto' } = {}) {
  const list = db.rows('transactions').filter(x => x.type !== 'transfer' || x.to_wallet_id).sort((a, b) => toDate(a.date) - toDate(b.date));
  const entries = [];
  // saldo awal dompet
  const first = list[0] ? toDate(list[0].date) : new Date();
  const openDate = new Date(first.getFullYear(), 0, 1).toISOString();
  for (const w of db.rows('wallets')) if (Number(w.opening)) entries.push({ id: 'open:' + w.id, auto: true, kind: 'umum', date: openDate, ref_no: 'SA', memo: t('Saldo awal {w}', { w: w.name }), lines: [{ acc: 'w:' + w.id, debit: +w.opening, credit: 0 }, { acc: 'std:equity', debit: 0, credit: +w.opening }] });
  const raw = list.map(x => {
    let lines;
    if (x.type === 'income') lines = [{ acc: 'w:' + x.wallet_id, debit: x.amount, credit: 0 }, { acc: EQUITY_OPEN.includes(x.category) ? 'std:equity' : 'r:' + (x.category || 'Lainnya'), debit: 0, credit: x.amount }];
    else if (x.type === 'expense') lines = [{ acc: 'e:' + (x.category || 'Lainnya'), debit: x.amount, credit: 0 }, { acc: 'w:' + x.wallet_id, debit: 0, credit: x.amount }];
    else lines = [{ acc: 'w:' + x.to_wallet_id, debit: x.amount, credit: 0 }, { acc: 'w:' + x.wallet_id, debit: 0, credit: x.amount }];
    return { id: 'tx:' + x.id, tx: x.id, auto: true, kind: 'umum', date: x.date, ref_no: x.ref_no || '', memo: x.note || x.merchant || t(x.category || ''), lines };
  });
  const big = aggregate === true || (aggregate === 'auto' && raw.length > 400);
  if (!big) return entries.concat(raw);
  const groups = new Map();
  for (const e of raw) {
    const d = toDate(e.date); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const k = day + '|' + e.lines.map(l => l.acc).join('>');
    let g = groups.get(k);
    if (!g) { g = { id: 'agg:' + k, auto: true, agg: 0, kind: 'umum', date: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString(), ref_no: 'BK', memo: '', lines: e.lines.map(l => ({ ...l, debit: 0, credit: 0 })) }; groups.set(k, g); }
    g.agg++; e.lines.forEach((l, i) => { g.lines[i].debit += l.debit; g.lines[i].credit += l.credit; });
  }
  for (const g of groups.values()) { const cr = g.lines.find(l => l.credit)?.acc || ''; g.memo = t('Rekap {n} transaksi kas', { n: g.agg }) + (cr.startsWith('r:') || cr.startsWith('e:') ? ' · ' + t(cr.slice(2)) : ''); }
  // nama kategori beban ada di baris debit
  for (const g of groups.values()) { const dr = g.lines.find(l => l.debit)?.acc || ''; if (dr.startsWith('e:')) g.memo = t('Rekap {n} transaksi kas', { n: g.agg }) + ' · ' + t(dr.slice(2)); }
  return entries.concat([...groups.values()]);
}
export const manualEntries = (kind) => db.rows('ledger').filter(e => !kind || e.kind === kind).map(e => ({ ...e, lines: (e.lines || []).map(l => ({ acc: l.acc, debit: +l.debit || 0, credit: +l.credit || 0 })) }));
export const balanced = (lines) => Math.abs(sum(lines, l => l.debit) - sum(lines, l => l.credit)) < 0.5 && sum(lines, l => l.debit) > 0;

// ---------- perhitungan siklus untuk tahun buku ----------
export function cycle(year, book = db.book()) {
  const coa = chartOfAccounts(book), map = accMap(coa), fmt = accFormat(book);
  const start = new Date(year, 0, 1), end = new Date(year + 1, 0, 1);
  const inY = (e) => { const d = toDate(e.date); return d >= start && d < end; };
  const before = (e) => toDate(e.date) < start;
  const ensure = (key) => { if (!map[key]) { const a = { key, code: '9-999', name: key.replace(/^[a-z]+:/, ''), type: key.startsWith('r:') ? 'revenue' : key.startsWith('e:') ? 'expense' : 'asset' }; a.normal = TYPES[a.type].normal; map[key] = a; coa.push(a); } return map[key]; };
  const auto = autoEntries(book);
  const manual = manualEntries();
  const all = auto.concat(manual);
  // saldo awal (tutup buku tahun-tahun sebelumnya)
  const open = {};
  const post = (bal, e) => e.lines.forEach(l => { ensure(l.acc); bal[l.acc] = (bal[l.acc] || 0) + (l.debit || 0) - (l.credit || 0); });
  const prior = {}; all.filter(before).forEach(e => post(prior, e));
  let retained = 0, restrictedRet = 0;
  for (const [k, v] of Object.entries(prior)) {
    const a = map[k];
    if (TYPES[a.type].real) open[k] = (open[k] || 0) + v;
    else if (a.type === 'revenue' && a.restricted && fmt === 'nirlaba') restrictedRet += v;
    else if (a.type !== 'summary') retained += v;
  }
  if (retained) open['std:equity'] = (open['std:equity'] || 0) + retained;
  if (restrictedRet) open['std:andp'] = (open['std:andp'] || 0) + restrictedRet;
  const ju = all.filter(e => inY(e) && e.kind !== 'penyesuaian').sort((a, b) => toDate(a.date) - toDate(b.date));
  const ajp = manual.filter(e => inY(e) && e.kind === 'penyesuaian').sort((a, b) => toDate(a.date) - toDate(b.date));
  const bal1 = { ...open }; ju.forEach(e => post(bal1, e));
  const bal2 = { ...bal1 }; ajp.forEach(e => post(bal2, e));
  const accs = coa.filter(a => a.type !== 'summary');
  const row = (bal) => accs.map(a => { const v = bal[a.key] || 0; return { a, debit: v > 0.0001 ? v : 0, credit: v < -0.0001 ? -v : 0, net: v }; }).filter(r => r.debit || r.credit);
  const ns = row(bal1), nssp = row(bal2);
  const adj = {}; ajp.forEach(e => e.lines.forEach(l => { adj[l.acc] = adj[l.acc] || { debit: 0, credit: 0 }; adj[l.acc].debit += l.debit; adj[l.acc].credit += l.credit; }));
  // laba/surplus
  const nominal = (type) => nssp.filter(r => r.a.type === type);
  const rev = nominal('revenue'), expn = nominal('expense');
  const revTotal = sum(rev, r => r.credit - r.debit), expTotal = sum(expn, r => r.debit - r.credit);
  const revUnrestricted = sum(rev.filter(r => !(fmt === 'nirlaba' && r.a.restricted)), r => r.credit - r.debit);
  const revRestricted = revTotal - revUnrestricted;
  const net = revTotal - expTotal;
  const drawing = sum(nominal('drawing'), r => r.debit - r.credit);
  // neraca lajur
  const lajur = accs.map(a => {
    const n = bal1[a.key] || 0, f = bal2[a.key] || 0, j = adj[a.key] || { debit: 0, credit: 0 };
    if (!n && !f && !j.debit && !j.credit) return null;
    const nom = !TYPES[a.type].real && a.type !== 'drawing';
    const d = f > 0 ? f : 0, c = f < 0 ? -f : 0;
    return { a, ns: [n > 0 ? n : 0, n < 0 ? -n : 0], ajp: [j.debit, j.credit], nssp: [d, c], lr: nom ? [d, c] : [0, 0], nrc: nom ? [0, 0] : [d, c] };
  }).filter(Boolean);
  // jurnal penutup
  const jp = [];
  const ik = 'std:ikhtisar', eq = 'std:equity';
  const d0 = new Date(year, 11, 31, 23, 0).toISOString();
  if (rev.length) jp.push({ ref_no: 'JP-1', date: d0, memo: t('Menutup akun pendapatan'), lines: [...rev.map(r => ({ acc: r.a.key, debit: r.credit - r.debit, credit: 0 })), ...(fmt === 'nirlaba' && revRestricted ? [{ acc: 'std:andp', debit: 0, credit: revRestricted }] : []), { acc: ik, debit: 0, credit: revUnrestricted }].filter(l => l.debit || l.credit) });
  if (expn.length) jp.push({ ref_no: 'JP-2', date: d0, memo: t('Menutup akun beban'), lines: [{ acc: ik, debit: expTotal, credit: 0 }, ...expn.map(r => ({ acc: r.a.key, debit: 0, credit: r.debit - r.credit }))] });
  const netU = revUnrestricted - expTotal;
  if (Math.abs(netU) > 0.0001) jp.push({ ref_no: 'JP-3', date: d0, memo: fmt === 'nirlaba' ? (netU >= 0 ? t('Menutup surplus ke aset neto') : t('Menutup defisit ke aset neto')) : (netU >= 0 ? t('Menutup laba ke modal') : t('Menutup rugi ke modal')), lines: netU >= 0 ? [{ acc: ik, debit: netU, credit: 0 }, { acc: eq, debit: 0, credit: netU }] : [{ acc: eq, debit: -netU, credit: 0 }, { acc: ik, debit: 0, credit: -netU }] });
  if (drawing > 0.0001) jp.push({ ref_no: 'JP-4', date: d0, memo: t('Menutup akun prive'), lines: [{ acc: eq, debit: drawing, credit: 0 }, { acc: 'std:prive', debit: 0, credit: drawing }] });
  const bal3 = { ...bal2 }; jp.forEach(e => post(bal3, e));
  const nsst = row(bal3).filter(r => TYPES[r.a.type].real);
  // ekuitas
  const eqOpen = -(open[eq] || 0) + 0;
  const eqAdded = -sum(ju.flatMap(e => e.lines).filter(l => l.acc === eq), l => (l.debit || 0) - (l.credit || 0));
  const andpOpen = -(open['std:andp'] || 0);
  const andpAdded = -sum(ju.concat(ajp).flatMap(e => e.lines).filter(l => l.acc === 'std:andp'), l => (l.debit || 0) - (l.credit || 0));
  // arus kas (metode langsung)
  const cashKeys = new Set(coa.filter(a => a.cash).map(a => a.key));
  const cf = { operasi: {}, investasi: {}, pendanaan: {} };
  let openCash = 0;
  for (const e of ju.concat(ajp)) {
    if (String(e.id || '').startsWith('open:')) { openCash += sum(e.lines.filter(l => cashKeys.has(l.acc)), l => l.debit - l.credit); continue; }
    const cashNet = sum(e.lines.filter(l => cashKeys.has(l.acc)), l => l.debit - l.credit);
    if (Math.abs(cashNet) < 0.0001) continue;
    const others = e.lines.filter(l => !cashKeys.has(l.acc));
    const tot = sum(others, l => Math.abs(l.debit - l.credit)) || 1;
    for (const l of others) {
      const a = map[l.acc]; const share = cashNet * Math.abs(l.debit - l.credit) / tot;
      const sec = a.fixed ? 'investasi' : (a.type === 'equity' || a.type === 'drawing') ? 'pendanaan' : 'operasi';
      const label = (share >= 0 ? t('Penerimaan: {a}', { a: t(a.name) }) : t('Pembayaran: {a}', { a: t(a.name) }));
      cf[sec][label] = (cf[sec][label] || 0) + share;
    }
  }
  const cashOpen = sum([...cashKeys], k => open[k] || 0) + openCash;
  const cashEnd = sum([...cashKeys], k => bal2[k] || 0);
  return { year, fmt, coa, map, open, ju, ajp, ns, nssp, lajur, jp, nsst, bal1, bal2, bal3, rev, expn, revTotal, expTotal, revUnrestricted, revRestricted, net, netU, drawing, eqOpen, eqAdded, andpOpen, andpAdded, cf, cashOpen, cashEnd };
}

// saldo akun per tahun untuk buku besar
export function ledgerFor(c, key) {
  const a = c.map[key]; if (!a) return null;
  const sign = a.normal === 'debit' ? 1 : -1;
  let bal = (c.open[key] || 0) * sign;
  const rows = [{ date: new Date(c.year, 0, 1).toISOString(), memo: t('Saldo awal'), ref_no: '', debit: 0, credit: 0, bal, opening: true }];
  for (const e of c.ju.concat(c.ajp).sort((x, y) => toDate(x.date) - toDate(y.date))) {
    for (const l of e.lines) if (l.acc === key) { bal += ((l.debit || 0) - (l.credit || 0)) * sign; rows.push({ date: e.date, memo: e.memo, ref_no: e.ref_no || (e.kind === 'penyesuaian' ? 'AJP' : ''), debit: l.debit || 0, credit: l.credit || 0, bal, ajp: e.kind === 'penyesuaian' }); }
  }
  return { a, rows, end: bal };
}

// ---------- template jurnal penyesuaian ----------
export const AJP_TEMPLATES = {
  perlengkapan: { label: 'Perlengkapan terpakai', hint: 'Isi sisa perlengkapan menurut hitungan fisik di akhir periode. Selisihnya dicatat sebagai beban.' },
  penyusutan: { label: 'Penyusutan peralatan', hint: 'Metode garis lurus: (harga perolehan − nilai sisa) ÷ umur manfaat × bulan pemakaian ÷ 12.' },
  dibayardimuka: { label: 'Beban dibayar di muka yang sudah lewat', hint: 'Bagian sewa/asuransi/langganan yang dibayar di muka dan sudah terpakai periode ini.' },
  pdd: { label: 'Pendapatan diterima di muka yang sudah menjadi hak', hint: 'Uang yang diterima lebih dulu dan jasanya sudah diberikan periode ini.' },
  bmhd: { label: 'Beban yang masih harus dibayar', hint: 'Beban periode ini yang belum dibayar (mis. honor, listrik, gaji terutang).' },
  piutangpendapatan: { label: 'Pendapatan yang masih harus diterima', hint: 'Pendapatan periode ini yang uangnya belum diterima.' },
  manual: { label: 'Isi manual', hint: 'Tulis sendiri akun debit dan kredit.' },
};
export function templateLines(kind, v, c) {
  const amt = Math.max(0, Math.round(+v.amount || 0));
  switch (kind) {
    case 'perlengkapan': { const saldo = (c.bal1['std:perlengkapan'] || 0); const used = Math.max(0, Math.round(saldo - (+v.physical || 0))); return [{ acc: 'std:bperlengkapan', debit: used, credit: 0 }, { acc: 'std:perlengkapan', debit: 0, credit: used }]; }
    case 'penyusutan': { const d = Math.round(Math.max(0, (+v.cost || 0) - (+v.residual || 0)) / Math.max(1, +v.life || 1) * Math.min(12, Math.max(0, +v.months || 12)) / 12); return [{ acc: 'std:bpenyusutan', debit: d, credit: 0 }, { acc: 'std:akum', debit: 0, credit: d }]; }
    case 'dibayardimuka': return [{ acc: v.target, debit: amt, credit: 0 }, { acc: 'std:dibayardimuka', debit: 0, credit: amt }];
    case 'pdd': return [{ acc: 'std:pdd', debit: amt, credit: 0 }, { acc: v.target, debit: 0, credit: amt }];
    case 'bmhd': return [{ acc: v.target, debit: amt, credit: 0 }, { acc: 'std:bmhd', debit: 0, credit: amt }];
    case 'piutangpendapatan': return [{ acc: 'std:piutang', debit: amt, credit: 0 }, { acc: v.target, debit: 0, credit: amt }];
    default: return v.lines || [];
  }
}
export function nextLedgerRef(kind) {
  const prefix = kind === 'penyesuaian' ? 'AJP-' : 'JU-';
  const n = Math.max(0, ...db.rows('ledger').filter(e => (e.ref_no || '').startsWith(prefix)).map(e => parseInt(e.ref_no.slice(prefix.length), 10) || 0));
  return prefix + String(n + 1).padStart(3, '0');
}
