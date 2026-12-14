// Lembar Excel siklus akuntansi (Bendahara & UMKM), berumus hidup:
// Jurnal Umum → Buku Besar → Neraca Saldo → Jurnal Penyesuaian → Neraca Lajur → Laporan Keuangan → Jurnal Penutup → NS Setelah Penutupan.
// Ubah angka di Jurnal Umum / Jurnal Penyesuaian → neraca saldo, neraca lajur, dan laporan keuangan ikut berubah.
import { t } from './i18n.js';
import { col } from './xlsx.js';
import { cycle, ledgerFor, TYPES } from './accounting.js';
import { toDate } from './util.js';

const q = (name) => `'${name.replace(/'/g, "''")}'`;

export function accountingSheets(wb, year, book, { S, P, band, header, z }) {
  const c = cycle(year, book);
  const nm = (a) => t(a.name);
  const accs = c.coa.filter(a => a.type !== 'summary' && (c.open[a.key] || c.bal2[a.key] || c.ju.concat(c.ajp).some(e => e.lines.some(l => l.acc === a.key))));
  const isNominal = (a) => !TYPES[a.type].real && a.type !== 'drawing';
  const nir = c.fmt === 'nirlaba';

  // ---------- Jurnal (umum & penyesuaian) ----------
  const journal = (title, sub, entries, tab) => {
    const ws = wb.sheet(title, { tab });
    band(ws, title, sub, 7);
    header(ws, 3, [t('Tanggal'), t('No. bukti'), t('Kode akun'), t('Nama akun'), t('Keterangan'), t('Debit'), t('Kredit')]);
    let r = 4, i = 0;
    for (const e of entries) {
      const lines = e.lines.filter(l => l.debit || l.credit).sort((a, b) => (b.debit ? 1 : 0) - (a.debit ? 1 : 0));
      lines.forEach((l, k) => {
        const a = c.map[l.acc];
        ws.set(r, 0, toDate(e.date), z('date', i)).set(r, 1, e.ref_no || '', z('cell', i)).set(r, 2, a.code, z('cell', i)).set(r, 3, (l.credit ? '      ' : '') + nm(a), z('cell', i))
          .set(r, 4, k === 0 ? (e.memo || '') : '', z('cell', i)).set(r, 5, l.debit || 0, z('money', i)).set(r, 6, l.credit || 0, z('money', i));
        r++;
      });
      i++;
    }
    const last = Math.max(5, r);
    ws.set(r, 0, t('JUMLAH'), S.tot).fill(r, 1, r, 4, S.tot).set(r, 5, null, S.totMoney, `SUM(F5:F${last})`).set(r, 6, null, S.totMoney, `SUM(G5:G${last})`);
    ws.set(r + 1, 4, t('Selisih debit − kredit (harus 0)'), S.info).set(r + 1, 5, null, S.money, `F${r + 1}-G${r + 1}`);
    ws.cols([13, 11, 9, 32, 44, 16, 16]).freeze(4, 0).autoFilter(3, 0, Math.max(4, r - 1), 6);
    return { ws, rng: (cl) => `${q(ws.name)}!$${cl}$5:$${cl}$${last}` };
  };
  const JU = journal(t('Jurnal Umum'), t('Tahun buku {y} · jurnal otomatis dari buku kas + jurnal manual', { y: year }), c.ju, P.plum2);

  // ---------- Buku besar ----------
  const bb = wb.sheet(t('Buku Besar'), { tab: P.lav });
  band(bb, t('Buku Besar'), t('Per akun, saldo mengikuti saldo normal · {y}', { y: year }), 6);
  let br = 4;
  for (const a of accs) {
    const L = ledgerFor(c, a.key);
    bb.set(br, 0, `${a.code} · ${nm(a)}`, S.section).fill(br, 1, br, 4, S.section).set(br, 5, `${t('Saldo normal')}: ${a.normal === 'debit' ? t('Debit') : t('Kredit')}`, S.info); br++;
    header(bb, br, [t('Tanggal'), t('Keterangan'), t('Ref'), t('Debit'), t('Kredit'), t('Saldo')]); br++;
    const sgn = a.normal === 'debit' ? '' : '-';
    L.rows.forEach((x, i) => {
      const R = br + 1;
      bb.set(br, 0, toDate(x.date), z('date', i)).set(br, 1, x.memo || '', z('cell', i)).set(br, 2, x.ref_no || '', z('cell', i)).set(br, 3, x.debit, z('money', i)).set(br, 4, x.credit, z('money', i));
      if (x.opening) bb.set(br, 5, x.bal, z('money', i)); else bb.set(br, 5, x.bal, z('money', i), sgn ? `F${R - 1}-D${R}+E${R}` : `F${R - 1}+D${R}-E${R}`);
      br++;
    });
    bb.set(br, 0, t('Saldo akhir'), S.tot).fill(br, 1, br, 4, S.tot).set(br, 5, null, S.totMoney, `F${br}`);
    br += 3;
  }
  bb.cols([13, 44, 10, 16, 16, 18]);

  // ---------- Neraca saldo (rumus dari Jurnal Umum) ----------
  const ns = wb.sheet(t('Neraca Saldo'), { tab: P.gold });
  band(ns, t('Neraca Saldo'), t('Per 31 Desember {y} · dihitung dengan rumus dari lembar Jurnal Umum', { y: year }), 8);
  header(ns, 3, [t('Kode'), t('Nama akun'), t('Kelompok'), t('Saldo awal (D−K)'), t('Mutasi debit'), t('Mutasi kredit'), t('Debit'), t('Kredit')]);
  const nsRow = {};
  accs.forEach((a, i) => {
    const r = 4 + i, R = r + 1; nsRow[a.key] = R;
    ns.set(r, 0, a.code, z('cell', i)).set(r, 1, nm(a), z('cell', i)).set(r, 2, t(TYPES[a.type].label), z('cell', i)).set(r, 3, c.open[a.key] || 0, z('money', i))
      .set(r, 4, null, z('money', i), `SUMIFS(${JU.rng('F')},${JU.rng('C')},A${R})`).set(r, 5, null, z('money', i), `SUMIFS(${JU.rng('G')},${JU.rng('C')},A${R})`)
      .set(r, 6, null, z('money', i), `MAX(D${R}+E${R}-F${R},0)`).set(r, 7, null, z('money', i), `MAX(F${R}-E${R}-D${R},0)`);
  });
  const ne = 4 + accs.length;
  ns.set(ne, 0, t('JUMLAH'), S.tot).fill(ne, 1, ne, 5, S.tot).set(ne, 6, null, S.totMoney, `SUM(G5:G${ne})`).set(ne, 7, null, S.totMoney, `SUM(H5:H${ne})`);
  ns.set(ne + 1, 5, t('Selisih (harus 0)'), S.info).set(ne + 1, 6, null, S.money, `G${ne + 1}-H${ne + 1}`);
  ns.cols([9, 32, 18, 16, 16, 16, 16, 16]).freeze(4, 0);

  // ---------- Jurnal penyesuaian ----------
  const AJ = journal(t('Jurnal Penyesuaian'), t('Per 31 Desember {y}', { y: year }), c.ajp, P.terra);

  // ---------- Neraca lajur (rumus) ----------
  const nl = wb.sheet(t('Neraca Lajur'), { tab: P.sage });
  band(nl, t('Neraca Lajur (Kertas Kerja)'), t('Tahun buku {y}', { y: year }), 12);
  const groups = [t('Neraca Saldo'), t('Penyesuaian'), t('NS Disesuaikan'), nir ? t('Aktivitas') : t('Laba Rugi'), t('Neraca')];
  nl.set(3, 0, t('Kode'), S.h).set(3, 1, t('Nama akun'), S.h).merge(3, 0, 4, 0).merge(3, 1, 4, 1).set(4, 0, null, S.h).set(4, 1, null, S.h);
  groups.forEach((g, k) => { nl.set(3, 2 + k * 2, g, S.h).set(3, 3 + k * 2, null, S.h).merge(3, 2 + k * 2, 3, 3 + k * 2).set(4, 2 + k * 2, t('Debit'), S.h).set(4, 3 + k * 2, t('Kredit'), S.h); });
  nl.height(3, 24).height(4, 20);
  const NSn = q(ns.name);
  const lajRow = {};
  accs.forEach((a, i) => {
    const r = 5 + i, R = r + 1; lajRow[a.key] = R;
    const nom = isNominal(a);
    nl.set(r, 0, a.code, z('cell', i)).set(r, 1, nm(a), z('cell', i))
      .set(r, 2, null, z('money', i), `${NSn}!G${nsRow[a.key]}`).set(r, 3, null, z('money', i), `${NSn}!H${nsRow[a.key]}`)
      .set(r, 4, null, z('money', i), `SUMIFS(${AJ.rng('F')},${AJ.rng('C')},A${R})`).set(r, 5, null, z('money', i), `SUMIFS(${AJ.rng('G')},${AJ.rng('C')},A${R})`)
      .set(r, 6, null, z('money', i), `MAX(C${R}-D${R}+E${R}-F${R},0)`).set(r, 7, null, z('money', i), `MAX(D${R}-C${R}+F${R}-E${R},0)`)
      .set(r, 8, null, z('money', i), nom ? `G${R}` : '0').set(r, 9, null, z('money', i), nom ? `H${R}` : '0')
      .set(r, 10, null, z('money', i), nom ? '0' : `G${R}`).set(r, 11, null, z('money', i), nom ? '0' : `H${R}`);
  });
  const le = 5 + accs.length, LE = le + 1;
  nl.set(le, 0, t('JUMLAH'), S.tot).set(le, 1, null, S.tot);
  for (let k = 2; k < 12; k++) nl.set(le, k, null, S.totMoney, `SUM(${col(k)}6:${col(k)}${le})`);
  const resLbl = nir ? t('Surplus (defisit)') : t('Laba (rugi) bersih');
  nl.set(le + 1, 0, resLbl, S.bold).merge(le + 1, 0, le + 1, 1)
    .set(le + 1, 8, null, S.money, `MAX(J${LE}-I${LE},0)`).set(le + 1, 9, null, S.money, `MAX(I${LE}-J${LE},0)`)
    .set(le + 1, 10, null, S.money, `MAX(L${LE}-K${LE},0)`).set(le + 1, 11, null, S.money, `MAX(K${LE}-L${LE},0)`);
  nl.set(le + 2, 0, t('TOTAL'), S.tot).set(le + 2, 1, null, S.tot);
  for (let k = 8; k < 12; k++) nl.set(le + 2, k, null, S.totMoney, `${col(k)}${LE}+${col(k)}${LE + 1}`);
  nl.cols([9, 30, 15, 15, 14, 14, 15, 15, 15, 15, 15, 15]).freeze(5, 2);

  // ---------- Laporan keuangan (rumus dari Neraca Lajur) ----------
  const lk = wb.sheet(t('Laporan Keuangan'), { tab: P.pink });
  band(lk, nir ? t('Laporan Keuangan Entitas Nonlaba (ISAK 35)') : t('Laporan Keuangan'), `${(book.settings?.org_name) || book.name} · ${t('Tahun buku {y}', { y: year })}`, 3);
  const NL = q(nl.name);
  const dk = (a) => `${NL}!K${lajRow[a.key]}-${NL}!L${lajRow[a.key]}`; // saldo debit neraca
  const kd = (a) => `${NL}!L${lajRow[a.key]}-${NL}!K${lajRow[a.key]}`;
  const lrK = (a) => `${NL}!J${lajRow[a.key]}-${NL}!I${lajRow[a.key]}`;
  const lrD = (a) => `${NL}!I${lajRow[a.key]}-${NL}!J${lajRow[a.key]}`;
  let r = 4;
  const sec = (txt) => { r++; lk.set(r, 0, txt, S.section).fill(r, 1, r, 2, S.section); r++; };
  const line = (label, f, val = null) => { lk.set(r, 0, '   ' + label, S.cell).set(r, 1, val, S.money, f).set(r, 2, null, S.cell); r++; return r; };
  const total = (label, f) => { lk.set(r, 0, label, S.tot).set(r, 1, null, S.totMoney, f).set(r, 2, null, S.tot); r++; return r; };
  const sumOf = (rows) => rows.length ? rows.map(x => `B${x}`).join('+') : '0';
  const rev = accs.filter(a => a.type === 'revenue'), exp = accs.filter(a => a.type === 'expense');
  const revU = rev.filter(a => !(nir && a.restricted)), revR = rev.filter(a => nir && a.restricted);
  // laba rugi / penghasilan komprehensif
  sec(nir ? t('LAPORAN PENGHASILAN KOMPREHENSIF') : t('LAPORAN LABA RUGI'));
  lk.set(r, 0, nir ? t('Tanpa pembatasan dari pemberi sumber daya') : t('Pendapatan'), S.bold); r++;
  const ru = revU.map(a => line(nm(a), lrK(a)));
  const revTot = total(t('Total pendapatan'), sumOf(ru));
  lk.set(r, 0, t('Beban'), S.bold); r++;
  const ex = exp.map(a => line(nm(a), lrD(a)));
  const expTot = total(t('Total beban'), sumOf(ex));
  const netRow = total(nir ? t('Surplus (defisit) tanpa pembatasan') : t('LABA (RUGI) BERSIH'), `B${revTot}-B${expTot}`);
  let rrTot = null;
  if (nir) {
    lk.set(r, 0, t('Dengan pembatasan dari pemberi sumber daya'), S.bold); r++;
    const rr = revR.map(a => line(nm(a), lrK(a)));
    rrTot = total(t('Total dengan pembatasan'), sumOf(rr));
    total(t('TOTAL PENGHASILAN KOMPREHENSIF'), `B${netRow}+B${rrTot}`);
  }
  // perubahan modal / aset neto
  sec(nir ? t('LAPORAN PERUBAHAN ASET NETO') : t('LAPORAN PERUBAHAN MODAL'));
  let eqEnd;
  if (nir) {
    const a1 = line(t('Aset neto tanpa pembatasan — saldo awal'), null, c.eqOpen);
    const a2 = line(t('Penambahan langsung (saldo awal kas / setoran)'), null, c.eqAdded);
    const a3 = line(t('Surplus (defisit) tahun berjalan'), `B${netRow}`);
    const u = total(t('Aset neto tanpa pembatasan — saldo akhir'), `B${a1}+B${a2}+B${a3}`);
    const b1 = line(t('Aset neto dengan pembatasan — saldo awal'), null, c.andpOpen);
    const b2 = line(t('Penambahan'), `${c.andpAdded}+B${rrTot}`);
    const w = total(t('Aset neto dengan pembatasan — saldo akhir'), `B${b1}+B${b2}`);
    eqEnd = total(t('TOTAL ASET NETO'), `B${u}+B${w}`);
  } else {
    const a1 = line(t('Modal awal'), null, c.eqOpen);
    const a2 = line(t('Setoran modal'), null, c.eqAdded);
    const a3 = line(t('Laba (rugi) bersih'), `B${netRow}`);
    const pr = accs.find(a => a.key === 'std:prive');
    const a4 = line(t('Prive'), pr ? `-(${dk(pr)})` : '0');
    eqEnd = total(t('MODAL AKHIR'), `B${a1}+B${a2}+B${a3}+B${a4}`);
  }
  // posisi keuangan
  sec(nir ? t('LAPORAN POSISI KEUANGAN') : t('NERACA'));
  const cur = accs.filter(a => a.type === 'asset' && !a.fixed), fix = accs.filter(a => a.fixed || a.type === 'contra');
  lk.set(r, 0, t('Aset lancar'), S.bold); r++;
  const cr = cur.map(a => line(nm(a), dk(a)));
  const crT = total(t('Total aset lancar'), sumOf(cr));
  lk.set(r, 0, t('Aset tetap'), S.bold); r++;
  const fr = fix.map(a => line(nm(a), dk(a)));
  const frT = total(t('Total aset tetap'), sumOf(fr));
  const aT = total(t('TOTAL ASET'), `B${crT}+B${frT}`);
  lk.set(r, 0, t('Liabilitas'), S.bold); r++;
  const lr_ = accs.filter(a => a.type === 'liability').map(a => line(nm(a), kd(a)));
  const lT = total(t('Total liabilitas'), sumOf(lr_));
  lk.set(r, 0, nir ? t('Aset neto') : t('Ekuitas'), S.bold); r++;
  const eqEndRow = line(nir ? t('Total aset neto (lihat perubahan aset neto)') : t('Modal akhir (lihat perubahan modal)'), `B${eqEnd}`);
  const eT = total(nir ? t('TOTAL LIABILITAS & ASET NETO') : t('TOTAL LIABILITAS & EKUITAS'), `B${lT}+B${eqEndRow}`);
  lk.set(r, 0, t('Selisih aset − (liabilitas + ekuitas), harus 0'), S.info).set(r, 1, null, S.money, `B${aT}-B${eT}`); r++;
  // arus kas
  sec(t('LAPORAN ARUS KAS (metode langsung)'));
  const flows = [];
  for (const [k, lbl] of [['operasi', t('Aktivitas operasi')], ['investasi', t('Aktivitas investasi')], ['pendanaan', t('Aktivitas pendanaan')]]) {
    lk.set(r, 0, lbl, S.bold); r++;
    const rows = Object.entries(c.cf[k]).map(([n, v]) => line(n, null, Math.round(v)));
    flows.push(total(t('Arus kas bersih {a}', { a: lbl.toLowerCase() }), sumOf(rows)));
  }
  const kn = total(t('Kenaikan (penurunan) kas'), flows.map(x => `B${x}`).join('+'));
  const ko = line(t('Kas awal tahun'), null, Math.round(c.cashOpen));
  total(t('KAS AKHIR TAHUN'), `B${kn}+B${ko}`);
  lk.cols([52, 20, 4]);

  // ---------- Jurnal penutup ----------
  journal(t('Jurnal Penutup'), t('Per 31 Desember {y} · dibuat otomatis', { y: year }), c.jp, P.plum);

  // ---------- NS setelah penutupan ----------
  const np = wb.sheet(t('NS Setelah Penutupan'), { tab: P.gold });
  band(np, t('Neraca Saldo Setelah Penutupan'), t('Per 31 Desember {y}', { y: year }), 4);
  header(np, 3, [t('Kode'), t('Nama akun'), t('Debit'), t('Kredit')]);
  c.nsst.forEach((x, i) => np.set(4 + i, 0, x.a.code, z('cell', i)).set(4 + i, 1, nm(x.a), z('cell', i)).set(4 + i, 2, x.debit, z('money', i)).set(4 + i, 3, x.credit, z('money', i)));
  const pe = 4 + c.nsst.length;
  np.set(pe, 0, t('JUMLAH'), S.tot).set(pe, 1, null, S.tot).set(pe, 2, null, S.totMoney, `SUM(C5:C${Math.max(5, pe)})`).set(pe, 3, null, S.totMoney, `SUM(D5:D${Math.max(5, pe)})`);
  np.cols([9, 34, 18, 18]);
  return c;
}
