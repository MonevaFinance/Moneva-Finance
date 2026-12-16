// UMKM: Kasbon pelanggan. Penjualan kasbon masuk ke dompet "Piutang Kasbon";
// pelunasan dicatat sebagai transfer dari dompet piutang ke kas/rekening.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty, kpi, avatarColor, initials } from '../ui.js';
import { esc, rp, rpShort, sum, fmtDate, ymd, addDays, toDate } from '../util.js';
import { creditLeft, creditPaid, creditDue, payCredit, receivableWallet, openWA } from '../biz.js';
import { openNota } from '../nota.js';

let tab = 'open';
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
const fmtIn = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
const DUE = { overdue: ['red', 'Lewat jatuh tempo'], soon: ['want', 'Segera jatuh tempo'], later: ['need', 'Belum jatuh tempo'], none: ['ai', 'Tanpa tanggal'] };

export function render() {
  const all = db.rows('credits').slice().sort((a, b) => String(a.due_date || '9').localeCompare(String(b.due_date || '9')));
  const open = all.filter(c => c.status !== 'paid'), paid = all.filter(c => c.status === 'paid').reverse();
  const totalLeft = sum(open, creditLeft);
  const overdue = open.filter(c => creditDue(c) === 'overdue');
  const soon = open.filter(c => creditDue(c) === 'soon');
  const list = tab === 'open' ? open : paid;
  return `<div class="page-h"><div><h1>${t('Kasbon Pelanggan')}</h1><div class="note">${t('Catat pelanggan yang bayar belakangan, pantau jatuh temponya, lalu ingatkan lewat WhatsApp.')}</div></div>
    <div class="r"><button class="btn primary" data-new>${icon('plus', 17)} ${t('Kasbon')}</button></div></div>
  <div class="grid g4">${kpi('people', t('Total piutang'), rpShort(totalLeft), t('{n} kasbon belum lunas', { n: open.length }))}
    ${kpi('bell', t('Lewat jatuh tempo'), rpShort(sum(overdue, creditLeft)), t('{n} pelanggan', { n: overdue.length }))}
    ${kpi('calendar', t('Jatuh tempo 3 hari'), rpShort(sum(soon, creditLeft)), t('{n} pelanggan', { n: soon.length }))}
    ${kpi('coins', t('Sudah dilunasi'), rpShort(sum(all, creditPaid)), t('total pembayaran kasbon'))}</div>
  <div class="tabs mt" role="tablist"><button class="${tab === 'open' ? 'on' : ''}" data-tab="open">${t('Belum lunas')} (${open.length})</button><button class="${tab === 'paid' ? 'on' : ''}" data-tab="paid">${t('Lunas')} (${paid.length})</button></div>
  <section class="card mt">${list.length ? `<div class="credit-list">${list.map(c => { const left = creditLeft(c), d = creditDue(c), [cls, lbl] = DUE[d];
    return `<div class="credit">
      <span class="av" style="background:${avatarColor(c.customer)}">${esc(initials(c.customer))}</span>
      <div class="mid"><b>${esc(c.customer)}</b><small>${fmtDate(c.date)}${c.note ? ' · ' + esc(c.note) : ''}</small>
        ${c.status !== 'paid' ? `<div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap"><span class="badge ${cls}">${t(lbl)}${c.due_date ? ' · ' + fmtDate(c.due_date) : ''}</span>${creditPaid(c) ? `<span class="badge ai">${t('dibayar {v}', { v: rp(creditPaid(c)) })}</span>` : ''}</div>` : `<div class="note">${t('Lunas')} · ${rp(c.amount)}</div>`}</div>
      <div class="end"><b class="num">${rp(c.status === 'paid' ? c.amount : left)}</b>${c.status !== 'paid' ? `<small class="note">${t('dari {v}', { v: rp(c.amount) })}</small>` : ''}
        <div class="row" style="gap:4px;margin-top:6px;justify-content:flex-end">
          ${c.status !== 'paid' ? `<button class="btn sm primary" data-pay="${c.id}">${t('Terima bayar')}</button><button class="btn sm" data-wa="${c.id}" title="WhatsApp">${icon('bell', 14)}</button>` : ''}
          <button class="btn sm" data-nota="${c.id}" title="${t('Nota')}">${icon('receipt', 14)}</button><button class="btn sm ghost" data-edit="${c.id}" aria-label="${t('Ubah')}">${icon('edit', 14)}</button></div></div></div>`; }).join('')}</div>`
    : empty('people', tab === 'open' ? t('Tidak ada kasbon terbuka') : t('Belum ada kasbon yang lunas'), t('Pilih "Kasbon (bayar nanti)" saat menyimpan penjualan di Kasir Cepat, atau tambahkan manual.'))}</section>`;
}

export function mount(el) {
  const rer = () => { el.innerHTML = render(); mount(el); };
  el.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { tab = x.dataset.tab; rer(); });
  el.querySelector('[data-new]').onclick = () => creditForm();
  el.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => creditForm(db.byId('credits', x.dataset.edit)));
  el.querySelectorAll('[data-pay]').forEach(x => x.onclick = () => payForm(db.byId('credits', x.dataset.pay)));
  el.querySelectorAll('[data-wa]').forEach(x => x.onclick = () => remind(db.byId('credits', x.dataset.wa)));
  el.querySelectorAll('[data-nota]').forEach(x => x.onclick = () => {
    const c = db.byId('credits', x.dataset.nota);
    const tx = db.byId('transactions', c.tx_id) || { id: c.id, date: c.date, amount: c.amount, customer: c.customer, method: 'Kasbon', note: c.note, items: [] };
    openNota({ ...tx, method: t('Kasbon') }, { credit: { ...c, paid: creditPaid(c) }, phone: c.phone });
  });
}

export function remind(c) {
  const b = db.book();
  const msg = t('Halo {n}, ini pengingat dari {s}: kasbon sebesar {v}{d} belum dilunasi. Terima kasih 🙏', { n: c.customer, s: b.name, v: rp(creditLeft(c)), d: c.due_date ? ' ' + t('(jatuh tempo {d})', { d: fmtDate(c.due_date) }) : '' });
  openWA(c.phone, msg);
}

function payForm(c) {
  const ws = db.cashWallets(), left = creditLeft(c);
  openSheet({
    title: t('Pembayaran kasbon {n}', { n: c.customer }),
    body: `<form data-f><div class="note">${t('Sisa kasbon')}: <b>${rp(left)}</b></div>
      <div class="cols-2 mt"><label class="field"><span>${t('Jumlah dibayar')}</span><input class="input num" name="amount" inputmode="numeric" value="${fmtIn(left)}" required></label>
      <label class="field"><span>${t('Masuk ke')}</span><select class="input" name="wallet">${ws.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></label></div>
      <label class="field"><span>${t('Tanggal')}</span><input class="input" type="date" name="date" value="${ymd(new Date())}"></label>
      <button class="btn primary block mt">${t('Simpan pembayaran')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'); f.elements.amount.oninput = (e) => { e.target.value = fmtIn(unfmt(e.target.value)); };
      f.onsubmit = async (e) => {
        e.preventDefault(); const amt = Math.min(left, unfmt(f.elements.amount.value)); if (!amt) return;
        await payCredit(c, amt, f.elements.wallet.value, new Date(f.elements.date.value + 'T' + new Date().toTimeString().slice(0, 5)));
        toast(creditLeft(c) <= 0 ? t('Kasbon {n} lunas 🎉', { n: c.customer }) : t('Pembayaran {v} dicatat', { v: rp(amt) })); close();
      };
    },
  });
}

function creditForm(c) {
  const isNew = !c;
  c = c || { customer: '', phone: '', amount: 0, due_date: ymd(addDays(new Date(), 7)), note: '' };
  openSheet({
    title: isNew ? t('Kasbon baru') : t('Ubah kasbon'),
    body: `<form data-f><div class="cols-2"><label class="field"><span>${t('Pelanggan')}</span><input class="input" name="customer" required value="${esc(c.customer)}"></label>
      <label class="field"><span>${t('No. WhatsApp')}</span><input class="input" name="phone" inputmode="tel" value="${esc(c.phone || '')}" placeholder="08…"></label></div>
      <div class="cols-2"><label class="field"><span>${t('Nominal')}</span><input class="input num" name="amount" inputmode="numeric" value="${fmtIn(c.amount)}" ${isNew ? 'required' : 'disabled'}></label>
      <label class="field"><span>${t('Jatuh tempo')}</span><input class="input" type="date" name="due" value="${esc(c.due_date || '')}"></label></div>
      <label class="field"><span>${t('Keterangan')}</span><input class="input" name="note" value="${esc(c.note || '')}" placeholder="${t('mis. 2 karung beras')}"></label>
      ${isNew ? `<p class="note">${t('Kasbon baru dicatat sebagai penjualan yang belum dibayar.')}</p>` : ''}
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      E.amount.oninput = () => { E.amount.value = fmtIn(unfmt(E.amount.value)); };
      f.onsubmit = async (e) => {
        e.preventDefault();
        if (isNew) {
          const w = await receivableWallet(); const amount = unfmt(E.amount.value); if (!amount) return;
          const tx = await db.add('transactions', { type: 'income', amount, category: 'Penjualan', wallet_id: w.id, method: 'Kasbon', customer: E.customer.value.trim(), date: new Date().toISOString(), source: 'manual', note: E.note.value.trim() || t('Kasbon') });
          await db.add('credits', { date: tx.date, customer: E.customer.value.trim(), phone: E.phone.value.trim(), amount, due_date: E.due.value || null, note: E.note.value.trim(), tx_id: tx.id, status: 'open' });
        } else await db.update('credits', c.id, { customer: E.customer.value.trim(), phone: E.phone.value.trim(), due_date: E.due.value || null, note: E.note.value.trim() });
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!(await confirmDialog(t('Hapus kasbon ini beserta penjualan & pembayarannya?'), { ok: t('Hapus'), danger: true }))) return;
        for (const x of db.rows('transactions').filter(x => x.link === 'credit:' + c.id || x.id === c.tx_id)) await db.remove('transactions', x.id);
        await db.remove('credits', c.id); close();
      });
    },
  });
}

// pengingat untuk lonceng notifikasi & dashboard
export const creditAlerts = () => db.rows('credits').filter(c => c.status !== 'paid' && ['overdue', 'soon'].includes(creditDue(c)));
export const fmtDue = (c) => (c.due_date ? toDate(c.due_date) : null);
