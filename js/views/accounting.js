// Akuntansi (Bendahara & UMKM): siklus lengkap dari jurnal umum sampai neraca saldo setelah penutupan.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty } from '../ui.js';
import { esc, rp, fmtDate, toDate, sum, toLocalInput } from '../util.js';
import { cycle, ledgerFor, accFormat, accLabel, chartOfAccounts, TYPES, AJP_TEMPLATES, templateLines, balanced, nextLedgerRef } from '../accounting.js';

const S = { tab: 'ju', year: new Date().getFullYear(), acc: null, src: 'all', limit: 60, lk: null };
const STEPS = [
  ['ju', 'Jurnal Umum'], ['bb', 'Buku Besar'], ['ns', 'Neraca Saldo'], ['ajp', 'Jurnal Penyesuaian'], ['nssp', 'NS Setelah Penyesuaian'],
  ['lajur', 'Neraca Lajur'], ['lk', 'Laporan Keuangan'], ['jp', 'Jurnal Penutup'], ['nsst', 'NS Setelah Penutupan'],
];
const n0 = (v) => (Math.abs(v) < 0.5 ? '' : rp(v));
const neg = (v) => (v < -0.5 ? `(${rp(-v)})` : rp(v));
let memo = { key: '', c: null };
db.onChange(() => { memo.key = ''; });
function getCycle() {
  const b = db.book(); const key = b.id + '|' + S.year + '|' + accFormat(b);
  if (memo.key !== key) memo = { key, c: cycle(S.year, b) };
  return memo.c;
}

export function render() {
  const b = db.book(), c = getCycle(), fmt = accFormat(b);
  const step = STEPS.findIndex(s => s[0] === S.tab);
  const head = `<div class="page-h"><div><h1>${t('Akuntansi')}</h1><div class="note">${t('Cukup isi jurnal umum. Buku besar, neraca saldo, neraca lajur, laporan keuangan, jurnal penutup, dan neraca saldo setelah penutupan dibuat otomatis.')}</div></div>
    <div class="r"><div class="pill"><button data-y="-1" aria-label="${t('Tahun sebelumnya')}">${icon('chevronL', 15)}</button><button class="on" style="pointer-events:none">${S.year}</button><button data-y="1" aria-label="${t('Tahun berikutnya')}">${icon('chevronR', 15)}</button></div>
    <button class="btn" data-coa>${icon('list', 16)} ${t('Daftar akun')}</button></div></div>
    <div class="acc-format card"><div><div class="caps">${t('Format laporan buku ini')}</div><div class="note">${fmt === 'nirlaba' ? t('Nirlaba (ISAK 35): aset neto, laporan penghasilan komprehensif, perubahan aset neto.') : t('Umum: modal, laba rugi, perubahan modal, neraca.')}</div></div>
    <div class="seg" style="min-width:min(330px,100%)"><button class="${fmt === 'umum' ? 'on' : ''}" data-fmt="umum">${t('Umum')}</button><button class="${fmt === 'nirlaba' ? 'on' : ''}" data-fmt="nirlaba">${t('Nirlaba (ISAK 35)')}</button></div></div>
    <ol class="acc-steps" role="tablist">${STEPS.map(([k, l], i) => `<li><button role="tab" class="${k === S.tab ? 'on' : ''} ${i < step ? 'done' : ''}" data-tab="${k}"><span class="no">${i + 1}</span><span>${t(l)}</span></button></li>`).join('')}</ol>`;
  const body = { ju, bb, ns: () => trial(c.ns, t('Neraca Saldo'), t('Saldo akun setelah semua jurnal umum diposting ke buku besar.')), ajp, nssp: () => trial(c.nssp, t('Neraca Saldo Setelah Penyesuaian'), t('Neraca saldo ditambah jurnal penyesuaian.')), lajur, lk, jp, nsst: () => trial(c.nsst, t('Neraca Saldo Setelah Penutupan'), t('Hanya akun riil (aset, liabilitas, ekuitas/aset neto) yang tersisa; akun nominal sudah bersaldo nol.')) }[S.tab](c, b);
  return head + `<div id="acc-print">${body}</div>`;
}

export function mount(el) {
  const b = db.book();
  const re = () => { el.innerHTML = render(); mount(el); };
  el.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { S.tab = x.dataset.tab; re(); el.querySelector('.acc-steps .on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  el.querySelectorAll('[data-y]').forEach(x => x.onclick = () => { S.year += Number(x.dataset.y); S.limit = 60; re(); });
  el.querySelectorAll('[data-fmt]').forEach(x => x.onclick = async () => { if (accFormat(b) === x.dataset.fmt) return; await db.updateBook(b.id, { settings: { ...(b.settings || {}), acc_format: x.dataset.fmt } }); toast(t('Format laporan diubah')); });
  el.querySelector('[data-coa]').onclick = coaSheet;
  el.querySelectorAll('[data-new-ju]').forEach(x => x.onclick = () => entryForm(null, 'umum'));
  el.querySelectorAll('[data-new-ajp]').forEach(x => x.onclick = () => ajpTemplate());
  el.querySelectorAll('[data-new-ajp-manual]').forEach(x => x.onclick = () => entryForm(null, 'penyesuaian'));
  el.querySelectorAll('[data-entry]').forEach(x => x.onclick = () => {
    const id = x.dataset.entry;
    if (id.startsWith('tx:') || id.startsWith('open:') || id.startsWith('agg:')) { toast(id.startsWith('open:') ? t('Saldo awal diambil dari Kas & Rekening.') : t('Jurnal ini dibuat otomatis dari buku kas. Ubah lewat menu Transaksi.')); return; }
    const e = db.byId('ledger', id); if (e) entryForm(e, e.kind);
  });
  el.querySelectorAll('[data-src]').forEach(x => x.onclick = () => { S.src = x.dataset.src; S.limit = 60; re(); });
  el.querySelector('[data-more]')?.addEventListener('click', () => { S.limit += 120; re(); });
  el.querySelector('[data-accsel]')?.addEventListener('change', (e) => { S.acc = e.target.value; re(); });
  el.querySelectorAll('[data-goacc]').forEach(x => x.onclick = () => { S.acc = x.dataset.goacc; S.tab = 'bb'; re(); window.scrollTo({ top: 0 }); });
  el.querySelectorAll('[data-lk]').forEach(x => x.onclick = () => { S.lk = x.dataset.lk; re(); });
  el.querySelector('[data-print]')?.addEventListener('click', () => printArea(el.querySelector('#acc-print')));
}

// ---------- tampilan bantu ----------
const balBadge = (d, k) => (Math.abs(d - k) < 1 ? `<span class="badge ok">${icon('check', 13)} ${t('Seimbang')}</span>` : `<span class="badge bad">${t('Tidak seimbang')} · ${rp(Math.abs(d - k))}</span>`);
const autoNote = (c) => c.ju.some(e => e.agg) ? `<div class="note mt">${t('Transaksi kas tahun ini sangat banyak, jadi jurnal otomatis diringkas per hari per akun.')}</div>` : '';
function entryTable(list, c, { limit = Infinity, showSrc = true, newestFirst = true } = {}) {
  const shown = newestFirst ? list.slice(-limit).reverse() : list.slice(0, limit);
  const rows = shown.map(e => {
    const tot = sum(e.lines, l => l.debit);
    const lines = e.lines.filter(l => l.debit || l.credit).sort((a, b) => (b.debit ? 1 : 0) - (a.debit ? 1 : 0));
    return lines.map((l, i) => `<tr class="${i === 0 ? 'first' : ''}" data-entry="${esc(e.id)}">
      ${i === 0 ? `<td rowspan="${lines.length}" class="d">${fmtDate(e.date)}</td><td rowspan="${lines.length}" class="ref">${esc(e.ref_no || '')}</td>` : ''}
      <td class="${l.credit ? 'cr' : ''}">${esc(accLabel(c.map[l.acc]))}${i === 0 ? `<div class="memo">${esc(e.memo || '')}${showSrc ? (e.auto ? ` <span class="jtag">${t('dari buku kas')}</span>` : ` <span class="jtag man">${t('manual')}</span>`) : ''}</div>` : ''}</td>
      <td class="n">${n0(l.debit)}</td><td class="n">${n0(l.credit)}</td></tr>`).join('') + `<tr class="sp" aria-hidden="true"><td colspan="5" data-total="${tot}"></td></tr>`;
  }).join('');
  const D = sum(list.flatMap(e => e.lines), l => l.debit), K = sum(list.flatMap(e => e.lines), l => l.credit);
  const cards = shown.map(e => `<div class="jcard" data-entry="${esc(e.id)}"><div class="jc-h"><span>${fmtDate(e.date)}${e.ref_no ? ' · ' + esc(e.ref_no) : ''}</span>${showSrc ? (e.auto ? `<span class="jtag">${t('dari buku kas')}</span>` : `<span class="jtag man">${t('manual')}</span>`) : ''}</div>
    ${e.memo ? `<div class="memo">${esc(e.memo)}</div>` : ''}${e.lines.filter(l => l.debit || l.credit).sort((a, b) => (b.debit ? 1 : 0) - (a.debit ? 1 : 0)).map(l => `<div class="jc-l ${l.credit ? 'cr' : ''}"><span>${esc(accLabel(c.map[l.acc]))}</span><b>${rp(l.debit || l.credit)}</b><small>${l.debit ? 'D' : 'K'}</small></div>`).join('')}</div>`).join('');
  return `<div class="jcards">${cards}<div class="jc-tot"><span>${t('Total debit')} <b>${rp(D)}</b></span><span>${t('Total kredit')} <b>${rp(K)}</b></span></div></div><div class="table-wrap jtable"><table class="tbl jrnl"><thead><tr><th>${t('Tanggal')}</th><th>${t('Ref')}</th><th>${t('Akun & keterangan')}</th><th class="n">${t('Debit')}</th><th class="n">${t('Kredit')}</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="3">${t('Total')} (${list.length} ${t('jurnal')})</td><td class="n">${rp(D)}</td><td class="n">${rp(K)}</td></tr></tfoot></table></div>`;
}
function trial(rows, title, sub) {
  const D = sum(rows, r => r.debit), K = sum(rows, r => r.credit);
  const groups = Object.keys(TYPES).filter(ty => rows.some(r => r.a.type === ty));
  return `<section class="card"><div class="card-h"><div><div class="t">${title}</div><div class="s">${sub} ${t('Per 31 Desember {y}', { y: S.year })}</div></div><div class="r">${balBadge(D, K)}<button class="btn sm" data-print>${icon('file', 15)} ${t('Cetak')}</button></div></div>
  ${rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Kode')}</th><th>${t('Nama akun')}</th><th class="n">${t('Debit')}</th><th class="n">${t('Kredit')}</th></tr></thead><tbody>
  ${groups.map(g => `<tr class="grp"><td colspan="4">${t(TYPES[g].label)}</td></tr>` + rows.filter(r => r.a.type === g).map(r => `<tr class="click" data-goacc="${esc(r.a.key)}"><td class="code">${esc(r.a.code)}</td><td>${esc(t(r.a.name))}</td><td class="n">${n0(r.debit)}</td><td class="n">${n0(r.credit)}</td></tr>`).join('')).join('')}
  </tbody><tfoot><tr><td colspan="2">${t('Jumlah')}</td><td class="n">${rp(D)}</td><td class="n">${rp(K)}</td></tr></tfoot></table></div>` : empty('scale', t('Belum ada saldo'), t('Catat transaksi atau buat jurnal umum untuk tahun ini.'))}</section>`;
}

// ---------- 1. jurnal umum ----------
function ju(c) {
  const list = c.ju.filter(e => S.src === 'all' || (S.src === 'auto' ? e.auto : !e.auto));
  return `<section class="card"><div class="card-h"><div><div class="t">${t('Jurnal Umum')}</div><div class="s">${t('Setiap transaksi kas (manual, scan struk, suara, kasir) otomatis menjadi jurnal. Tambahkan jurnal non-kas di sini, misalnya pembelian kredit atau setoran aset.')}</div></div>
    <div class="r"><button class="btn primary" data-new-ju>${icon('plus', 16)} ${t('Jurnal umum')}</button></div></div>
    <div class="row wrap" style="gap:8px;margin-bottom:12px"><div class="tabs sm">${[['all', t('Semua')], ['auto', t('Dari buku kas')], ['manual', t('Manual')]].map(([k, l]) => `<button class="${S.src === k ? 'on' : ''}" data-src="${k}">${l}</button>`).join('')}</div>${balBadge(sum(list.flatMap(e => e.lines), l => l.debit), sum(list.flatMap(e => e.lines), l => l.credit))}</div>
    ${list.length ? entryTable(list, c, { limit: S.limit }) + (list.length > S.limit ? `<div class="center mt"><button class="btn" data-more>${t('Tampilkan lebih banyak')} (${list.length - S.limit})</button></div>` : '') : empty('journal', t('Belum ada jurnal'), t('Catat transaksi atau buat jurnal umum pertama.'), `<button class="btn primary" data-new-ju>${t('Buat jurnal umum')}</button>`)}
    ${autoNote(c)}</section>`;
}

// ---------- 2. buku besar ----------
function bb(c) {
  const used = c.coa.filter(a => a.type !== 'summary' && (c.open[a.key] || c.bal2[a.key] || c.ju.concat(c.ajp).some(e => e.lines.some(l => l.acc === a.key))));
  if (!used.length) return `<section class="card">${empty('book', t('Buku besar masih kosong'), t('Buku besar terisi otomatis dari jurnal umum.'))}</section>`;
  if (!S.acc || !used.some(a => a.key === S.acc)) S.acc = used[0].key;
  const L = ledgerFor(c, S.acc), a = L.a;
  return `<section class="card"><div class="card-h"><div><div class="t">${t('Buku Besar')}</div><div class="s">${t('Diposting otomatis dari jurnal umum dan jurnal penyesuaian. Saldo mengikuti saldo normal akun.')}</div></div><div class="r"><button class="btn sm" data-print>${icon('file', 15)} ${t('Cetak')}</button></div></div>
    <div class="row wrap" style="gap:12px;align-items:flex-end;margin-bottom:12px"><label class="field" style="margin:0;min-width:260px;flex:1"><span>${t('Akun')}</span><select class="input" data-accsel>${groupedOptions(used, S.acc)}</select></label>
    <div class="acc-meta"><span class="caps">${t('Saldo normal')}</span><b>${a.normal === 'debit' ? t('Debit') : t('Kredit')}</b></div><div class="acc-meta"><span class="caps">${t('Saldo akhir')}</span><b class="num">${neg(L.end)}</b></div></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Tanggal')}</th><th>${t('Keterangan')}</th><th>${t('Ref')}</th><th class="n">${t('Debit')}</th><th class="n">${t('Kredit')}</th><th class="n">${t('Saldo')}</th></tr></thead><tbody>
    ${L.rows.map(r => `<tr class="${r.opening ? 'grp' : ''}"><td>${fmtDate(r.date)}</td><td>${esc(r.memo || '')}${r.ajp ? ` <span class="jtag man">AJP</span>` : ''}</td><td class="ref">${esc(r.ref_no || '')}</td><td class="n">${n0(r.debit)}</td><td class="n">${n0(r.credit)}</td><td class="n"><b>${neg(r.bal)}</b></td></tr>`).join('')}
    </tbody><tfoot><tr><td colspan="3">${t('Saldo akhir')}</td><td class="n">${rp(sum(L.rows, r => r.debit))}</td><td class="n">${rp(sum(L.rows, r => r.credit))}</td><td class="n">${neg(L.end)}</td></tr></tfoot></table></div></section>`;
}
function groupedOptions(list, sel) {
  return Object.keys(TYPES).filter(ty => list.some(a => a.type === ty)).map(ty => `<optgroup label="${esc(t(TYPES[ty].label))}">${list.filter(a => a.type === ty).map(a => `<option value="${esc(a.key)}" ${a.key === sel ? 'selected' : ''}>${esc(accLabel(a))}</option>`).join('')}</optgroup>`).join('');
}

// ---------- 4. jurnal penyesuaian ----------
function ajp(c) {
  return `<section class="card"><div class="card-h"><div><div class="t">${t('Jurnal Penyesuaian')}</div><div class="s">${t('Dibuat di akhir periode agar saldo akun sesuai kenyataan. Pilih template lalu isi angkanya, atau tulis sendiri.')}</div></div>
    <div class="r"><button class="btn" data-new-ajp-manual>${icon('edit', 16)} ${t('Isi manual')}</button><button class="btn primary" data-new-ajp>${icon('plus', 16)} ${t('Pakai template')}</button></div></div>
    ${c.ajp.length ? entryTable(c.ajp, c, { showSrc: false, newestFirst: false }) : empty('scale', t('Belum ada jurnal penyesuaian'), t('Contoh: perlengkapan terpakai, penyusutan peralatan, beban yang masih harus dibayar.'), `<button class="btn primary" data-new-ajp>${t('Pakai template')}</button>`)}
    <div class="tpl-grid mt">${Object.entries(AJP_TEMPLATES).filter(([k]) => k !== 'manual').map(([k, v]) => `<div class="tpl"><b>${t(v.label)}</b><span>${t(v.hint)}</span></div>`).join('')}</div></section>`;
}

// ---------- 6. neraca lajur ----------
function lajur(c) {
  const cols = ['ns', 'ajp', 'nssp', 'lr', 'nrc'];
  const tot = Object.fromEntries(cols.map(k => [k, [sum(c.lajur, r => r[k][0]), sum(c.lajur, r => r[k][1])]]));
  const lrDiff = tot.lr[1] - tot.lr[0]; // kredit - debit = laba/surplus
  const label = c.fmt === 'nirlaba' ? (lrDiff >= 0 ? t('Surplus') : t('Defisit')) : (lrDiff >= 0 ? t('Laba bersih') : t('Rugi bersih'));
  const c2 = (v) => `<td class="n">${n0(v[0])}</td><td class="n">${n0(v[1])}</td>`;
  return `<section class="card"><div class="card-h"><div><div class="t">${t('Neraca Lajur (Kertas Kerja)')}</div><div class="s">${t('Sepuluh kolom: neraca saldo, penyesuaian, NS setelah penyesuaian, laba rugi, dan neraca.')}</div></div><div class="r">${balBadge(tot.nssp[0], tot.nssp[1])}<button class="btn sm" data-print>${icon('file', 15)} ${t('Cetak')}</button></div></div>
  <div class="table-wrap"><table class="tbl lajur"><thead><tr><th rowspan="2">${t('Kode')}</th><th rowspan="2">${t('Nama akun')}</th><th colspan="2" class="c">${t('Neraca Saldo')}</th><th colspan="2" class="c">${t('Penyesuaian')}</th><th colspan="2" class="c">${t('NS Disesuaikan')}</th><th colspan="2" class="c">${c.fmt === 'nirlaba' ? t('Aktivitas') : t('Laba Rugi')}</th><th colspan="2" class="c">${t('Neraca')}</th></tr>
  <tr>${cols.map(() => `<th class="n">D</th><th class="n">K</th>`).join('')}</tr></thead><tbody>
  ${c.lajur.map(r => `<tr><td class="code">${esc(r.a.code)}</td><td>${esc(t(r.a.name))}</td>${cols.map(k => c2(r[k])).join('')}</tr>`).join('')}
  </tbody><tfoot><tr><td colspan="2">${t('Jumlah')}</td>${cols.map(k => c2(tot[k])).join('')}</tr>
  <tr><td colspan="2">${label}</td><td colspan="6"></td>${lrDiff >= 0 ? `<td class="n">${n0(lrDiff)}</td><td></td><td></td><td class="n">${n0(lrDiff)}</td>` : `<td></td><td class="n">${n0(-lrDiff)}</td><td class="n">${n0(-lrDiff)}</td><td></td>`}</tr>
  <tr><td colspan="2">${t('Total')}</td><td colspan="6"></td><td class="n">${rp(tot.lr[0] + Math.max(0, lrDiff))}</td><td class="n">${rp(tot.lr[1] + Math.max(0, -lrDiff))}</td><td class="n">${rp(tot.nrc[0] + Math.max(0, -lrDiff))}</td><td class="n">${rp(tot.nrc[1] + Math.max(0, lrDiff))}</td></tr></tfoot></table></div></section>`;
}

// ---------- 7. laporan keuangan ----------
export function statements(c, b) {
  const nir = c.fmt === 'nirlaba';
  const bal = (k) => c.bal3[k] || 0;
  const real = c.coa.filter(a => TYPES[a.type].real && Math.abs(bal(a.key)) > 0.5);
  const isCurrent = (a) => a.type === 'asset' && !a.fixed;
  const cur = real.filter(isCurrent), fixed = real.filter(a => a.fixed || (a.type === 'contra'));
  const liab = real.filter(a => a.type === 'liability'), eq = real.filter(a => a.type === 'equity');
  const totA = sum(cur, a => bal(a.key)) + sum(fixed, a => bal(a.key));
  const totL = -sum(liab, a => bal(a.key)), totE = -sum(eq, a => bal(a.key));
  const line = (label, v, cls = '') => `<tr class="${cls}"><td>${label}</td><td class="n">${neg(v)}</td></tr>`;
  const hdr = (title) => `<div class="stmt-h"><div class="org">${esc((b.settings?.org_name) || b.name)}</div><div class="ttl">${title}</div><div class="per">${t('Untuk tahun yang berakhir 31 Desember {y}', { y: c.year })}</div></div>`;
  const revL = c.rev.map(r => line(esc(t(r.a.name)) + (nir && r.a.restricted ? ` <span class="jtag man">${t('dengan pembatasan')}</span>` : ''), r.credit - r.debit));
  const expL = c.expn.map(r => line(esc(t(r.a.name)), r.debit - r.credit));
  const keys = nir ? [['pk', t('Penghasilan Komprehensif')], ['pan', t('Perubahan Aset Neto')], ['pos', t('Posisi Keuangan')], ['ak', t('Arus Kas')]]
    : [['lr', t('Laba Rugi')], ['pm', t('Perubahan Modal')], ['pos', t('Neraca')], ['ak', t('Arus Kas')]];
  const tab = keys.some(k => k[0] === S.lk) ? S.lk : keys[0][0];
  let out = '';
  if (tab === 'lr' || tab === 'pk') {
    out = hdr(nir ? t('Laporan Penghasilan Komprehensif') : t('Laporan Laba Rugi')) + `<table class="stmt">
      <tr class="sec"><td colspan="2">${nir ? t('Pendapatan tanpa pembatasan') : t('Pendapatan')}</td></tr>${c.rev.filter(r => !(nir && r.a.restricted)).map(r => line(esc(t(r.a.name)), r.credit - r.debit)).join('')}
      ${line(t('Total pendapatan'), c.revUnrestricted, 'sub')}
      <tr class="sec"><td colspan="2">${t('Beban')}</td></tr>${expL.join('')}${line(t('Total beban'), c.expTotal, 'sub')}
      ${line(nir ? (c.netU >= 0 ? t('Surplus tahun berjalan') : t('Defisit tahun berjalan')) : (c.netU >= 0 ? t('Laba bersih') : t('Rugi bersih')), c.netU, 'grand')}
      ${nir ? `<tr class="sec"><td colspan="2">${t('Dengan pembatasan dari pemberi sumber daya')}</td></tr>${c.rev.filter(r => r.a.restricted).map(r => line(esc(t(r.a.name)), r.credit - r.debit)).join('') || line(t('Tidak ada'), 0)}
      ${line(t('Total penghasilan komprehensif'), c.netU + c.revRestricted, 'grand')}` : ''}</table>`;
  } else if (tab === 'pm' || tab === 'pan') {
    out = nir ? hdr(t('Laporan Perubahan Aset Neto')) + `<table class="stmt">
      <tr class="sec"><td colspan="2">${t('Aset neto tanpa pembatasan')}</td></tr>${line(t('Saldo awal'), c.eqOpen)}${line(t('Penambahan langsung (saldo awal kas / setoran)'), c.eqAdded)}${line(c.netU >= 0 ? t('Surplus tahun berjalan') : t('Defisit tahun berjalan'), c.netU)}${line(t('Saldo akhir'), c.eqOpen + c.eqAdded + c.netU, 'sub')}
      <tr class="sec"><td colspan="2">${t('Aset neto dengan pembatasan')}</td></tr>${line(t('Saldo awal'), c.andpOpen)}${line(t('Penambahan'), c.andpAdded + c.revRestricted)}${line(t('Saldo akhir'), c.andpOpen + c.andpAdded + c.revRestricted, 'sub')}
      ${line(t('Total aset neto'), c.eqOpen + c.eqAdded + c.netU + c.andpOpen + c.andpAdded + c.revRestricted, 'grand')}</table>`
      : hdr(t('Laporan Perubahan Modal')) + `<table class="stmt">${line(t('Modal awal'), c.eqOpen)}${line(t('Setoran modal'), c.eqAdded)}${line(c.netU >= 0 ? t('Laba bersih') : t('Rugi bersih'), c.netU)}${line(t('Prive'), -c.drawing)}${line(t('Modal akhir'), c.eqOpen + c.eqAdded + c.netU - c.drawing, 'grand')}</table>`;
  } else if (tab === 'pos') {
    out = hdr(nir ? t('Laporan Posisi Keuangan') : t('Neraca')).replace(t('Untuk tahun yang berakhir 31 Desember {y}', { y: c.year }), t('Per 31 Desember {y}', { y: c.year })) + `<div class="stmt-2"><table class="stmt">
      <tr class="sec"><td colspan="2">${t('Aset lancar')}</td></tr>${cur.map(a => line(esc(t(a.name)), bal(a.key))).join('')}${line(t('Total aset lancar'), sum(cur, a => bal(a.key)), 'sub')}
      ${fixed.length ? `<tr class="sec"><td colspan="2">${t('Aset tetap')}</td></tr>${fixed.map(a => line(esc(t(a.name)), bal(a.key))).join('')}${line(t('Total aset tetap'), sum(fixed, a => bal(a.key)), 'sub')}` : ''}
      ${line(t('TOTAL ASET'), totA, 'grand')}</table><table class="stmt">
      <tr class="sec"><td colspan="2">${t('Liabilitas')}</td></tr>${liab.map(a => line(esc(t(a.name)), -bal(a.key))).join('') || line(t('Tidak ada'), 0)}${line(t('Total liabilitas'), totL, 'sub')}
      <tr class="sec"><td colspan="2">${nir ? t('Aset neto') : t('Ekuitas')}</td></tr>${eq.map(a => line(esc(t(a.name)), -bal(a.key))).join('')}${line(nir ? t('Total aset neto') : t('Total ekuitas'), totE, 'sub')}
      ${line(nir ? t('TOTAL LIABILITAS & ASET NETO') : t('TOTAL LIABILITAS & EKUITAS'), totL + totE, 'grand')}</table></div><div class="mt">${balBadge(totA, totL + totE)}</div>`;
  } else {
    const sec = (k, l) => { const e = Object.entries(c.cf[k]); const s = sum(e, x => x[1]); return `<tr class="sec"><td colspan="2">${l}</td></tr>${e.map(([n, v]) => line(esc(n), v)).join('') || line(t('Tidak ada'), 0)}${line(t('Arus kas bersih'), s, 'sub')}`; };
    const net = sum(Object.values(c.cf).flatMap(o => Object.values(o)), v => v);
    out = hdr(t('Laporan Arus Kas')) + `<table class="stmt">${sec('operasi', t('Aktivitas operasi'))}${sec('investasi', t('Aktivitas investasi'))}${sec('pendanaan', t('Aktivitas pendanaan'))}
      ${line(t('Kenaikan (penurunan) kas'), net, 'sub')}${line(t('Kas awal tahun'), c.cashOpen)}${line(t('Kas akhir tahun'), c.cashOpen + net, 'grand')}</table><div class="note mt">${t('Metode langsung, disusun dari jurnal yang melibatkan akun kas & rekening.')}</div>`;
  }
  return { keys, tab, html: out };
}
function lk(c, b) {
  const st = statements(c, b);
  return `<section class="card"><div class="card-h"><div><div class="t">${t('Laporan Keuangan')}</div><div class="s">${c.fmt === 'nirlaba' ? t('Format entitas berorientasi nonlaba (ISAK 35).') : t('Format umum untuk usaha (selaras SAK EMKM).')}</div></div><div class="r"><button class="btn sm" data-print>${icon('file', 15)} ${t('Cetak / PDF')}</button></div></div>
    <div class="tabs sm" style="margin-bottom:14px">${st.keys.map(([k, l]) => `<button class="${st.tab === k ? 'on' : ''}" data-lk="${k}">${l}</button>`).join('')}</div>
    <div class="stmt-wrap">${st.html}</div></section>`;
}

// ---------- 8. jurnal penutup ----------
function jp(c) {
  const list = c.jp.map((e, i) => ({ ...e, id: 'jp' + i, auto: true }));
  return `<section class="card"><div class="card-h"><div><div class="t">${t('Jurnal Penutup')}</div><div class="s">${c.fmt === 'nirlaba' ? t('Dibuat otomatis per 31 Desember: menutup pendapatan dan beban ke ikhtisar, lalu surplus/defisit ke aset neto.') : t('Dibuat otomatis per 31 Desember: menutup pendapatan, beban, dan prive ke ikhtisar laba rugi dan modal.')}</div></div><div class="r"><button class="btn sm" data-print>${icon('file', 15)} ${t('Cetak')}</button></div></div>
  ${list.length ? entryTable(list, c, { showSrc: false, newestFirst: false }) : empty('journal', t('Tidak ada akun nominal untuk ditutup'), t('Jurnal penutup muncul setelah ada pendapatan atau beban di tahun ini.'))}</section>`;
}

// ---------- formulir jurnal ----------
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
const fmtIn = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
function entryForm(e, kind) {
  const isNew = !e;
  const coa = chartOfAccounts().filter(a => a.type !== 'summary' && !a.archived);
  const def = new Date(); if (kind === 'penyesuaian' && S.year !== def.getFullYear()) def.setFullYear(S.year, 11, 31); else if (kind === 'penyesuaian') def.setMonth(11, 31);
  e = e || { date: def.toISOString(), ref_no: nextLedgerRef(kind), memo: '', kind, lines: [{ acc: '', debit: 0, credit: 0 }, { acc: '', debit: 0, credit: 0 }] };
  let lines = e.lines.map(l => ({ ...l }));
  const lineRow = (l, i) => `<div class="jl" data-i="${i}"><select class="input" data-a>${'<option value="">' + t('Pilih akun…') + '</option>' + groupedOptions(coa, l.acc)}</select>
    <input class="input num" data-d inputmode="numeric" placeholder="${t('Debit')}" value="${fmtIn(l.debit)}"><input class="input num" data-c inputmode="numeric" placeholder="${t('Kredit')}" value="${fmtIn(l.credit)}">
    <button type="button" class="btn sm ghost" data-rm aria-label="${t('Hapus baris')}">${icon('close', 14)}</button></div>`;
  openSheet({
    title: (isNew ? '' : t('Ubah') + ' ') + (kind === 'penyesuaian' ? t('Jurnal penyesuaian') : t('Jurnal umum')), wide: true,
    body: `<form data-f><div class="grid g3" style="gap:10px"><label class="field"><span>${t('Tanggal')}</span><input class="input" type="datetime-local" name="date" value="${toLocalInput(e.date)}" required></label>
      <label class="field"><span>${t('No. bukti / ref')}</span><input class="input" name="ref_no" value="${esc(e.ref_no || '')}"></label><label class="field"><span>${t('Keterangan')}</span><input class="input" name="memo" value="${esc(e.memo || '')}" required></label></div>
      <div class="jl head"><span>${t('Akun')}</span><span>${t('Debit')}</span><span>${t('Kredit')}</span><span></span></div><div data-lines></div>
      <button type="button" class="btn sm" data-addl>${icon('plus', 14)} ${t('Tambah baris')}</button>
      <div class="jl-tot" data-tot></div>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan jurnal')}</button></div></form>`,
    onMount: (el, close) => {
      const box = el.querySelector('[data-lines]');
      const read = () => { lines = [...box.querySelectorAll('.jl')].map(r => ({ acc: r.querySelector('[data-a]').value, debit: unfmt(r.querySelector('[data-d]').value), credit: unfmt(r.querySelector('[data-c]').value) })); };
      const tot = () => { read(); const D = sum(lines, l => l.debit), K = sum(lines, l => l.credit); el.querySelector('[data-tot]').innerHTML = `<span>${t('Total debit')} <b>${rp(D)}</b></span><span>${t('Total kredit')} <b>${rp(K)}</b></span>${balBadge(D, K)}`; };
      const draw = () => { box.innerHTML = lines.map(lineRow).join(''); bind(); tot(); };
      const bind = () => box.querySelectorAll('.jl').forEach(r => {
        r.querySelectorAll('[data-d],[data-c]').forEach(inp => inp.oninput = () => { inp.value = fmtIn(unfmt(inp.value)); if (unfmt(inp.value)) r.querySelector(inp.matches('[data-d]') ? '[data-c]' : '[data-d]').value = ''; tot(); });
        r.querySelector('[data-a]').onchange = tot;
        r.querySelector('[data-rm]').onclick = () => { read(); if (lines.length <= 2) return; lines.splice(+r.dataset.i, 1); setTimeout(draw); };
      });
      el.querySelector('[data-addl]').onclick = () => { read(); const D = sum(lines, l => l.debit), K = sum(lines, l => l.credit); lines.push({ acc: '', debit: K > D ? K - D : 0, credit: D > K ? D - K : 0 }); setTimeout(draw); };
      draw();
      el.querySelector('[data-f]').onsubmit = async (ev) => {
        ev.preventDefault(); read();
        const ls = lines.filter(l => l.acc && (l.debit || l.credit));
        if (lines.some(l => !l.acc && (l.debit || l.credit))) { toast(t('Pilih akun untuk setiap baris yang berisi angka.'), 'err'); return; }
        if (ls.length < 2 || !balanced(ls)) { toast(t('Jurnal belum seimbang: total debit harus sama dengan total kredit.'), 'err'); return; }
        const E = ev.target.elements;
        const row = { date: new Date(E.date.value).toISOString(), ref_no: E.ref_no.value.trim(), memo: E.memo.value.trim(), kind, template: e.template || '', lines: ls };
        if (isNew) await db.add('ledger', row); else await db.update('ledger', e.id, row);
        S.year = toDate(row.date).getFullYear(); toast(t('Jurnal tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(t('Hapus jurnal ini?'), { ok: t('Hapus'), danger: true })) { await db.remove('ledger', e.id); close(); } });
    },
  });
}

function ajpTemplate() {
  const c = getCycle();
  const coa = chartOfAccounts();
  const expA = coa.filter(a => a.type === 'expense' && !a.archived), revA = coa.filter(a => a.type === 'revenue' && !a.archived);
  const fields = {
    perlengkapan: () => `<div class="note">${t('Saldo perlengkapan saat ini')}: <b>${rp(c.bal1['std:perlengkapan'] || 0)}</b></div><label class="field"><span>${t('Sisa perlengkapan menurut hitungan fisik')}</span><input class="input num" name="physical" inputmode="numeric"></label>`,
    penyusutan: () => `<div class="grid g2" style="gap:10px"><label class="field"><span>${t('Harga perolehan peralatan')}</span><input class="input num" name="cost" inputmode="numeric" value="${fmtIn(c.bal1['std:peralatan'] || 0)}"></label><label class="field"><span>${t('Nilai sisa')}</span><input class="input num" name="residual" inputmode="numeric" value="0"></label>
      <label class="field"><span>${t('Umur manfaat (tahun)')}</span><input class="input" type="number" min="1" name="life" value="4"></label><label class="field"><span>${t('Bulan pemakaian tahun ini')}</span><input class="input" type="number" min="1" max="12" name="months" value="12"></label></div>`,
    dibayardimuka: () => amountTarget(expA, t('Akun beban')),
    bmhd: () => amountTarget(expA, t('Akun beban')),
    pdd: () => amountTarget(revA, t('Akun pendapatan')),
    piutangpendapatan: () => amountTarget(revA, t('Akun pendapatan')),
  };
  function amountTarget(list, label) { return `<label class="field"><span>${label}</span><select class="input" name="target">${list.map(a => `<option value="${esc(a.key)}">${esc(accLabel(a))}</option>`).join('')}</select></label><label class="field"><span>${t('Jumlah')}</span><input class="input num" name="amount" inputmode="numeric"></label>`; }
  let kind = 'perlengkapan';
  openSheet({
    title: t('Jurnal penyesuaian dari template'), wide: true,
    body: `<form data-f><label class="field"><span>${t('Jenis penyesuaian')}</span><select class="input" name="kind">${Object.entries(AJP_TEMPLATES).filter(([k]) => k !== 'manual').map(([k, v]) => `<option value="${k}">${t(v.label)}</option>`).join('')}</select></label>
      <div class="note" data-hint></div><div data-fields class="mt"></div>
      <label class="field"><span>${t('Tanggal')}</span><input class="input" type="date" name="date" value="${S.year}-12-31"></label>
      <div class="caps mt">${t('Pratinjau jurnal')}</div><div data-prev class="tpl-prev"></div>
      <button class="btn primary block mt">${t('Simpan jurnal penyesuaian')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]');
      const vals = () => { const o = {}; for (const x of f.querySelectorAll('[data-fields] [name]')) o[x.name] = x.classList.contains('num') ? unfmt(x.value) : x.value; return o; };
      const prev = () => { const ls = templateLines(kind, vals(), c).filter(l => l.debit || l.credit); el.querySelector('[data-prev]').innerHTML = ls.length && ls[0].debit ? ls.map(l => `<div class="${l.credit ? 'cr' : ''}"><span>${esc(accLabel(c.map[l.acc] || chartOfAccounts().find(a => a.key === l.acc)))}</span><b>${rp(l.debit || l.credit)}</b><small>${l.debit ? t('Debit') : t('Kredit')}</small></div>`).join('') : `<span class="note">${t('Isi angka untuk melihat jurnalnya.')}</span>`; return ls; };
      const draw = () => { kind = f.elements.kind.value; el.querySelector('[data-hint]').textContent = t(AJP_TEMPLATES[kind].hint); el.querySelector('[data-fields]').innerHTML = fields[kind](); el.querySelectorAll('[data-fields] input, [data-fields] select').forEach(x => x.oninput = x.onchange = () => { if (x.classList.contains('num')) x.value = fmtIn(unfmt(x.value)); prev(); }); prev(); };
      f.elements.kind.onchange = draw; draw();
      f.onsubmit = async (ev) => {
        ev.preventDefault(); const ls = prev();
        if (!balanced(ls)) { toast(t('Jumlahnya masih nol. Isi angkanya dulu.'), 'err'); return; }
        await db.add('ledger', { date: new Date(f.elements.date.value + 'T23:00').toISOString(), ref_no: nextLedgerRef('penyesuaian'), memo: t(AJP_TEMPLATES[kind].label), kind: 'penyesuaian', template: kind, lines: ls });
        toast(t('Jurnal tersimpan')); close();
      };
    },
  });
}

// ---------- daftar akun ----------
function coaSheet() {
  const b = db.book(); const nir = accFormat(b) === 'nirlaba';
  const restricted = new Set(b.settings?.acc_restricted || []);
  const coa = chartOfAccounts();
  openSheet({
    title: t('Daftar akun'), wide: true,
    body: `<p class="note" style="margin-top:0">${t('Akun kas, pendapatan, dan beban dibuat otomatis dari Kas & Rekening serta kategori transaksi. Tambahkan akun lain sesuai kebutuhan.')}</p>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Kode')}</th><th>${t('Nama akun')}</th><th>${t('Kelompok')}</th><th>${t('Sumber')}</th>${nir ? `<th>${t('Dengan pembatasan')}</th>` : ''}<th></th></tr></thead><tbody>
    ${coa.filter(a => a.type !== 'summary').map(a => `<tr><td class="code">${esc(a.code)}</td><td>${esc(t(a.name))}</td><td>${t(TYPES[a.type].label)}</td><td><span class="jtag ${a.custom ? 'man' : ''}">${a.custom ? t('buatan sendiri') : a.auto ? t('otomatis') : t('standar')}</span></td>
      ${nir ? `<td>${a.type === 'revenue' ? `<input type="checkbox" data-restr="${esc(a.key)}" ${a.restricted || restricted.has(a.key) ? 'checked' : ''} ${a.custom ? 'disabled' : ''}>` : ''}</td>` : ''}
      <td>${a.custom ? `<button class="btn sm ghost" data-ed="${a.id}">${icon('edit', 14)}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <form data-f class="card mt" style="box-shadow:none"><div class="caps">${t('Tambah akun')}</div><div class="grid g3 mt" style="gap:10px">
      <label class="field"><span>${t('Kode')}</span><input class="input" name="code" placeholder="1-601" required></label><label class="field"><span>${t('Nama akun')}</span><input class="input" name="name" required></label>
      <label class="field"><span>${t('Kelompok')}</span><select class="input" name="type">${Object.entries(TYPES).filter(([k]) => k !== 'summary' && (k !== 'drawing' || !nir)).map(([k, v]) => `<option value="${k}">${t(v.label)}</option>`).join('')}</select></label></div>
      ${nir ? `<label class="check"><input type="checkbox" name="restricted"> ${t('Pendapatan dengan pembatasan dari pemberi sumber daya')}</label>` : ''}<button class="btn primary mt">${t('Tambah akun')}</button></form>`,
    onMount: (el, close) => {
      el.querySelectorAll('[data-restr]').forEach(x => x.onchange = async () => { const s = new Set(db.book().settings?.acc_restricted || []); x.checked ? s.add(x.dataset.restr) : s.delete(x.dataset.restr); await db.updateBook(b.id, { settings: { ...(db.book().settings || {}), acc_restricted: [...s] } }); });
      el.querySelector('[data-f]').onsubmit = async (e) => { e.preventDefault(); const E = e.target.elements; await db.add('accounts', { code: E.code.value.trim(), name: E.name.value.trim(), type: E.type.value, restricted: !!E.restricted?.checked, archived: false }); toast(t('Akun ditambahkan')); close(); setTimeout(coaSheet, 50); };
      el.querySelectorAll('[data-ed]').forEach(x => x.onclick = () => { close(); setTimeout(() => accForm(db.byId('accounts', x.dataset.ed)), 50); });
    },
  });
}
function accForm(a) {
  openSheet({
    title: t('Ubah akun'),
    body: `<form data-f><label class="field"><span>${t('Kode')}</span><input class="input" name="code" value="${esc(a.code)}"></label><label class="field"><span>${t('Nama akun')}</span><input class="input" name="name" value="${esc(a.name)}"></label>
      <label class="check"><input type="checkbox" name="archived" ${a.archived ? 'checked' : ''}> ${t('Arsipkan (sembunyikan dari pilihan)')}</label><div class="row mt"><button type="button" class="btn danger" data-del>${icon('trash', 16)}</button><button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      el.querySelector('[data-f]').onsubmit = async (e) => { e.preventDefault(); const E = e.target.elements; await db.update('accounts', a.id, { code: E.code.value.trim(), name: E.name.value.trim(), archived: E.archived.checked }); close(); };
      el.querySelector('[data-del]').onclick = async () => {
        if (db.rows('ledger').some(e => (e.lines || []).some(l => l.acc === 'c:' + a.id))) { toast(t('Akun sudah dipakai di jurnal. Arsipkan saja.'), 'err'); return; }
        if (await confirmDialog(t('Hapus akun ini?'), { ok: t('Hapus'), danger: true })) { await db.remove('accounts', a.id); close(); }
      };
    },
  });
}

function printArea(node) {
  const w = window.open('', '_blank'); if (!w) { toast(t('Izinkan pop-up untuk mencetak'), 'err'); return; }
  const css = [...document.styleSheets].map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
  const clone = node.cloneNode(true); clone.querySelectorAll('button, .tabs').forEach(x => x.remove());
  w.document.write(`<!doctype html><html data-theme="light"><head><meta charset="utf-8"><title>Moneva</title><style>${css} body{background:#fff;padding:24px} .card{box-shadow:none;border:0} .table-wrap{overflow:visible}</style></head><body>${clone.outerHTML}<script>setTimeout(()=>print(),400)<\/script></body></html>`);
  w.document.close();
}
