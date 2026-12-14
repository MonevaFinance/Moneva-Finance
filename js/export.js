// "Aesthetic Auto-Spreadsheet": membangun file Excel bergaya (palet Moneva), berumus dinamis,
// dengan grafik asli Excel — berbeda per mode: Personal, Bendahara (BKU, Buku Besar, LPJ), UMKM.
import * as db from './db.js';
import { t } from './i18n.js';
import { Workbook, absRange, ref, col } from './xlsx.js';
import { txs, isSale, cogsOf, walletBalance, goalSaved, pocketSpent, rank } from './analytics.js';
import { kindOf, UMKM } from './personas.js';
import { mLong, mName, sum, toDate, ym, fmtDate } from './util.js';

const P = { plum: '6E2A64', plum2: '8A3A7C', gold: 'B8933A', goldSoft: 'F3E6C6', terra: 'BA603E', sage: '7FA35B', cream: 'FBF5F0', paper: 'FFFCF8', line: 'EADBCF', ink: '2A1824', muted: '8C7884', lav: '8C8FD0', pink: 'D48FC3' };
const MONEY = '"Rp" #,##0;[Red]-"Rp" #,##0;"–"';
const S = {
  band: { font: { b: true, sz: 20, color: 'FFFFFF', name: 'Georgia' }, fill: P.plum, align: { v: 'center', indent: 1 } },
  bandSub: { font: { i: true, sz: 11, color: 'F3E6C6', name: 'Georgia' }, fill: P.plum, align: { v: 'center', indent: 1 } },
  info: { font: { sz: 9, color: P.muted, i: true }, align: { indent: 1 } },
  h: { font: { b: true, sz: 10, color: 'FFFFFF' }, fill: P.plum2, align: { h: 'center', v: 'center', wrap: true }, border: { bottom: 'medium', color: P.gold } },
  section: { font: { b: true, sz: 13, color: P.plum, name: 'Georgia' }, border: { bottom: 'thin', color: P.gold } },
  cell: { border: { bottom: 'hair', color: P.line } },
  cellZ: { fill: P.cream, border: { bottom: 'hair', color: P.line } },
  money: { numFmt: MONEY, border: { bottom: 'hair', color: P.line } },
  moneyZ: { numFmt: MONEY, fill: P.cream, border: { bottom: 'hair', color: P.line } },
  date: { numFmt: 'dd mmm yyyy', border: { bottom: 'hair', color: P.line }, align: { h: 'left' } },
  dateZ: { numFmt: 'dd mmm yyyy', fill: P.cream, border: { bottom: 'hair', color: P.line }, align: { h: 'left' } },
  int: { numFmt: '#,##0', border: { bottom: 'hair', color: P.line }, align: { h: 'center' } },
  intZ: { numFmt: '#,##0', fill: P.cream, border: { bottom: 'hair', color: P.line }, align: { h: 'center' } },
  pct: { numFmt: '0.0%', border: { bottom: 'hair', color: P.line }, align: { h: 'center' } },
  pctZ: { numFmt: '0.0%', fill: P.cream, border: { bottom: 'hair', color: P.line }, align: { h: 'center' } },
  tot: { font: { b: true, color: P.plum }, fill: P.goldSoft, border: { top: 'medium', bottom: 'thin', color: P.gold } },
  totMoney: { font: { b: true, color: P.plum }, fill: P.goldSoft, numFmt: MONEY, border: { top: 'medium', bottom: 'thin', color: P.gold } },
  totPct: { font: { b: true, color: P.plum }, fill: P.goldSoft, numFmt: '0.0%', align: { h: 'center' }, border: { top: 'medium', bottom: 'thin', color: P.gold } },
  totInt: { font: { b: true, color: P.plum }, fill: P.goldSoft, numFmt: '#,##0', align: { h: 'center' }, border: { top: 'medium', bottom: 'thin', color: P.gold } },
  kLabel: { font: { b: true, sz: 8, color: P.gold }, fill: 'F8EFE8', align: { indent: 1, v: 'bottom' }, border: { top: 'thick', color: P.gold } },
  kVal: { font: { b: true, sz: 16, color: P.plum }, fill: 'F8EFE8', numFmt: MONEY, align: { indent: 1, v: 'center' } },
  kValPct: { font: { b: true, sz: 16, color: P.plum }, fill: 'F8EFE8', numFmt: '0.0%', align: { indent: 1, v: 'center' } },
  kValInt: { font: { b: true, sz: 16, color: P.plum }, fill: 'F8EFE8', numFmt: '#,##0', align: { indent: 1, v: 'center' } },
  kSub: { font: { sz: 8, color: P.muted, i: true }, fill: 'F8EFE8', align: { indent: 1, v: 'top' } },
  text: { font: { sz: 10, color: P.ink }, align: { wrap: true, v: 'top' } },
  bold: { font: { b: true, color: P.ink } },
  sign: { font: { sz: 10, color: P.ink }, align: { h: 'center' } },
  signName: { font: { b: true, sz: 10, color: P.ink }, align: { h: 'center' }, border: { top: 'thin', color: P.ink } },
};
const z = (base, i) => S[base + (i % 2 ? 'Z' : '')] || S[base];

function band(ws, title, sub, width) {
  ws.set(0, 0, title, S.band).fill(0, 1, 0, width - 1, S.band).merge(0, 0, 0, width - 1).height(0, 36);
  ws.set(1, 0, sub, S.bandSub).fill(1, 1, 1, width - 1, S.bandSub).merge(1, 0, 1, width - 1).height(1, 22);
  ws.set(2, 0, t('Dibuat otomatis oleh Moneva · {d}', { d: fmtDate(new Date(), true) }), S.info).merge(2, 0, 2, width - 1);
}
function header(ws, r, labels) { ws.row(r, labels, S.h); ws.height(r, 30); }
function kpiCard(ws, r, c, label, value, style, sub, formula) {
  ws.set(r, c, label.toUpperCase(), S.kLabel).set(r, c + 1, null, S.kLabel).merge(r, c, r, c + 1);
  ws.set(r + 1, c, value, style, formula).set(r + 1, c + 1, null, style).merge(r + 1, c, r + 1, c + 1);
  ws.set(r + 2, c, sub || '', S.kSub).set(r + 2, c + 1, null, S.kSub).merge(r + 2, c, r + 2, c + 1);
  ws.height(r + 1, 30);
}
const q = (name) => `'${name.replace(/'/g, "''")}'`;

export async function buildWorkbook(year) {
  const b = db.book();
  const wb = new Workbook({ title: `${b.name} ${year}`, author: 'Moneva' });
  const all = txs().filter(x => toDate(x.date).getFullYear() === year).sort((a, c) => toDate(a.date) - toDate(c.date));
  const wname = (id) => db.byId('wallets', id)?.name || '';
  const typeLbl = { income: t('Pemasukan'), expense: t('Pengeluaran'), transfer: t('Transfer') };
  const custom = db.rows('categories');

  const N = { sum: t('Ringkasan'), tx: b.mode === 'bendahara' ? t('Buku Kas Umum') : t('Transaksi'), cat: t('Per Kategori') };
  const summary = wb.sheet(N.sum, { tab: P.plum });
  // ---------- Transaksi / BKU ----------
  const tx = wb.sheet(N.tx, { tab: P.gold });
  let extra = [], extraVal = [];
  if (b.mode === 'personal') { extra = [t('Pos'), t('Jenis belanja'), t('Tempat')]; extraVal = (x) => [db.byId('pockets', x.pocket_id)?.name || '', x.type === 'expense' ? t({ need: 'Kebutuhan', want: 'Keinginan', saving: 'Tabungan' }[x.kind || kindOf(b, x.category, custom)] || '') : '', x.merchant || '']; }
  if (b.mode === 'bendahara') { extra = [t('No. Bukti'), t('Bidang'), t('Pihak')]; extraVal = (x) => [x.ref_no || '', x.division || '', x.channel || x.merchant || '']; }
  if (b.mode === 'umkm') { extra = [t('Channel'), t('Metode bayar'), t('Sesi'), t('Pelanggan')]; extraVal = (x) => [x.channel || '', x.method || '', t(x.division || ''), x.customer || '']; }
  const txCols = [t('Tanggal'), t('Bulan'), t('Jenis'), t('Kategori / Akun'), t('Dompet'), t('Keterangan'), t('Masuk'), t('Keluar'), t('Saldo berjalan'), ...extra];
  const W = txCols.length;
  band(tx, b.mode === 'bendahara' ? t('Buku Kas Umum') : t('Catatan Transaksi'), `${b.name} · ${t('Tahun')} ${year}`, W);
  header(tx, 3, txCols);
  const R0 = 4;
  all.forEach((x, i) => {
    const r = R0 + i, R = r + 1;
    tx.set(r, 0, toDate(x.date), z('date', i)).set(r, 1, toDate(x.date).getMonth() + 1, z('int', i), `MONTH(A${R})`)
      .set(r, 2, typeLbl[x.type], z('cell', i)).set(r, 3, x.type === 'transfer' ? `${wname(x.wallet_id)} → ${wname(x.to_wallet_id)}` : t(x.category || ''), z('cell', i))
      .set(r, 4, wname(x.wallet_id), z('cell', i)).set(r, 5, x.note || (x.items || []).map(it => `${it.qty}× ${it.name}`).join(', ') || x.merchant || '', z('cell', i))
      .set(r, 6, x.type === 'income' ? x.amount : 0, z('money', i)).set(r, 7, x.type === 'expense' ? x.amount : 0, z('money', i))
      .set(r, 8, null, z('money', i), i === 0 ? `G${R}-H${R}` : `I${R - 1}+G${R}-H${R}`);
    if (extra.length) extraVal(x).forEach((v, k) => tx.set(r, 9 + k, v, z('cell', i)));
  });
  const RL = R0 + all.length - 1, last = Math.max(R0, RL) + 1; // nomor baris Excel terakhir
  const tr = RL + 1;
  tx.set(tr, 0, t('JUMLAH'), S.tot).fill(tr, 1, tr, 5, S.tot).set(tr, 6, null, S.totMoney, `SUM(G${R0 + 1}:G${last})`).set(tr, 7, null, S.totMoney, `SUM(H${R0 + 1}:H${last})`).set(tr, 8, null, S.totMoney, `G${tr + 1}-H${tr + 1}`).fill(tr, 9, tr, W - 1, S.tot);
  tx.cols([13, 7, 12, 22, 16, 36, 15, 15, 16, ...extra.map(() => 16)]).freeze(4, 1).autoFilter(3, 0, Math.max(4, RL), W - 1);
  const T = q(N.tx), rng = (c) => `${T}!$${c}$${R0 + 1}:$${c}$${last}`;

  // ---------- Per Kategori ----------
  const cat = wb.sheet(N.cat, { tab: P.terra });
  band(cat, t('Rekap per Kategori'), `${b.name} · ${year}`, 5);
  const expCats = rank(all.filter(x => x.type === 'expense'), x => t(x.category || '')), incCats = rank(all.filter(x => x.type === 'income'), x => t(x.category || ''));
  header(cat, 3, [t('Kategori'), t('Jenis'), t('Jumlah'), t('Porsi'), t('Transaksi')]);
  let r = 4; const expStart = r;
  expCats.forEach((c, i) => { const R = r + 1; cat.row(r, [c.label, t('Pengeluaran')], z('cell', i)).set(r, 2, c.value, z('money', i), `SUMIFS(${rng('H')},${rng('D')},A${R})`).set(r, 3, null, z('pct', i), `IFERROR(C${R}/SUM($C$${expStart + 1}:$C$${expStart + expCats.length}),0)`).set(r, 4, null, z('int', i), `COUNTIFS(${rng('D')},A${R},${rng('C')},"${typeLbl.expense}")`); r++; });
  const expEnd = r - 1;
  cat.set(r, 0, t('Total pengeluaran'), S.tot).set(r, 1, null, S.tot).set(r, 2, null, S.totMoney, `SUM(C${expStart + 1}:C${Math.max(expStart + 1, r)})`).set(r, 3, 1, S.totPct).set(r, 4, null, S.totInt, `SUM(E${expStart + 1}:E${Math.max(expStart + 1, r)})`); r += 2;
  const incStart = r;
  incCats.forEach((c, i) => { const R = r + 1; cat.row(r, [c.label, t('Pemasukan')], z('cell', i)).set(r, 2, c.value, z('money', i), `SUMIFS(${rng('G')},${rng('D')},A${R})`).set(r, 3, null, z('pct', i), `IFERROR(C${R}/SUM($C$${incStart + 1}:$C$${incStart + incCats.length}),0)`).set(r, 4, null, z('int', i), `COUNTIFS(${rng('D')},A${R},${rng('C')},"${typeLbl.income}")`); r++; });
  cat.set(r, 0, t('Total pemasukan'), S.tot).set(r, 1, null, S.tot).set(r, 2, null, S.totMoney, `SUM(C${incStart + 1}:C${Math.max(incStart + 1, r)})`).set(r, 3, 1, S.totPct).set(r, 4, null, S.totInt, `SUM(E${incStart + 1}:E${Math.max(incStart + 1, r)})`);
  cat.cols([28, 14, 18, 10, 11]).freeze(4, 0);
  if (expCats.length) cat.chart({ type: 'doughnut', title: t('Komposisi Pengeluaran'), cats: absRange(N.cat, expStart, 0, Math.min(expEnd, expStart + 7), 0), series: [{ name: t('Pengeluaran'), ref: absRange(N.cat, expStart, 2, Math.min(expEnd, expStart + 7), 2), color: P.plum }], colors: [P.plum, P.gold, P.terra, P.sage, P.lav, P.pink, '5E7F94', 'C9A86A'], from: [6, 3], to: [13, 22] });

  // ---------- Ringkasan ----------
  band(summary, `${b.name}`, b.mode === 'umkm' ? t('Laporan Kinerja Usaha · {y}', { y: year }) : b.mode === 'bendahara' ? `${b.settings?.event || t('Laporan Keuangan Organisasi')} · ${year}` : t('Laporan Keuangan Pribadi · {y}', { y: year }), 10);
  summary.cols([14, 14, 14, 14, 14, 14, 14, 14, 14, 14]);
  const mRow = 9;
  // tabel bulanan
  summary.set(mRow - 1, 0, t('Arus kas bulanan'), S.section).fill(mRow - 1, 1, mRow - 1, 3, S.section);
  header(summary, mRow, [t('Bulan'), t('Masuk'), t('Keluar'), t('Selisih')]);
  for (let m = 0; m < 12; m++) {
    const rr = mRow + 1 + m, R = rr + 1;
    summary.set(rr, 0, mLong(m), z('cell', m)).set(rr, 1, null, z('money', m), `SUMIFS(${rng('G')},${rng('B')},${m + 1})`).set(rr, 2, null, z('money', m), `SUMIFS(${rng('H')},${rng('B')},${m + 1})`).set(rr, 3, null, z('money', m), `B${R}-C${R}`);
  }
  const mt = mRow + 13;
  summary.set(mt, 0, t('Total'), S.tot).set(mt, 1, null, S.totMoney, `SUM(B${mRow + 2}:B${mRow + 13})`).set(mt, 2, null, S.totMoney, `SUM(C${mRow + 2}:C${mRow + 13})`).set(mt, 3, null, S.totMoney, `B${mt + 1}-C${mt + 1}`);
  summary.chart({ type: 'bar', title: t('Masuk vs Keluar per Bulan'), cats: absRange(N.sum, mRow + 1, 0, mRow + 12, 0), series: [{ name: t('Masuk'), ref: absRange(N.sum, mRow + 1, 1, mRow + 12, 1), color: P.gold }, { name: t('Keluar'), ref: absRange(N.sum, mRow + 1, 2, mRow + 12, 2), color: P.plum }], from: [4, mRow - 1], to: [10, mRow + 14] });
  const totIn = `SUM(${rng('G')})`, totOut = `SUM(${rng('H')})`;
  const I = sum(all.filter(x => x.type === 'income'), x => x.amount), E = sum(all.filter(x => x.type === 'expense'), x => x.amount);

  if (b.mode === 'personal') {
    const savCat = t('Tabungan & Target');
    kpiCard(summary, 4, 0, t('Pemasukan'), I, S.kVal, t('total setahun'), totIn);
    kpiCard(summary, 4, 2, t('Pengeluaran'), E, S.kVal, t('termasuk setoran tabungan'), totOut);
    kpiCard(summary, 4, 4, t('Ditabung'), null, S.kVal, t('setoran ke target'), `SUMIFS(${rng('H')},${rng('D')},"${savCat}")-SUMIFS(${rng('G')},${rng('D')},"${savCat}")`);
    kpiCard(summary, 4, 6, t('Rasio menabung'), null, S.kValPct, t('ditabung ÷ pemasukan'), `IFERROR(E6/A6,0)`);
    kpiCard(summary, 4, 8, t('Saldo dompet kini'), sum(db.rows('wallets').filter(w => !w.archived), w => walletBalance(w)), S.kVal, t('semua dompet'));
    // Kebutuhan vs keinginan
    const kv = mt + 3;
    summary.set(kv - 1, 0, t('Kebutuhan vs Keinginan'), S.section).fill(kv - 1, 1, kv - 1, 3, S.section);
    header(summary, kv, [t('Jenis'), t('Jumlah'), t('Porsi')]);
    [t('Kebutuhan'), t('Keinginan'), t('Tabungan')].forEach((k, i) => { const R = kv + 2 + i; summary.set(kv + 1 + i, 0, k, z('cell', i)).set(kv + 1 + i, 1, null, z('money', i), `SUMIFS(${rng('H')},${T}!$K$${R0 + 1}:$K$${last},A${R})`).set(kv + 1 + i, 2, null, z('pct', i), `IFERROR(B${R}/SUM($B$${kv + 2}:$B$${kv + 4}),0)`); });
    summary.chart({ type: 'doughnut', title: t('Kebutuhan vs Keinginan'), cats: absRange(N.sum, kv + 1, 0, kv + 3, 0), series: [{ name: t('Jumlah'), ref: absRange(N.sum, kv + 1, 1, kv + 3, 1), color: P.plum }], colors: [P.plum, P.terra, P.gold], from: [4, kv - 1], to: [10, kv + 14] });
    // Pos alokasi
    const pk = wb.sheet(t('Pos Alokasi'), { tab: P.sage });
    band(pk, t('Pos Alokasi Bulan Ini'), mLong(new Date().getMonth()) + ' ' + new Date().getFullYear(), 6);
    header(pk, 3, [t('Pos'), t('Alokasi'), t('Terpakai'), t('Sisa'), t('Terpakai %'), t('Status')]);
    const pockets = db.rows('pockets').filter(p => !p.archived);
    pockets.forEach((p, i) => { const R = 5 + i; pk.set(4 + i, 0, p.name, z('cell', i)).set(4 + i, 1, p.budget, z('money', i)).set(4 + i, 2, pocketSpent(p.id, ym(new Date())), z('money', i)).set(4 + i, 3, null, z('money', i), `B${R}-C${R}`).set(4 + i, 4, null, z('pct', i), `IFERROR(C${R}/B${R},0)`).set(4 + i, 5, null, z('cell', i), `IF(C${R}>B${R},"${t('Terlampaui')}",IF(C${R}>0.85*B${R},"${t('Hampir habis')}","${t('Aman')}"))`); });
    const pr = 4 + pockets.length;
    pk.set(pr, 0, t('Total'), S.tot).set(pr, 1, null, S.totMoney, `SUM(B5:B${Math.max(5, pr)})`).set(pr, 2, null, S.totMoney, `SUM(C5:C${Math.max(5, pr)})`).set(pr, 3, null, S.totMoney, `B${pr + 1}-C${pr + 1}`).set(pr, 4, null, S.totPct, `IFERROR(C${pr + 1}/B${pr + 1},0)`).set(pr, 5, null, S.tot);
    pk.cols([24, 16, 16, 16, 12, 14]);
    if (pockets.length) pk.chart({ type: 'bar', horizontal: true, title: t('Alokasi vs Terpakai'), cats: absRange(pk.name, 4, 0, pr - 1, 0), series: [{ name: t('Alokasi'), ref: absRange(pk.name, 4, 1, pr - 1, 1), color: P.gold }, { name: t('Terpakai'), ref: absRange(pk.name, 4, 2, pr - 1, 2), color: P.plum }], from: [7, 3], to: [14, 20] });
    // Target tabungan
    const gs = wb.sheet(t('Target Tabungan'), { tab: P.pink });
    band(gs, t('Target Tabungan'), b.name, 7);
    header(gs, 3, [t('Target'), t('Jumlah target'), t('Terkumpul'), t('Kekurangan'), t('Progres'), t('Tenggat'), t('Per bulan agar tepat waktu')]);
    const goals = db.rows('goals');
    goals.forEach((g, i) => { const R = 5 + i; gs.set(4 + i, 0, g.name, z('cell', i)).set(4 + i, 1, g.target, z('money', i)).set(4 + i, 2, goalSaved(g), z('money', i)).set(4 + i, 3, null, z('money', i), `MAX(0,B${R}-C${R})`).set(4 + i, 4, null, z('pct', i), `IFERROR(C${R}/B${R},0)`);
      if (g.deadline) gs.set(4 + i, 5, toDate(g.deadline), z('date', i)).set(4 + i, 6, null, z('money', i), `IFERROR(D${R}/MAX(1,DATEDIF(TODAY(),F${R},"m")),D${R})`); else gs.set(4 + i, 5, '—', z('cell', i)).set(4 + i, 6, '—', z('cell', i)); });
    const gr = 4 + goals.length;
    gs.set(gr, 0, t('Total'), S.tot).set(gr, 1, null, S.totMoney, `SUM(B5:B${Math.max(5, gr)})`).set(gr, 2, null, S.totMoney, `SUM(C5:C${Math.max(5, gr)})`).set(gr, 3, null, S.totMoney, `SUM(D5:D${Math.max(5, gr)})`).set(gr, 4, null, S.totPct, `IFERROR(C${gr + 1}/B${gr + 1},0)`).fill(gr, 5, gr, 6, S.tot);
    gs.cols([26, 16, 16, 16, 11, 14, 22]);
  }

  if (b.mode === 'bendahara') {
    const s = b.settings || {};
    const budgets = db.rows('budgets');
    kpiCard(summary, 4, 0, t('Total pemasukan'), I, S.kVal, t('seluruh sumber dana'), totIn);
    kpiCard(summary, 4, 2, t('Total pengeluaran'), E, S.kVal, t('{n} bukti keluar', { n: all.filter(x => x.type === 'expense').length }), totOut);
    kpiCard(summary, 4, 4, t('Saldo kas'), null, S.kVal, t('pemasukan − pengeluaran'), `A6-C6`);
    kpiCard(summary, 4, 6, t('Total RAB'), sum(budgets, x => x.amount), S.kVal, t('{n} pos anggaran', { n: budgets.length }));
    kpiCard(summary, 4, 8, t('Realisasi RAB'), null, S.kValPct, t('pengeluaran ÷ RAB'), `IFERROR(C6/G6,0)`);
    // Realisasi anggaran
    const ra = wb.sheet(t('Realisasi Anggaran'), { tab: P.sage });
    band(ra, t('Laporan Realisasi Anggaran'), `${s.event || b.name}`, 6);
    header(ra, 3, [t('Akun'), t('Anggaran (RAB)'), t('Realisasi'), t('Selisih'), t('Realisasi %'), t('Keterangan')]);
    budgets.forEach((bg, i) => { const R = 5 + i; ra.set(4 + i, 0, t(bg.category), z('cell', i)).set(4 + i, 1, bg.amount, z('money', i)).set(4 + i, 2, null, z('money', i), `SUMIFS(${rng('H')},${rng('D')},A${R})`).set(4 + i, 3, null, z('money', i), `B${R}-C${R}`).set(4 + i, 4, null, z('pct', i), `IFERROR(C${R}/B${R},0)`).set(4 + i, 5, null, z('cell', i), `IF(C${R}>B${R},"${t('Melebihi anggaran')}",IF(C${R}=0,"${t('Belum terealisasi')}","${t('Sesuai')}"))`); });
    const rr = 4 + budgets.length;
    ra.set(rr, 0, t('Total'), S.tot).set(rr, 1, null, S.totMoney, `SUM(B5:B${Math.max(5, rr)})`).set(rr, 2, null, S.totMoney, `SUM(C5:C${Math.max(5, rr)})`).set(rr, 3, null, S.totMoney, `B${rr + 1}-C${rr + 1}`).set(rr, 4, null, S.totPct, `IFERROR(C${rr + 1}/B${rr + 1},0)`).set(rr, 5, null, S.tot);
    ra.cols([28, 18, 18, 18, 12, 22]).freeze(4, 0);
    if (budgets.length) ra.chart({ type: 'bar', title: t('RAB vs Realisasi'), cats: absRange(ra.name, 4, 0, rr - 1, 0), series: [{ name: t('Anggaran'), ref: absRange(ra.name, 4, 1, rr - 1, 1), color: P.gold }, { name: t('Realisasi'), ref: absRange(ra.name, 4, 2, rr - 1, 2), color: P.plum }], from: [0, rr + 2], to: [6, rr + 20] });
    // Buku besar per akun
    const bb = wb.sheet(t('Buku Besar'), { tab: P.lav });
    band(bb, t('Buku Besar'), t('Rincian mutasi per akun · {y}', { y: year }), 6);
    let br = 4;
    const accounts = [...new Set(all.filter(x => x.type !== 'transfer').map(x => t(x.category || '')))];
    for (const a of accounts) {
      bb.set(br, 0, a, S.section).fill(br, 1, br, 5, S.section); br++;
      header(bb, br, [t('Tanggal'), t('No. Bukti'), t('Uraian'), t('Debit'), t('Kredit'), t('Saldo')]); br++;
      const start = br;
      all.filter(x => t(x.category || '') === a && x.type !== 'transfer').forEach((x, i) => {
        const R = br + 1;
        bb.set(br, 0, toDate(x.date), z('date', i)).set(br, 1, x.ref_no || '', z('cell', i)).set(br, 2, x.note || '', z('cell', i)).set(br, 3, x.type === 'income' ? x.amount : 0, z('money', i)).set(br, 4, x.type === 'expense' ? x.amount : 0, z('money', i)).set(br, 5, null, z('money', i), br === start ? `D${R}-E${R}` : `F${R - 1}+D${R}-E${R}`);
        br++;
      });
      bb.set(br, 0, t('Jumlah {a}', { a }), S.tot).fill(br, 1, br, 2, S.tot).set(br, 3, null, S.totMoney, `SUM(D${start + 1}:D${br})`).set(br, 4, null, S.totMoney, `SUM(E${start + 1}:E${br})`).set(br, 5, null, S.totMoney, `D${br + 1}-E${br + 1}`);
      br += 3;
    }
    bb.cols([14, 12, 40, 16, 16, 16]);
    // Draf LPJ
    const lp = wb.sheet(t('Draf LPJ'), { tab: P.terra });
    band(lp, t('Laporan Pertanggungjawaban Keuangan'), `${s.event || b.name}${s.org_name ? ' · ' + s.org_name : ''}`, 6);
    let lr = 4;
    const para = (text) => { lp.set(lr, 0, text, S.text).fill(lr, 1, lr, 5, S.text).merge(lr, 0, lr, 5).height(lr, Math.max(18, Math.ceil(text.length / 95) * 15)); lr++; };
    const sec = (text) => { lr++; lp.set(lr, 0, text, S.section).fill(lr, 1, lr, 5, S.section); lr++; };
    sec(t('I. Pendahuluan'));
    para(t('Laporan ini disusun sebagai pertanggungjawaban pengelolaan keuangan kegiatan {e} yang diselenggarakan oleh {o} pada periode {p}. Seluruh transaksi dicatat dalam Buku Kas Umum dengan nomor bukti berurutan (BKM untuk kas masuk, BKK untuk kas keluar).', { e: s.event || b.name, o: s.org_name || t('panitia'), p: s.period || year }));
    sec(t('II. Rekapitulasi Pemasukan'));
    header(lp, lr, [t('Sumber dana'), '', '', t('Jumlah'), t('Porsi'), '']); lp.merge(lr, 0, lr, 2); lr++;
    const is = lr;
    incCats.forEach((c, i) => { const R = lr + 1; lp.set(lr, 0, c.label, z('cell', i)).fill(lr, 1, lr, 2, z('cell', i)).merge(lr, 0, lr, 2).set(lr, 3, c.value, z('money', i), `SUMIFS(${rng('G')},${rng('D')},A${R})`).set(lr, 4, null, z('pct', i), `IFERROR(D${R}/SUM($D$${is + 1}:$D$${is + incCats.length}),0)`); lr++; });
    const incTotRow = lr + 1;
    lp.set(lr, 0, t('Total pemasukan'), S.tot).fill(lr, 1, lr, 2, S.tot).merge(lr, 0, lr, 2).set(lr, 3, null, S.totMoney, `SUM(D${is + 1}:D${Math.max(is + 1, lr)})`).set(lr, 4, 1, S.totPct); lr++;
    sec(t('III. Rekapitulasi Pengeluaran'));
    header(lp, lr, [t('Akun'), '', '', t('Realisasi'), t('Anggaran'), t('Realisasi %')]); lp.merge(lr, 0, lr, 2); lr++;
    const es = lr;
    expCats.forEach((c, i) => { const R = lr + 1; const bg = budgets.find(x => t(x.category) === c.label); lp.set(lr, 0, c.label, z('cell', i)).fill(lr, 1, lr, 2, z('cell', i)).merge(lr, 0, lr, 2).set(lr, 3, c.value, z('money', i), `SUMIFS(${rng('H')},${rng('D')},A${R})`).set(lr, 4, bg?.amount || 0, z('money', i)).set(lr, 5, null, z('pct', i), `IFERROR(D${R}/E${R},0)`); lr++; });
    const expTotRow = lr + 1;
    lp.set(lr, 0, t('Total pengeluaran'), S.tot).fill(lr, 1, lr, 2, S.tot).merge(lr, 0, lr, 2).set(lr, 3, null, S.totMoney, `SUM(D${es + 1}:D${Math.max(es + 1, lr)})`).set(lr, 4, null, S.totMoney, `SUM(E${es + 1}:E${Math.max(es + 1, lr)})`).set(lr, 5, null, S.totPct, `IFERROR(D${lr + 1}/E${lr + 1},0)`); lr++;
    sec(t('IV. Saldo Akhir'));
    lp.set(lr, 0, t('Total pemasukan'), S.bold).set(lr, 3, null, S.money, `D${incTotRow}`); lr++;
    lp.set(lr, 0, t('Total pengeluaran'), S.bold).set(lr, 3, null, S.money, `D${expTotRow}`); lr++;
    lp.set(lr, 0, t('Saldo akhir kas'), S.tot).fill(lr, 1, lr, 2, S.tot).set(lr, 3, null, S.totMoney, `D${incTotRow}-D${expTotRow}`).fill(lr, 4, lr, 5, S.tot); lr++;
    sec(t('V. Penutup'));
    para(t('Demikian laporan pertanggungjawaban keuangan ini kami susun dengan sebenar-benarnya. Bukti-bukti transaksi terlampir dan dapat diperiksa. Sisa dana akan dikembalikan ke kas organisasi sesuai ketentuan yang berlaku.'));
    lr += 2;
    lp.set(lr, 3, `${s.place || ''}${s.place ? ', ' : ''}${fmtDate(new Date())}`, S.sign).merge(lr, 3, lr, 5); lr += 1;
    lp.set(lr, 0, t('Ketua Pelaksana'), S.sign).merge(lr, 0, lr, 1).set(lr, 3, t('Bendahara'), S.sign).merge(lr, 3, lr, 5); lr += 4;
    lp.set(lr, 0, s.ketua || '(.........................)', S.signName).set(lr, 1, null, S.signName).merge(lr, 0, lr, 1).set(lr, 3, s.bendahara || '(.........................)', S.signName).fill(lr, 4, lr, 5, S.signName).merge(lr, 3, lr, 5);
    lp.cols([18, 14, 14, 18, 16, 14]);
  }

  if (b.mode === 'umkm') {
    const sector = UMKM[b.sector] || UMKM.fnb;
    const sales = all.filter(isSale);
    const lines = sales.flatMap(x => (x.items || []).map(it => ({ x, it })));
    const pj = wb.sheet(t('Penjualan'), { tab: P.sage });
    band(pj, t('Rincian Penjualan per {p}', { p: t(sector.productLabel) }), `${b.name} · ${year}`, 15);
    header(pj, 3, [t('Tanggal'), t('Bulan'), t('No.'), t(sector.productLabel), t('Kategori'), t('Qty'), t('Harga'), t('Total'), t('HPP/unit'), t('Total HPP'), t('Laba kotor'), t('Channel'), t('Metode'), t(sector.sessionLabel), t('Pelanggan')]);
    const prods = db.rows('products');
    const ids = new Map(sales.map((x, i) => [x.id, i + 1]));
    lines.forEach(({ x, it }, i) => {
      const rr = 4 + i, R = rr + 1;
      pj.set(rr, 0, toDate(x.date), z('date', i)).set(rr, 1, toDate(x.date).getMonth() + 1, z('int', i), `MONTH(A${R})`).set(rr, 2, ids.get(x.id), z('int', i)).set(rr, 3, it.name, z('cell', i)).set(rr, 4, t(it.category || prods.find(p => p.name === it.name)?.category || ''), z('cell', i))
        .set(rr, 5, it.qty, z('int', i)).set(rr, 6, it.price, z('money', i)).set(rr, 7, it.qty * it.price, z('money', i), `F${R}*G${R}`).set(rr, 8, it.cost || 0, z('money', i)).set(rr, 9, it.qty * (it.cost || 0), z('money', i), `F${R}*I${R}`).set(rr, 10, null, z('money', i), `H${R}-J${R}`)
        .set(rr, 11, x.channel || '', z('cell', i)).set(rr, 12, x.method || '', z('cell', i)).set(rr, 13, t(x.division || ''), z('cell', i)).set(rr, 14, x.customer || '', z('cell', i));
    });
    const pl = 4 + lines.length, pLast = Math.max(5, pl);
    pj.set(pl, 0, t('JUMLAH'), S.tot).fill(pl, 1, pl, 4, S.tot).set(pl, 5, null, S.totInt, `SUM(F5:F${pLast})`).set(pl, 6, null, S.tot).set(pl, 7, null, S.totMoney, `SUM(H5:H${pLast})`).set(pl, 8, null, S.tot).set(pl, 9, null, S.totMoney, `SUM(J5:J${pLast})`).set(pl, 10, null, S.totMoney, `SUM(K5:K${pLast})`).fill(pl, 11, pl, 14, S.tot);
    pj.cols([13, 7, 7, 26, 18, 7, 13, 14, 12, 14, 14, 14, 14, 11, 16]).freeze(4, 0).autoFilter(3, 0, Math.max(4, pl - 1), 14);
    const PJ = q(pj.name), pr = (c) => `${PJ}!$${c}$5:$${c}$${pLast}`;
    // produk
    const ps = wb.sheet(t('Analisis {p}', { p: t(sector.productLabel) }), { tab: P.pink });
    band(ps, t('Kinerja per {p}', { p: t(sector.productLabel) }), `${b.name} · ${year}`, 7);
    header(ps, 3, [t(sector.productLabel), t('Kategori'), t('Qty terjual'), t('Penjualan'), t('Total HPP'), t('Laba kotor'), t('Margin')]);
    const byProd = rank(lines, l => l.it.name, l => l.it.qty * l.it.price);
    byProd.forEach((p, i) => { const R = 5 + i; ps.set(4 + i, 0, p.label, z('cell', i)).set(4 + i, 1, t(prods.find(x => x.name === p.label)?.category || ''), z('cell', i)).set(4 + i, 2, null, z('int', i), `SUMIFS(${pr('F')},${pr('D')},A${R})`).set(4 + i, 3, p.value, z('money', i), `SUMIFS(${pr('H')},${pr('D')},A${R})`).set(4 + i, 4, null, z('money', i), `SUMIFS(${pr('J')},${pr('D')},A${R})`).set(4 + i, 5, null, z('money', i), `D${R}-E${R}`).set(4 + i, 6, null, z('pct', i), `IFERROR(F${R}/D${R},0)`); });
    const pe = 4 + byProd.length;
    ps.set(pe, 0, t('Total'), S.tot).set(pe, 1, null, S.tot).set(pe, 2, null, S.totInt, `SUM(C5:C${Math.max(5, pe)})`).set(pe, 3, null, S.totMoney, `SUM(D5:D${Math.max(5, pe)})`).set(pe, 4, null, S.totMoney, `SUM(E5:E${Math.max(5, pe)})`).set(pe, 5, null, S.totMoney, `SUM(F5:F${Math.max(5, pe)})`).set(pe, 6, null, S.totPct, `IFERROR(F${pe + 1}/D${pe + 1},0)`);
    ps.cols([28, 18, 12, 16, 16, 16, 10]).freeze(4, 0);
    if (byProd.length) ps.chart({ type: 'bar', horizontal: true, title: t('Top {p} berdasarkan penjualan', { p: t(sector.productLabel) }), cats: absRange(ps.name, 4, 0, Math.min(pe - 1, 11), 0), series: [{ name: t('Penjualan'), ref: absRange(ps.name, 4, 3, Math.min(pe - 1, 11), 3), color: P.plum }], from: [8, 3], to: [16, 24] });
    // laba rugi
    const lr = wb.sheet(t('Laba Rugi'), { tab: P.terra });
    band(lr, t('Laporan Laba Rugi Sederhana'), `${b.name} · ${year}`, 3);
    const opex = rank(all.filter(x => x.type === 'expense'), x => t(x.category || ''));
    let r2 = 4;
    const line = (label, f, st = S.money, bold = false) => { lr.set(r2, 0, label, bold ? S.tot : S.cell).set(r2, 1, null, bold ? S.totMoney : st, f).set(r2, 2, null, bold ? S.tot : S.cell); r2++; return r2; };
    header(lr, r2, [t('Pos'), t('Jumlah'), '']); r2++;
    const revRow = line(t('Pendapatan penjualan'), `SUM(${pr('H')})`);
    const othRow = line(t('Pendapatan lain'), `SUMIFS(${rng('G')},${rng('D')},"${t('Pendapatan Lain')}")`);
    const hppRow = line(t('Harga pokok penjualan (HPP)'), `SUM(${pr('J')})`);
    const gpRow = line(t('LABA KOTOR'), `B${revRow}+B${othRow}-B${hppRow}`, S.money, true);
    lr.set(r2, 0, t('Biaya operasional'), S.section).fill(r2, 1, r2, 2, S.section); r2++;
    const os = r2;
    opex.forEach((o, i) => { lr.set(r2, 0, '   ' + o.label, z('cell', i)).set(r2, 1, o.value, z('money', i), `SUMIFS(${rng('H')},${rng('D')},"${o.label.replace(/"/g, '""')}")`).set(r2, 2, null, z('pct', i), `IFERROR(B${r2 + 1}/B$${revRow},0)`); r2++; });
    const opRow = line(t('TOTAL BIAYA OPERASIONAL'), `SUM(B${os + 1}:B${Math.max(os + 1, r2)})`, S.money, true);
    const npRow = line(t('LABA BERSIH'), `B${gpRow}-B${opRow}`, S.money, true);
    lr.set(r2, 0, t('Margin laba bersih'), S.bold).set(r2, 1, null, S.pct, `IFERROR(B${npRow}/B${revRow},0)`); r2++;
    lr.set(r2, 0, t('Catatan: pembelian bahan/stok dicatat sebagai biaya operasional; HPP dihitung dari modal per unit di katalog.'), S.info).merge(r2, 0, r2, 2);
    lr.cols([40, 20, 10]);
    // ringkasan UMKM
    const rev = sum(sales, x => x.amount), cg = sum(sales, cogsOf);
    kpiCard(summary, 4, 0, t('Penjualan bersih'), rev, S.kVal, t('{n} transaksi', { n: sales.length }), `SUM(${pr('H')})`);
    kpiCard(summary, 4, 2, t('Laba kotor'), rev - cg, S.kVal, t('penjualan − HPP'), `SUM(${pr('K')})`);
    kpiCard(summary, 4, 4, t('Margin kotor'), null, S.kValPct, t('laba kotor ÷ penjualan'), `IFERROR(C6/A6,0)`);
    kpiCard(summary, 4, 6, t('Laba bersih'), null, S.kVal, t('setelah biaya operasional'), `${q(lr.name)}!B${npRow}`);
    kpiCard(summary, 4, 8, t('Rata-rata/transaksi'), rev / (sales.length || 1), S.kVal, t('nilai keranjang'));
    // channel
    const chRow = mt + 3;
    summary.set(chRow - 1, 0, t('Penjualan per channel'), S.section).fill(chRow - 1, 1, chRow - 1, 3, S.section);
    header(summary, chRow, [t('Channel'), t('Penjualan'), t('Porsi')]);
    const chans = rank(sales, x => x.channel);
    chans.forEach((c, i) => { const R = chRow + 2 + i; summary.set(chRow + 1 + i, 0, c.label, z('cell', i)).set(chRow + 1 + i, 1, c.value, z('money', i), `SUMIFS(${rng('G')},${T}!$J$${R0 + 1}:$J$${last},A${R})`).set(chRow + 1 + i, 2, null, z('pct', i), `IFERROR(B${R}/SUM($B$${chRow + 2}:$B$${chRow + 1 + chans.length}),0)`); });
    if (chans.length) summary.chart({ type: 'doughnut', title: t('Cara Pelanggan Membeli'), cats: absRange(N.sum, chRow + 1, 0, chRow + chans.length, 0), series: [{ name: t('Penjualan'), ref: absRange(N.sum, chRow + 1, 1, chRow + chans.length, 1), color: P.plum }], colors: [P.plum, P.gold, P.terra, P.sage, P.lav, P.pink], from: [4, chRow - 1], to: [10, chRow + 14] });
  }
  // pindahkan Ringkasan ke depan (sudah pertama)
  return { wb, filename: `Moneva_${b.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '_')}_${year}.xlsx` };
}

export function csv(year) {
  const all = txs().filter(x => toDate(x.date).getFullYear() === year).sort((a, c) => toDate(a.date) - toDate(c.date));
  const head = ['date', 'type', 'category', 'wallet', 'amount', 'note', 'merchant', 'channel', 'method', 'division', 'customer', 'ref_no', 'kind', 'items'];
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = all.map(x => [x.date, x.type, x.category, db.byId('wallets', x.wallet_id)?.name, x.amount, x.note, x.merchant, x.channel, x.method, x.division, x.customer, x.ref_no, x.kind, (x.items || []).map(i => `${i.qty}x ${i.name} @${i.price}`).join('; ')].map(cell).join(','));
  return '﻿' + [head.join(','), ...rows].join('\n');
}
export { mName, ref, col };
