// Multi-dompet (sumber dana) & pos alokasi (amplop) yang bisa dibuat sendiri.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty, card } from '../ui.js';
import { esc, rp, rpShort, pct, sum, ym, mLong } from '../util.js';
import { walletBalance, pocketSpent, txs } from '../analytics.js';
import { chart } from '../charts.js';
import { openTxForm } from './input.js';
import { PALETTE } from '../personas.js';

const KINDS = { cash: ['Tunai', 'wallet'], bank: ['Rekening Bank', 'store'], ewallet: ['E-Wallet', 'device'], emergency: ['Dana Darurat', 'lock'], other: ['Lainnya', 'pocket'] };
const unfmt = (s) => Number(String(s).replace(/[^\d-]/g, '')) || 0;

export function render() {
  const b = db.book();
  const ws = db.rows('wallets').filter(w => !w.archived);
  const total = sum(ws, w => walletBalance(w));
  const month = ym(new Date());
  const pockets = db.rows('pockets').filter(p => !p.archived);
  const alloc = sum(pockets, p => p.budget), used = sum(pockets, p => pocketSpent(p.id, month));
  return `<div class="page-h"><h1>${b.mode === 'personal' ? t('Dompet & Pos') : t('Kas & Rekening')}</h1>
    <div class="r"><button class="btn" data-transfer>${icon('swap', 17)} ${t('Transfer')}</button><button class="btn primary" data-addw>${icon('plus', 17)} ${t('Dompet')}</button></div></div>
  <div class="grid g-wide">
    <section class="card"><div class="row" style="align-items:flex-end"><div class="grow"><div class="caps">${t('Total saldo')}</div><div class="display num" style="font-size:40px;line-height:1.1">${rp(total)}</div></div></div>
      <div class="wallets mt">${ws.map(w => `<div class="wcard" data-w="${w.id}" style="background:linear-gradient(140deg, ${w.color || 'var(--c1)'}, color-mix(in srgb, ${w.color || 'var(--c1)'} 65%, #000))">
        <span class="k">${icon(KINDS[w.kind]?.[1] || 'wallet', 13)} ${t(KINDS[w.kind]?.[0] || 'Lainnya')}</span><span class="n">${esc(w.name)}</span><span class="b num">${rp(walletBalance(w))}</span></div>`).join('')}</div></section>
    ${card(t('Komposisi Saldo'), t('Sebaran uangmu di tiap sumber dana'), chart('donut', { items: ws.map(w => ({ label: w.name, value: Math.max(0, walletBalance(w)), color: w.color || 'var(--c1)' })), center: { value: rpShort(total), label: t('total') }, height: 230 }))}
  </div>
  ${b.mode === 'personal' ? `<div class="section-t"><h2>${t('Pos Alokasi')} · ${mLong(new Date().getMonth())}</h2><div class="r"><button class="btn sm primary" data-addp>${icon('plus', 15)} ${t('Pos baru')}</button></div></div>
  <div class="card"><p class="note" style="margin-top:0">${t('Bagi uangmu ke pos-pos seperti uang jajan, tabungan, atau beli buku. Pilih pos saat mencatat pengeluaran agar sisa alokasinya terpantau.')}</p>
    <div class="row mb" style="gap:18px;flex-wrap:wrap"><span class="note">${t('Dialokasikan')} <b class="num">${rp(alloc)}</b></span><span class="note">${t('Terpakai')} <b class="num">${rp(used)}</b> (${pct(used / (alloc || 1))})</span><span class="note">${t('Sisa')} <b class="num">${rp(alloc - used)}</b></span></div>
    ${pockets.length ? pockets.map(p => { const s = pocketSpent(p.id, month), r = s / (p.budget || 1); return `<div class="pocket click" data-p="${p.id}" style="cursor:pointer"><div class="row"><span class="av" style="width:12px;height:12px;border-radius:4px;background:${p.color || 'var(--c1)'}"></span><b class="grow">${esc(p.name)}</b><span class="num"><b>${rp(s)}</b> <span class="muted">/ ${rp(p.budget)}</span></span></div>
      <div class="progress ${r > 1 ? 'over' : ''}"><i style="width:${Math.min(100, r * 100)}%;background:${r > 1 ? '' : p.color || 'var(--c1)'}"></i></div>
      <div class="note">${r > 1 ? t('Terlampaui {v}', { v: rp(s - p.budget) }) : t('Sisa {v}', { v: rp(p.budget - s) })}</div></div>`; }).join('') : empty('pocket', t('Belum ada pos'), t('Contoh: Uang Jajan Rp600.000, Beli Buku Rp200.000.'))}
  </div>` : ''}`;
}

export function mount(el) {
  el.querySelector('[data-addw]').onclick = () => walletForm();
  el.querySelectorAll('[data-w]').forEach(x => x.onclick = () => walletForm(db.byId('wallets', x.dataset.w)));
  el.querySelector('[data-transfer]').onclick = () => openTxForm({ type: 'transfer', wallet_id: db.rows('wallets')[0]?.id, to_wallet_id: db.rows('wallets')[1]?.id });
  el.querySelector('[data-addp]')?.addEventListener('click', () => pocketForm());
  el.querySelectorAll('[data-p]').forEach(x => x.onclick = () => pocketForm(db.byId('pockets', x.dataset.p)));
}

function colorPicker(sel) {
  return `<div class="chips">${PALETTE.map(c => `<label style="cursor:pointer"><input type="radio" name="color" value="${c}" ${c === sel ? 'checked' : ''} hidden><span style="display:block;width:30px;height:30px;border-radius:10px;background:${c};outline:${c === sel ? '3px solid var(--text)' : 'none'};outline-offset:2px" data-sw></span></label>`).join('')}</div>`;
}
function bindColor(el) {
  el.querySelectorAll('input[name=color]').forEach(r => r.onchange = () => el.querySelectorAll('[data-sw]').forEach(s => { s.style.outline = s.previousElementSibling.checked ? '3px solid var(--text)' : 'none'; }));
}

function walletForm(w) {
  const isNew = !w;
  w = w || { name: '', kind: 'cash', opening: 0, color: PALETTE[db.rows('wallets').length % PALETTE.length] };
  openSheet({
    title: isNew ? t('Dompet baru') : t('Ubah dompet'),
    body: `<form data-f>
      <label class="field"><span>${t('Nama')}</span><input class="input" name="name" required value="${esc(w.name)}" placeholder="${t('mis. BCA, GoPay, Celengan')}" autofocus></label>
      <label class="field"><span>${t('Jenis')}</span><select class="input" name="kind">${Object.entries(KINDS).map(([k, [l]]) => `<option value="${k}" ${k === w.kind ? 'selected' : ''}>${t(l)}</option>`).join('')}</select></label>
      <label class="field"><span>${t('Saldo awal')}</span><input class="input num" name="opening" inputmode="numeric" value="${(w.opening || 0).toLocaleString('id-ID')}"><small>${isNew ? t('Saldo saat ini sebelum mulai mencatat di Moneva.') : t('Saldo sekarang: {v}', { v: rp(walletBalance(w)) })}</small></label>
      <div class="field"><span>${t('Warna')}</span>${colorPicker(w.color)}</div>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)} ${t('Arsipkan')}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      bindColor(el);
      el.querySelector('[data-f]').onsubmit = async (e) => {
        e.preventDefault(); const E = e.target.elements;
        const row = { name: E.name.value.trim(), kind: E.kind.value, opening: unfmt(E.opening.value), color: E.color.value || w.color, archived: false };
        try { if (isNew) await db.add('wallets', row); else await db.update('wallets', w.id, row); toast(t('Tersimpan')); close(); } catch (err) { toast(err.message, 'err'); }
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => {
        const used = txs().some(x => x.wallet_id === w.id || x.to_wallet_id === w.id);
        if (await confirmDialog(used ? t('Dompet ini dipakai di transaksi. Arsipkan agar riwayat tetap utuh?') : t('Hapus dompet ini?'), { ok: used ? t('Arsipkan') : t('Hapus'), danger: true })) {
          if (used) await db.update('wallets', w.id, { archived: true }); else await db.remove('wallets', w.id);
          close();
        }
      });
    },
  });
}

function pocketForm(p) {
  const isNew = !p;
  p = p || { name: '', budget: 0, color: PALETTE[db.rows('pockets').length % PALETTE.length] };
  openSheet({
    title: isNew ? t('Pos alokasi baru') : t('Ubah pos'),
    body: `<form data-f>
      <label class="field"><span>${t('Nama pos')}</span><input class="input" name="name" required value="${esc(p.name)}" placeholder="${t('mis. Uang Jajan, Beli Buku, Kado Ibu')}" autofocus></label>
      <label class="field"><span>${t('Alokasi per bulan')}</span><input class="input num" name="budget" inputmode="numeric" value="${(p.budget || 0).toLocaleString('id-ID')}"></label>
      <div class="field"><span>${t('Warna')}</span>${colorPicker(p.color)}</div>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      bindColor(el);
      el.querySelector('[data-f]').onsubmit = async (e) => {
        e.preventDefault(); const E = e.target.elements;
        const row = { name: E.name.value.trim(), budget: unfmt(E.budget.value), color: E.color.value || p.color, icon: 'pocket', archived: false };
        if (isNew) await db.add('pockets', row); else await db.update('pockets', p.id, row);
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(t('Hapus pos ini? Transaksi lama tetap ada.'), { ok: t('Hapus'), danger: true })) { await db.update('pockets', p.id, { archived: true }); close(); } });
    },
  });
}
