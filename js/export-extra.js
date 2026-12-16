// Lembar Excel fitur operasional: Iuran Anggota & Reimburse (Bendahara); Stok, Kasbon, Estimasi Pajak (UMKM).
import * as db from './db.js';
import { t } from './i18n.js';
import { mName, mLong, toDate, sum } from './util.js';
import { duesAmount, duesPaidFor, stockOf, creditPaid, taxEstimate, TAX_ENTITIES, TAX_RATE, TAX_FREE_OP } from './biz.js';

export function extraSheets(wb, year, b, { S, P, band, header, z }) {
  if (b.mode === 'bendahara') { dues(); reimb(); }
  if (b.mode === 'umkm') { stock(); credits(); tax(); }

  function dues() {
    const ms = db.rows('members').slice().sort((a, c) => String(a.name).localeCompare(String(c.name)));
    if (!ms.length) return;
    const ws = wb.sheet(t('Iuran Anggota'), { tab: P.sage });
    band(ws, t('Rekap Iuran Anggota {y}', { y: year }), t('Nominal iuran {v} per bulan · angka = jumlah dibayar per bulan', { v: 'Rp ' + Number(b.settings?.dues_amount || 0).toLocaleString('id-ID') }), 17);
    header(ws, 3, [t('Anggota'), t('No. WhatsApp'), t('Iuran/bln'), ...Array.from({ length: 12 }, (_, i) => mName(i)), t('Total dibayar'), t('Kekurangan')]);
    ms.forEach((m, i) => {
      const r = 4 + i, R = r + 1;
      ws.set(r, 0, m.name + (m.active === false ? ` (${t('nonaktif')})` : ''), z('cell', i)).set(r, 1, m.phone || '', z('cell', i)).set(r, 2, duesAmount(m), z('money', i));
      for (let k = 0; k < 12; k++) ws.set(r, 3 + k, duesPaidFor(m, `${year}-${String(k + 1).padStart(2, '0')}`), z('money', i));
      // kekurangan: bulan yang sudah wajib (sejak mulai ditagih s.d. bulan berjalan) dikurangi yang dibayar
      const since = m.since || b.settings?.dues_start || `${year}-01`;
      const [sy, sm] = since.split('-').map(Number), now = new Date();
      const first = sy < year ? 0 : sy > year ? 12 : sm - 1, last = year < now.getFullYear() ? 11 : year > now.getFullYear() ? -1 : now.getMonth();
      const due = m.active === false ? 0 : Math.max(0, last - first + 1);
      ws.set(r, 15, null, z('money', i), `SUM(D${R}:O${R})`).set(r, 16, null, z('money', i), `MAX(0,C${R}*${due}-P${R})`);
    });
    const e = 4 + ms.length;
    ws.set(e, 0, t('JUMLAH'), S.tot).set(e, 1, null, S.tot).set(e, 2, null, S.tot);
    for (let k = 3; k < 17; k++) { const L = String.fromCharCode(65 + k); ws.set(e, k, null, S.totMoney, `SUM(${L}5:${L}${e})`); }
    ws.cols([24, 15, 11, ...Array(12).fill(10), 14, 13]).freeze(4, 1);
  }

  function reimb() {
    const list = db.rows('reimbursements').filter(r => toDate(r.date).getFullYear() === year).sort((a, c) => toDate(a.date) - toDate(c.date));
    if (!list.length) return;
    const ws = wb.sheet(t('Reimburse'), { tab: P.terra });
    band(ws, t('Pengajuan Reimburse {y}', { y: year }), t('Diajukan anggota lewat formulir, disetujui bendahara'), 7);
    header(ws, 3, [t('Tanggal'), t('Nama'), t('Bidang'), t('Keterangan'), t('Nominal'), t('Status'), t('Catatan')]);
    const st = { pending: t('Menunggu'), approved: t('Disetujui'), rejected: t('Ditolak') };
    list.forEach((r, i) => ws.set(4 + i, 0, toDate(r.date), z('date', i)).set(4 + i, 1, r.name, z('cell', i)).set(4 + i, 2, r.division || '', z('cell', i)).set(4 + i, 3, r.note || '', z('cell', i))
      .set(4 + i, 4, r.amount, z('money', i)).set(4 + i, 5, st[r.status] || r.status, z('cell', i)).set(4 + i, 6, r.review_note || '', z('cell', i)));
    const e = 4 + list.length;
    ws.set(e, 0, t('Total disetujui'), S.tot).fill(e, 1, e, 3, S.tot).set(e, 4, null, S.totMoney, `SUMIFS(E5:E${e},F5:F${e},"${st.approved}")`).fill(e, 5, e, 6, S.tot);
    ws.cols([13, 20, 18, 40, 14, 12, 30]).freeze(4, 0).autoFilter(3, 0, e - 1, 6);
  }

  function stock() {
    const ps = db.rows('products').filter(p => !p.archived && p.track_stock);
    if (!ps.length) return;
    const ws = wb.sheet(t('Stok'), { tab: P.gold });
    band(ws, t('Stok & Safety Stock'), t('Status dihitung dengan rumus: HABIS bila stok ≤ 0, RESTOCK bila stok ≤ safety stock'), 8);
    header(ws, 3, [t('Barang'), t('Kategori'), t('Satuan'), t('Stok'), t('Safety stock'), t('HPP/unit'), t('Nilai stok'), t('Status')]);
    ps.forEach((p, i) => { const r = 4 + i, R = r + 1;
      ws.set(r, 0, p.name, z('cell', i)).set(r, 1, t(p.category || ''), z('cell', i)).set(r, 2, p.unit || '', z('cell', i)).set(r, 3, stockOf(p), z('int', i)).set(r, 4, Number(p.min_stock) || 0, z('int', i))
        .set(r, 5, Number(p.cost) || 0, z('money', i)).set(r, 6, null, z('money', i), `MAX(0,D${R})*F${R}`).set(r, 7, null, z('cell', i), `IF(D${R}<=0,"${t('HABIS')}",IF(D${R}<=E${R},"${t('RESTOCK')}","${t('AMAN')}"))`); });
    const e = 4 + ps.length;
    ws.set(e, 0, t('Total nilai stok'), S.tot).fill(e, 1, e, 5, S.tot).set(e, 6, null, S.totMoney, `SUM(G5:G${e})`).set(e, 7, null, S.tot, `COUNTIF(H5:H${e},"${t('RESTOCK')}")+COUNTIF(H5:H${e},"${t('HABIS')}")&" ${t('perlu restock')}"`);
    ws.cols([28, 18, 9, 10, 13, 13, 15, 14]).freeze(4, 1).autoFilter(3, 0, e - 1, 7);
  }

  function credits() {
    const list = db.rows('credits').slice().sort((a, c) => toDate(a.date) - toDate(c.date));
    if (!list.length) return;
    const ws = wb.sheet(t('Kasbon'), { tab: P.terra });
    band(ws, t('Kasbon Pelanggan'), t('Sisa = nominal − dibayar · status dihitung dengan rumus'), 8);
    header(ws, 3, [t('Tanggal'), t('Pelanggan'), t('No. WhatsApp'), t('Keterangan'), t('Nominal'), t('Dibayar'), t('Sisa'), t('Jatuh tempo')]);
    list.forEach((c, i) => { const r = 4 + i, R = r + 1;
      ws.set(r, 0, toDate(c.date), z('date', i)).set(r, 1, c.customer, z('cell', i)).set(r, 2, c.phone || '', z('cell', i)).set(r, 3, c.note || '', z('cell', i))
        .set(r, 4, Number(c.amount) || 0, z('money', i)).set(r, 5, creditPaid(c), z('money', i)).set(r, 6, null, z('money', i), `MAX(0,E${R}-F${R})`).set(r, 7, c.due_date ? toDate(c.due_date) : '', z('date', i)); });
    const e = 4 + list.length;
    ws.set(e, 0, t('JUMLAH'), S.tot).fill(e, 1, e, 3, S.tot).set(e, 4, null, S.totMoney, `SUM(E5:E${e})`).set(e, 5, null, S.totMoney, `SUM(F5:F${e})`).set(e, 6, null, S.totMoney, `SUM(G5:G${e})`).set(e, 7, null, S.tot);
    ws.cols([13, 20, 15, 34, 14, 14, 14, 13]).freeze(4, 0).autoFilter(3, 0, e - 1, 7);
  }

  function tax() {
    const E = taxEstimate(year, b);
    const ws = wb.sheet(t('Estimasi Pajak'), { tab: P.plum2 });
    band(ws, t('Estimasi PPh Final UMKM {y}', { y: year }), t('PP 55/2022 sebagaimana diubah PP 20/2026 · {e}', { e: t(TAX_ENTITIES[E.entity]) }), 5);
    if (E.entity === 'other') { ws.set(4, 0, t('Tarif final 0,5% hanya untuk orang pribadi, PT perorangan (1 orang), dan koperasi. Badan ini memakai tarif umum.'), S.text).merge(4, 0, 4, 4); ws.cols([40, 18, 18, 18, 18]); return; }
    const free = E.entity === 'op' ? TAX_FREE_OP : 0;
    ws.set(3, 0, t('Tarif'), S.bold).set(3, 1, TAX_RATE, S.pct).set(3, 2, t('Omzet bebas PPh / tahun'), S.bold).set(3, 3, free, S.money);
    header(ws, 5, [t('Bulan'), t('Omzet'), t('Omzet kumulatif'), t('Omzet kena pajak'), t('PPh final')]);
    E.rows.forEach((r, i) => { const R = 7 + i;
      ws.set(6 + i, 0, mLong(r.m), z('cell', i)).set(6 + i, 1, r.omzet, z('money', i)).set(6 + i, 2, null, z('money', i), i ? `C${R - 1}+B${R}` : `B${R}`)
        .set(6 + i, 3, null, z('money', i), i ? `MAX(0,C${R}-$D$4)-MAX(0,C${R - 1}-$D$4)` : `MAX(0,C${R}-$D$4)`).set(6 + i, 4, null, z('money', i), `ROUND(D${R}*$B$4,0)`); });
    ws.set(18, 0, t('TOTAL'), S.tot).set(18, 1, null, S.totMoney, 'SUM(B7:B18)').set(18, 2, null, S.tot).set(18, 3, null, S.totMoney, 'SUM(D7:D18)').set(18, 4, null, S.totMoney, 'SUM(E7:E18)');
    ws.set(20, 0, t('Perkiraan dari omzet yang tercatat di Moneva, bukan nasihat pajak. Cek ketentuan & jadwal setor di pajak.go.id.'), S.info).merge(20, 0, 20, 4);
    ws.cols([16, 18, 18, 18, 16]).freeze(6, 0);
  }
}
