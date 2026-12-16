// Bendahara: pengajuan reimburse dari anggota (lewat link formulir publik) + link transparansi kas.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty } from '../ui.js';
import { esc, rp, fmtDate, ymd, sum } from '../util.js';
import { categoriesFor, BENDAHARA } from '../personas.js';
import { openWA } from '../biz.js';

let tab = 'pending';
let lastPull = 0;
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
const fmtIn = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
export const pendingReimb = () => db.rows('reimbursements').filter(r => r.status === 'pending');

// kartu link publik (dipakai di halaman ini & laporan)
export function linkCard(kind) {
  const cloud = db.state.mode === 'cloud';
  const L = db.publicLink(kind);
  const title = kind === 'reimburse' ? t('Link formulir reimburse') : t('Link transparansi kas');
  const sub = kind === 'reimburse' ? t('Bagikan ke anggota. Mereka cukup isi nama, nominal, dan foto nota tanpa perlu akun.') : t('Anggota bisa melihat saldo, pemasukan, pengeluaran, dan daftar transaksi. Hanya bisa dibaca, tidak bisa diubah.');
  let body;
  if (!cloud) body = `<p class="note">${t('Link publik butuh data tersimpan di cloud. Masuk akun dulu di Pengaturan.')}</p><a class="btn sm" href="#/settings">${t('Masuk / Daftar')}</a>`;
  else if (!L) body = `<button class="btn primary" data-link-new="${kind}">${icon('plus', 15)} ${t('Buat link')}</button>`;
  else {
    const url = db.publicUrl(kind, L.token);
    body = `<div class="linkbox"><input class="input" readonly value="${esc(url)}" data-link-url></div>
      <div class="row mt" style="flex-wrap:wrap;gap:6px"><button class="btn sm primary" data-link-copy="${esc(url)}">${t('Salin link')}</button><button class="btn sm" data-link-wa="${kind}" data-url="${esc(url)}">WhatsApp</button>
      <a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">${t('Buka')}</a><button class="btn sm ghost" data-link-new="${kind}">${t('Ganti link')}</button><button class="btn sm ghost" data-link-off="${kind}">${t('Matikan')}</button></div>`;
  }
  return `<section class="card linkcard"><div class="card-h"><div><div class="t">${title}</div><div class="s">${sub}</div></div></div>${body}</section>`;
}
export function mountLinkCard(el) {
  el.querySelectorAll('[data-link-new]').forEach(x => x.onclick = async () => {
    if (db.publicLink(x.dataset.linkNew) && !(await confirmDialog(t('Link lama akan berhenti berfungsi. Lanjutkan?'), { ok: t('Ganti') }))) return;
    try { await db.createPublicLink(x.dataset.linkNew); toast(t('Link dibuat')); } catch (e) { toast(e.message, 'err'); }
  });
  el.querySelectorAll('[data-link-off]').forEach(x => x.onclick = async () => { if (await confirmDialog(t('Matikan link ini? Orang yang memegang link tidak bisa membukanya lagi.'), { ok: t('Matikan'), danger: true })) await db.disablePublicLink(x.dataset.linkOff); });
  el.querySelectorAll('[data-link-copy]').forEach(x => x.onclick = async () => { try { await navigator.clipboard.writeText(x.dataset.linkCopy); toast(t('Link disalin')); } catch { el.querySelector('[data-link-url]')?.select(); } });
  el.querySelectorAll('[data-link-wa]').forEach(x => x.onclick = () => {
    const b = db.book(), org = b.settings?.org_name || b.name;
    const msg = x.dataset.linkWa === 'reimburse' ? t('Halo semua! Untuk pengajuan reimburse {o}, isi formulir ini dan lampirkan foto nota ya: {u}', { o: org, u: x.dataset.url }) : t('Laporan kas {o} bisa dilihat kapan saja di sini: {u}', { o: org, u: x.dataset.url });
    openWA('', msg);
  });
}

export function render() {
  const all = db.rows('reimbursements').slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const by = { pending: all.filter(r => r.status === 'pending'), approved: all.filter(r => r.status === 'approved'), rejected: all.filter(r => r.status === 'rejected') };
  const list = by[tab];
  return `<div class="page-h"><div><h1>${t('Reimburse')}</h1><div class="note">${t('Anggota mengajukan lewat link, bendahara menyetujui, lalu otomatis tercatat di buku kas umum.')}</div></div>
    <div class="r">${db.state.mode === 'cloud' ? `<button class="btn" data-sync title="${t('Muat pengajuan terbaru')}">${icon('swap', 16)} ${t('Muat ulang')}</button>` : ''}<button class="btn" data-manual>${icon('plus', 16)} ${t('Catat pengajuan')}</button></div></div>
  <div class="grid g2">${linkCard('reimburse')}
    <section class="card"><div class="card-h"><div><div class="t">${t('Ringkasan')}</div></div></div>
      <div class="grid g3" style="gap:10px"><div class="mini"><span class="caps">${t('Menunggu')}</span><b class="num">${by.pending.length}</b><small>${rp(sum(by.pending, r => r.amount))}</small></div>
      <div class="mini"><span class="caps">${t('Disetujui')}</span><b class="num">${by.approved.length}</b><small>${rp(sum(by.approved, r => r.amount))}</small></div>
      <div class="mini"><span class="caps">${t('Ditolak')}</span><b class="num">${by.rejected.length}</b><small>${rp(sum(by.rejected, r => r.amount))}</small></div></div></section></div>
  <div class="tabs mt" role="tablist">${[['pending', t('Menunggu')], ['approved', t('Disetujui')], ['rejected', t('Ditolak')]].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${l} (${by[k].length})</button>`).join('')}</div>
  <section class="card mt">${list.length ? `<div class="reimb-list">${list.map(r => `<div class="reimb">
      <button class="thumb" data-photo="${r.id}" ${r.photo ? '' : 'disabled'}>${r.photo ? `<img data-src="${esc(r.photo)}" alt="${t('Nota')}">` : icon('receipt', 22)}</button>
      <div class="mid"><b>${esc(r.name)}</b><small>${fmtDate(r.date)}${r.division ? ' · ' + esc(r.division) : ''}</small>${r.note ? `<p>${esc(r.note)}</p>` : ''}${r.review_note ? `<p class="note">${t('Catatan')}: ${esc(r.review_note)}</p>` : ''}</div>
      <div class="end"><b class="num">${rp(r.amount)}</b>
        <div class="row" style="gap:4px;margin-top:6px;justify-content:flex-end">${r.status === 'pending' ? `<button class="btn sm ghost" data-reject="${r.id}">${t('Tolak')}</button><button class="btn sm primary" data-approve="${r.id}">${t('Setujui')}</button>` : `<button class="btn sm" data-notify="${r.id}">WhatsApp</button>`}</div></div></div>`).join('')}</div>`
    : empty('receipt', tab === 'pending' ? t('Tidak ada pengajuan menunggu') : t('Belum ada data'), t('Bagikan link formulir ke anggota untuk mulai menerima pengajuan.'))}</section>`;
}

export function mount(el) {
  const rer = () => { el.innerHTML = render(); mount(el); };
  mountLinkCard(el);
  el.querySelector('[data-sync]')?.addEventListener('click', async () => { try { await db.pullCloud(); toast(t('Data terbaru dimuat')); } catch (e) { toast(e.message, 'err'); } });
  if (db.state.mode === 'cloud' && Date.now() - lastPull > 60000) { lastPull = Date.now(); db.pullCloud().catch(() => {}); }
  el.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { tab = x.dataset.tab; rer(); });
  el.querySelector('[data-manual]').onclick = manualForm;
  el.querySelectorAll('[data-approve]').forEach(x => x.onclick = () => approveForm(db.byId('reimbursements', x.dataset.approve)));
  el.querySelectorAll('[data-reject]').forEach(x => x.onclick = () => rejectForm(db.byId('reimbursements', x.dataset.reject)));
  el.querySelectorAll('[data-notify]').forEach(x => x.onclick = () => notify(db.byId('reimbursements', x.dataset.notify)));
  el.querySelectorAll('img[data-src]').forEach(async (img) => { const u = await photoUrl(img.dataset.src); if (u) img.src = u; });
  el.querySelectorAll('[data-photo]').forEach(x => x.onclick = async () => { const r = db.byId('reimbursements', x.dataset.photo); const u = await photoUrl(r.photo); if (u) openSheet({ title: t('Nota {n}', { n: r.name }), body: `<img src="${esc(u)}" alt="" style="width:100%;border-radius:12px">` }); });
}
const photoUrl = (p) => (!p ? null : p.startsWith('data:') ? p : db.receiptUrl('rb:' + p));

function notify(r) {
  const b = db.book(), org = b.settings?.org_name || b.name;
  const msg = r.status === 'approved' ? t('Halo {n}, pengajuan reimburse {v} ke {o} sudah disetujui dan dicairkan. Terima kasih!', { n: r.name, v: rp(r.amount), o: org })
    : t('Halo {n}, pengajuan reimburse {v} ke {o} belum bisa disetujui{c}.', { n: r.name, v: rp(r.amount), o: org, c: r.review_note ? ': ' + r.review_note : '' });
  openWA(r.phone, msg);
}

function approveForm(r) {
  const b = db.book(), ws = db.cashWallets();
  const cats = categoriesFor(b, db.rows('categories')).expense.map(c => c.name);
  const divs = b.settings?.divisions?.length ? b.settings.divisions : BENDAHARA.divisions;
  openSheet({
    title: t('Setujui reimburse {n}', { n: r.name }),
    body: `<form data-f><div class="cols-2"><label class="field"><span>${t('Nominal dicairkan')}</span><input class="input num" name="amount" inputmode="numeric" value="${fmtIn(r.amount)}"></label>
      <label class="field"><span>${t('Dibayar dari')}</span><select class="input" name="wallet">${ws.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></label></div>
      <div class="cols-2"><label class="field"><span>${t('Akun / kategori')}</span><select class="input" name="cat">${cats.map(c => `<option ${c === r.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label class="field"><span>${t('Bidang')}</span><select class="input" name="div">${divs.map(d => `<option ${d === r.division ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label></div>
      <label class="field"><span>${t('Tanggal cair')}</span><input class="input" type="date" name="date" value="${ymd(new Date())}"></label>
      <p class="note">${t('Setelah disetujui, Moneva mencatat pengeluaran di buku kas umum lengkap dengan foto notanya.')}</p>
      <button class="btn primary block">${t('Setujui & catat')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      E.amount.oninput = () => { E.amount.value = fmtIn(unfmt(E.amount.value)); };
      f.onsubmit = async (e) => {
        e.preventDefault(); const amount = unfmt(E.amount.value); if (!amount) return;
        const tx = await db.add('transactions', { type: 'expense', amount, wallet_id: E.wallet.value, category: E.cat.value, division: E.div.value, date: new Date(E.date.value + 'T12:00').toISOString(), source: 'reimburse', link: 'reimb:' + r.id, customer: r.name,
          note: t('Reimburse {n}', { n: r.name }) + (r.note ? ' · ' + r.note : ''), receipt: r.photo ? (r.photo.startsWith('data:') ? r.photo : 'rb:' + r.photo) : null });
        await db.update('reimbursements', r.id, { status: 'approved', tx_id: tx.id, category: E.cat.value, amount });
        toast(t('Reimburse disetujui & tercatat')); close();
        if (r.phone) setTimeout(async () => { if (await confirmDialog(t('Kabari {n} lewat WhatsApp?', { n: r.name }), { ok: 'WhatsApp' })) notify(db.byId('reimbursements', r.id)); }, 300);
      };
    },
  });
}

function rejectForm(r) {
  openSheet({
    title: t('Tolak pengajuan {n}', { n: r.name }),
    body: `<form data-f><label class="field"><span>${t('Alasan (dikirim ke pengaju)')}</span><textarea class="input" name="note" rows="3" placeholder="${t('mis. nota tidak terbaca, mohon kirim ulang')}"></textarea></label><button class="btn danger block mt">${t('Tolak pengajuan')}</button></form>`,
    onMount: (el, close) => { el.querySelector('[data-f]').onsubmit = async (e) => { e.preventDefault(); await db.update('reimbursements', r.id, { status: 'rejected', review_note: e.target.elements.note.value.trim() }); close(); if (r.phone) setTimeout(async () => { if (await confirmDialog(t('Kabari {n} lewat WhatsApp?', { n: r.name }), { ok: 'WhatsApp' })) notify(db.byId('reimbursements', r.id)); }, 300); }; },
  });
}

function manualForm() {
  const b = db.book();
  const divs = b.settings?.divisions?.length ? b.settings.divisions : BENDAHARA.divisions;
  openSheet({
    title: t('Catat pengajuan reimburse'),
    body: `<form data-f><div class="cols-2"><label class="field"><span>${t('Nama pengaju')}</span><input class="input" name="name" required></label><label class="field"><span>${t('No. WhatsApp')}</span><input class="input" name="phone" inputmode="tel"></label></div>
      <div class="cols-2"><label class="field"><span>${t('Nominal')}</span><input class="input num" name="amount" inputmode="numeric" required></label><label class="field"><span>${t('Bidang')}</span><select class="input" name="div">${divs.map(d => `<option>${esc(d)}</option>`).join('')}</select></label></div>
      <label class="field"><span>${t('Keterangan')}</span><input class="input" name="note"></label>
      <label class="field"><span>${t('Foto nota (opsional)')}</span><input class="input" type="file" accept="image/*" name="photo"></label>
      <button class="btn primary block mt">${t('Simpan')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      E.amount.oninput = () => { E.amount.value = fmtIn(unfmt(E.amount.value)); };
      f.onsubmit = async (e) => {
        e.preventDefault();
        let photo = null;
        if (E.photo.files[0]) { const { compressImage } = await import('../util.js'); photo = (await compressImage(E.photo.files[0], 900, 0.7)).dataUrl; }
        await db.add('reimbursements', { date: new Date().toISOString(), name: E.name.value.trim(), phone: E.phone.value.trim(), amount: unfmt(E.amount.value), division: E.div.value, note: E.note.value.trim(), photo, status: 'pending' });
        toast(t('Tersimpan')); close();
      };
    },
  });
}
