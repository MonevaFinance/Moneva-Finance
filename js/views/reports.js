// Laporan & ekspor: Excel estetik (berumus + grafik), CSV, pratinjau laporan per mode, cetak LPJ.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon, art } from '../icons.js';
import { toast } from '../ui.js';
import { esc, rp, pct, sum, toDate, download, fmtDate, mLong, addDays } from '../util.js';
import { txs, isSale, cogsOf, rank, goalSaved, walletBalance, upcomingBills } from '../analytics.js';
import { kindOf, UMKM } from '../personas.js';
import { taxEstimate, TAX_ENTITIES, TAX_LIMIT, TAX_FREE_OP } from '../biz.js';
import { linkCard, mountLinkCard } from './reimburse.js';

let year = new Date().getFullYear();

export function render() {
  const b = db.book();
  const years = [...new Set(txs().map(x => toDate(x.date).getFullYear()))].sort((a, c) => c - a);
  if (!years.includes(year)) years.unshift(year);
  const sheets = {
    personal: [t('Ringkasan (KPI, arus kas bulanan, kebutuhan vs keinginan + grafik)'), t('Transaksi (saldo berjalan, filter)'), t('Per Kategori (rumus SUMIFS + grafik donat)'), t('Pos Alokasi (alokasi vs terpakai + grafik)'), t('Target Tabungan (progres & setoran per bulan)')],
    bendahara: [t('Ringkasan (KPI, arus kas + grafik)'), t('Buku Kas Umum (No. bukti BKM/BKK, saldo berjalan)'), t('Per Kategori'), t('Realisasi Anggaran (RAB vs realisasi + grafik)'), t('Iuran Anggota (rekap per bulan & tunggakan)'), t('Reimburse (pengajuan & status)'), t('Draf LPJ (rekap, saldo akhir, lembar tanda tangan)'), t('Siklus akuntansi lengkap: jurnal → buku besar → neraca saldo → neraca lajur → laporan keuangan → jurnal penutup')],
    umkm: [t('Ringkasan (KPI, penjualan bulanan, channel + grafik)'), t('Transaksi'), t('Per Kategori'), t('Penjualan per item (qty, HPP, laba)'), t('Analisis produk (margin + grafik)'), t('Laba Rugi sederhana'), t('Stok & safety stock'), t('Kasbon pelanggan'), t('Estimasi PPh final UMKM'), t('Siklus akuntansi lengkap: jurnal → buku besar → neraca saldo → neraca lajur → laporan keuangan → jurnal penutup')],
  }[b.mode];
  return `<div class="page-h"><h1>${t('Laporan & Excel')}</h1><div class="r"><select class="input" data-year style="width:auto">${years.map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></div></div>
  <div class="grid g-wide-r">
    <section class="card" style="display:flex;flex-direction:column;gap:12px">
      <div class="row" style="gap:14px">${art('receipt', 64)}<div><b style="font-size:17px">${t('Aesthetic Auto-Spreadsheet')}</b><div class="note">${t('File Excel rapi berwarna senada, berumus dinamis, dengan grafik asli Excel. Bisa dibuka di Excel, Google Sheets, atau WPS.')}</div></div></div>
      <ul style="margin:0;padding-left:18px;color:var(--text-2);display:grid;gap:4px;font-size:13px">${sheets.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      <button class="btn primary" data-xlsx>${icon('download', 18)} ${t('Unduh Excel {y}', { y: year })}</button>
      <div class="row"><button class="btn sm grow" data-csv>${icon('file', 15)} CSV</button>${b.mode === 'bendahara' ? `<button class="btn sm grow" data-print>${icon('file', 15)} ${t('Cetak / PDF LPJ')}</button>` : `<button class="btn sm grow" data-print>${icon('file', 15)} ${t('Cetak laporan')}</button>`}</div>
      <p class="note">${t('Untuk Google Sheets: unggah file ke Google Drive lalu buka dengan Google Spreadsheet.')}</p>
    </section>
    <section class="card" id="print-area">${b.mode === 'personal' ? personalReport(b) : b.mode === 'bendahara' ? lpjPreview(b) : umkmReport(b)}</section>
  </div>
  ${b.mode === 'bendahara' ? `<div class="mt">${linkCard('transparency')}</div>` : ''}
  ${b.mode === 'umkm' ? taxCard(b) : ''}`;
}

// Estimasi PPh final UMKM 0,5% (PP 55/2022 sebagaimana diubah PP 20/2026)
function taxCard(b) {
  const e = taxEstimate(year, b);
  const other = e.entity === 'other';
  return `<section class="card mt"><div class="card-h"><div><div class="t">${t('Estimasi Pajak UMKM {y}', { y: year })}</div><div class="s">${t('PPh final 0,5% dari omzet (peredaran bruto), sesuai PP 55/2022 sebagaimana diubah PP 20/2026.')}</div></div>
    <div class="r"><select class="input" data-taxent style="width:auto">${Object.entries(TAX_ENTITIES).map(([k, v]) => `<option value="${k}" ${k === e.entity ? 'selected' : ''}>${t(v)}</option>`).join('')}</select></div></div>
    <div class="grid g3" style="gap:10px"><div class="mini"><span class="caps">${t('Omzet {y}', { y: year })}</span><b class="num">${rp(e.total)}</b><small>${e.entity === 'op' ? t('Rp500 juta pertama bebas PPh') : t('tanpa batas bebas pajak')}</small></div>
      <div class="mini"><span class="caps">${t('Perkiraan PPh final')}</span><b class="num">${other ? '—' : rp(e.tax)}</b><small>${other ? t('tidak memakai tarif 0,5%') : t('0,5% × omzet kena pajak')}</small></div>
      <div class="mini"><span class="caps">${t('Batas omzet tarif final')}</span><b class="num">${pct(Math.min(1, e.total / TAX_LIMIT))}</b><small>${t('dari Rp4,8 miliar per tahun')}</small></div></div>
    ${other ? `<div class="alert mt">${icon('alert', 20)}<div><b>${t('Tarif final 0,5% tidak lagi untuk badan ini')}</b><p>${t('Menurut PP 20/2026, tarif 0,5% hanya untuk orang pribadi, PT perorangan yang didirikan satu orang, dan koperasi. CV, firma, dan PT biasa memakai tarif umum (kecuali masih dalam masa transisi). Tanyakan ke konsultan pajak atau KPP.')}</p></div></div>` : `
    <div class="table-wrap mt"><table class="tbl"><thead><tr><th>${t('Bulan')}</th><th class="n">${t('Omzet')}</th><th class="n">${t('Omzet kumulatif')}</th><th class="n">${t('Omzet kena pajak')}</th><th class="n">${t('PPh final 0,5%')}</th></tr></thead><tbody>
      ${e.rows.map(r => `<tr><td>${mLong(r.m)}</td><td class="n">${rp(r.omzet)}</td><td class="n">${rp(r.cum)}</td><td class="n">${rp(r.base)}</td><td class="n"><b>${rp(r.tax)}</b></td></tr>`).join('')}
    </tbody><tfoot><tr><td>${t('Total')}</td><td class="n">${rp(e.total)}</td><td></td><td class="n">${rp(sum(e.rows, r => r.base))}</td><td class="n">${rp(e.tax)}</td></tr></tfoot></table></div>`}
    ${e.overLimit ? `<div class="alert mt">${icon('alert', 20)}<div><b>${t('Omzet melewati Rp4,8 miliar')}</b><p>${t('Tahun pajak berikutnya usaha ini tidak bisa lagi memakai tarif final 0,5%.')}</p></div></div>` : ''}
    ${b.sector === 'jasa' ? `<p class="note mt">${t('Catatan: penghasilan dari pekerjaan bebas (mis. dokter, notaris, konsultan) tidak bisa memakai tarif final ini.')}</p>` : ''}
    <p class="note mt">${t('Ini perkiraan dari omzet yang tercatat di Moneva (penjualan & pemasukan usaha, tanpa modal/pinjaman), bukan nasihat pajak. Cek ketentuan, cara setor, dan jadwal pelaporan di pajak.go.id atau konsultan pajak.')}</p></section>`;
}

function personalReport(b) {
  const all = txs().filter(x => toDate(x.date).getFullYear() === year);
  const custom = db.rows('categories');
  const kind = (x) => x.kind || kindOf(b, x.category, custom);
  const now = new Date(), m = year === now.getFullYear() ? now.getMonth() : 11;
  const inMonth = all.filter(x => toDate(x.date).getMonth() === m);
  const I = sum(inMonth.filter(x => x.type === 'income'), x => x.amount);
  const E = sum(inMonth.filter(x => x.type === 'expense' && kind(x) !== 'saving'), x => x.amount);
  const Sv = sum(inMonth.filter(x => x.type === 'expense' && kind(x) === 'saving'), x => x.amount);
  const wants = sum(inMonth.filter(x => x.type === 'expense' && kind(x) === 'want'), x => x.amount);
  const avgExp = sum(all.filter(x => x.type === 'expense' && kind(x) !== 'saving'), x => x.amount) / Math.max(1, m + 1);
  const emer = sum(db.rows('wallets').filter(w => w.kind === 'emergency'), w => walletBalance(w)) + sum(db.rows('goals').filter(g => /darurat|emergency/i.test(g.name)), goalSaved);
  const late = upcomingBills(0).filter(x => x.days < 0).length;
  const checks = [
    [t('Rasio menabung'), I ? Sv / I : 0, 0.2, pct(I ? Sv / I : 0), t('Ideal ≥ 20% dari pemasukan')],
    [t('Porsi keinginan'), 1 - wants / (E || 1), 1 - (b.settings?.wants_limit || 0.3), pct(wants / (E || 1)), t('Batas {l}', { l: pct(b.settings?.wants_limit || 0.3) })],
    [t('Dana darurat'), emer / (avgExp * 3 || 1), 1, t('{n}× pengeluaran', { n: (emer / (avgExp || 1)).toFixed(1) }), t('Ideal 3–6× pengeluaran bulanan')],
    [t('Arus kas'), I ? (I - E - Sv) / I + 1 : 0, 1, rp(I - E - Sv), t('Pemasukan − pengeluaran − tabungan')],
    [t('Tagihan tepat waktu'), late ? 0 : 1, 1, late ? t('{n} terlambat', { n: late }) : t('Semua aman'), t('Tagihan lewat jatuh tempo')],
  ];
  const score = Math.round(sum(checks, c => Math.min(1, c[1] / c[2])) / checks.length * 100);
  return `<div class="card-h"><div><div class="t">${t('Evaluasi Kesehatan Keuangan · {m} {y}', { m: mLong(m), y: year })}</div><div class="s">${t('Skor dihitung dari 5 indikator sederhana')}</div></div></div>
    <div class="row" style="gap:18px;align-items:center;flex-wrap:wrap"><div class="display num" style="font-size:64px;color:${score >= 75 ? 'var(--ok)' : score >= 50 ? 'var(--warn)' : 'var(--danger)'}">${score}</div>
    <div class="grow"><b>${score >= 75 ? t('Sehat! Pertahankan kebiasaan baikmu.') : score >= 50 ? t('Cukup, ada beberapa yang bisa diperbaiki.') : t('Perlu perhatian. Mulai dari satu langkah kecil.')}</b><div class="note">${t('Pemasukan {i} · Pengeluaran {e} · Ditabung {s}', { i: rp(I), e: rp(E), s: rp(Sv) })}</div></div></div>
    <div class="list mt">${checks.map(([l, v, target, disp, hint]) => `<div class="li"><span class="av" style="background:${v / target >= 1 ? 'var(--ok)' : v / target >= 0.6 ? 'var(--warn)' : 'var(--danger)'}">${icon(v / target >= 1 ? 'check' : 'alert', 18)}</span><span class="mid"><b>${l}</b><small>${hint}</small></span><span class="amt num">${disp}</span></div>`).join('')}</div>`;
}

function lpjPreview(b) {
  const s = b.settings || {};
  const all = txs().filter(x => toDate(x.date).getFullYear() === year);
  const inc = rank(all.filter(x => x.type === 'income'), x => x.category), exp = rank(all.filter(x => x.type === 'expense'), x => x.category);
  const I = sum(inc, r => r.value), E = sum(exp, r => r.value);
  const budgets = db.rows('budgets');
  return `<div style="text-align:center;margin-bottom:10px"><div class="caps">${t('Draf')}</div><h2 class="display" style="margin:2px 0;font-size:26px">${t('Laporan Pertanggungjawaban Keuangan')}</h2><div class="note">${esc(s.event || b.name)}${s.org_name ? ' · ' + esc(s.org_name) : ''}${s.period ? ' · ' + esc(s.period) : ''}</div></div>
    <p style="color:var(--text-2);font-size:13px">${t('Laporan ini disusun sebagai pertanggungjawaban pengelolaan keuangan kegiatan {e} yang diselenggarakan oleh {o} pada periode {p}. Seluruh transaksi dicatat dalam Buku Kas Umum dengan nomor bukti berurutan (BKM untuk kas masuk, BKK untuk kas keluar).', { e: esc(s.event || b.name), o: esc(s.org_name || t('panitia')), p: esc(s.period || year) })}</p>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Sumber dana')}</th><th class="n">${t('Jumlah')}</th><th class="n">%</th></tr></thead><tbody>${inc.map(r => `<tr><td>${esc(t(r.label))}</td><td class="n">${rp(r.value)}</td><td class="n">${pct(r.value / (I || 1))}</td></tr>`).join('')}</tbody><tfoot><tr><td>${t('Total pemasukan')}</td><td class="n">${rp(I)}</td><td></td></tr></tfoot></table></div>
    <div class="table-wrap mt"><table class="tbl"><thead><tr><th>${t('Akun')}</th><th class="n">${t('Realisasi')}</th><th class="n">${t('Anggaran')}</th><th class="n">%</th></tr></thead><tbody>${exp.map(r => { const bg = budgets.find(x => x.category === r.label); return `<tr><td>${esc(t(r.label))}</td><td class="n">${rp(r.value)}</td><td class="n">${bg ? rp(bg.amount) : '—'}</td><td class="n">${bg ? pct(r.value / bg.amount) : '—'}</td></tr>`; }).join('')}</tbody><tfoot><tr><td>${t('Total pengeluaran')}</td><td class="n">${rp(E)}</td><td class="n">${rp(sum(budgets, x => x.amount))}</td><td></td></tr></tfoot></table></div>
    <div class="row mt" style="justify-content:space-between;font-size:15px"><b>${t('Saldo akhir kas')}</b><b class="num">${rp(I - E)}</b></div>
    <div class="row mt" style="justify-content:space-around;text-align:center;margin-top:30px"><div><div class="note">${t('Ketua Pelaksana')}</div><div style="height:46px"></div><b>${esc(s.ketua || '(....................)')}</b></div><div><div class="note">${esc(s.place ? s.place + ', ' : '')}${fmtDate(new Date())}<br>${t('Bendahara')}</div><div style="height:30px"></div><b>${esc(s.bendahara || '(....................)')}</b></div></div>`;
}

function umkmReport(b) {
  const S = UMKM[b.sector] || UMKM.fnb;
  const all = txs().filter(x => toDate(x.date).getFullYear() === year);
  const sales = all.filter(isSale);
  const rev = sum(sales, x => x.amount), cg = sum(sales, cogsOf), oth = sum(all.filter(x => x.type === 'income' && !isSale(x)), x => x.amount);
  const opex = rank(all.filter(x => x.type === 'expense'), x => x.category);
  const op = sum(opex, r => r.value), gp = rev + oth - cg, np = gp - op;
  const row = (l, v, cls = '') => `<tr class="${cls}"><td>${l}</td><td class="n">${rp(v)}</td></tr>`;
  return `<div class="card-h"><div><div class="t">${t('Laba Rugi Sederhana · {y}', { y: year })}</div><div class="s">${esc(b.name)} · ${t(S.label)}</div></div></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Pos')}</th><th class="n">${t('Jumlah')}</th></tr></thead><tbody>
      ${row(t('Pendapatan penjualan'), rev)}${row(t('Pendapatan lain'), oth)}${row(t('Harga pokok penjualan (HPP)'), -cg)}
      <tr><td><b>${t('LABA KOTOR')}</b></td><td class="n"><b>${rp(gp)}</b></td></tr>
      ${opex.map(o => row('&nbsp;&nbsp;' + esc(t(o.label)), -o.value)).join('')}
      <tr><td><b>${t('TOTAL BIAYA OPERASIONAL')}</b></td><td class="n"><b>${rp(-op)}</b></td></tr></tbody>
      <tfoot><tr><td>${t('LABA BERSIH')} (${pct(np / (rev || 1), 1)})</td><td class="n">${rp(np)}</td></tr></tfoot></table></div>
    <p class="note">${t('Catatan: pembelian bahan/stok dicatat sebagai biaya operasional; HPP dihitung dari modal per unit di katalog.')}</p>`;
}

export function mount(el) {
  const rer = () => { el.innerHTML = render(); mount(el); };
  el.querySelector('[data-year]').onchange = (e) => { year = Number(e.target.value); rer(); };
  mountLinkCard(el);
  el.querySelector('[data-taxent]')?.addEventListener('change', async (e) => { const b = db.book(); await db.updateBook(b.id, { settings: { ...(b.settings || {}), tax_entity: e.target.value } }); });
  el.querySelector('[data-xlsx]').onclick = async (e) => {
    const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> ${t('Menyusun file…')}`;
    try {
      const { buildWorkbook } = await import('../export.js');
      const { wb, filename } = await buildWorkbook(year);
      download(filename, await wb.blob());
      toast(t('Excel berhasil dibuat'));
    } catch (err) { console.error(err); toast(err.message, 'err'); }
    btn.disabled = false; btn.innerHTML = `${icon('download', 18)} ${t('Unduh Excel {y}', { y: year })}`;
  };
  el.querySelector('[data-csv]').onclick = async () => { const { csv } = await import('../export.js'); download(`Moneva_${year}.csv`, new Blob([csv(year)], { type: 'text/csv;charset=utf-8' })); };
  el.querySelector('[data-print]').onclick = () => {
    const w = window.open('', '_blank'); if (!w) { toast(t('Izinkan pop-up untuk mencetak'), 'err'); return; }
    const css = [...document.styleSheets].map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
    w.document.write(`<!doctype html><html data-theme="light"><head><meta charset="utf-8"><title>Moneva</title><style>${css} body{background:#fff;padding:24px} .card{box-shadow:none;border:0}</style></head><body>${el.querySelector('#print-area').outerHTML}<script>setTimeout(()=>print(),400)<\/script></body></html>`);
    w.document.close();
  };
}
