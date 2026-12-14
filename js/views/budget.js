// Bendahara: Rencana Anggaran Biaya (RAB) per akun + realisasi.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty } from '../ui.js';
import { esc, rp, pct, sum } from '../util.js';
import { txs } from '../analytics.js';
import { BENDAHARA } from '../personas.js';

const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;

export function render() {
  const b = db.book(), s = b.settings || {};
  const budgets = db.rows('budgets');
  const exp = txs().filter(x => x.type === 'expense');
  const inc = sum(txs().filter(x => x.type === 'income'), x => x.amount);
  const B = sum(budgets, x => x.amount), R = sum(budgets, bg => sum(exp.filter(x => x.category === bg.category), x => x.amount));
  return `<div class="page-h"><h1>${t('Anggaran (RAB)')}</h1><div class="r"><button class="btn" data-org>${icon('settings', 16)} ${t('Data organisasi')}</button><button class="btn primary" data-new>${icon('plus', 17)} ${t('Pos anggaran')}</button></div></div>
  <div class="grid g3">
    <div class="card"><div class="caps">${t('Total RAB')}</div><div class="display num" style="font-size:30px">${rp(B)}</div><div class="note">${t('{n} pos anggaran', { n: budgets.length })}</div></div>
    <div class="card"><div class="caps">${t('Realisasi')}</div><div class="display num" style="font-size:30px">${rp(R)}</div><div class="progress mt"><i style="width:${Math.min(100, (R / (B || 1)) * 100)}%"></i></div><div class="note">${pct(R / (B || 1))} ${t('terpakai')}</div></div>
    <div class="card"><div class="caps">${t('Dana masuk vs RAB')}</div><div class="display num" style="font-size:30px">${pct(inc / (B || 1))}</div><div class="note">${inc >= B ? t('Dana sudah mencukupi anggaran') : t('Kurang {v} dari anggaran', { v: rp(B - inc) })}</div></div>
  </div>
  <div class="card mt">${budgets.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Akun')}</th><th class="n">${t('Anggaran')}</th><th class="n">${t('Realisasi')}</th><th class="n">${t('Sisa')}</th><th style="min-width:140px">${t('Progres')}</th><th></th></tr></thead><tbody>
    ${budgets.map(bg => { const r = sum(exp.filter(x => x.category === bg.category), x => x.amount), p = r / (bg.amount || 1); return `<tr><td><b>${esc(bg.category)}</b></td><td class="n">${rp(bg.amount)}</td><td class="n">${rp(r)}</td><td class="n ${bg.amount - r < 0 ? 'neg' : ''}">${rp(bg.amount - r)}</td><td><div class="progress ${p > 1 ? 'over' : ''}"><i style="width:${Math.min(100, p * 100)}%"></i></div></td><td><button class="btn sm ghost" data-edit="${bg.id}">${icon('edit', 14)}</button></td></tr>`; }).join('')}
  </tbody><tfoot><tr><td>${t('Total')}</td><td class="n">${rp(B)}</td><td class="n">${rp(R)}</td><td class="n">${rp(B - R)}</td><td>${pct(R / (B || 1))}</td><td></td></tr></tfoot></table></div>`
    : empty('scale', t('RAB belum disusun'), t('Tambahkan pos anggaran sesuai proposal kegiatan.'), `<button class="btn primary" data-new>${t('Tambah pos anggaran')}</button>`)}</div>
  <div class="card mt"><div class="caps">${t('Identitas untuk LPJ')}</div><p style="margin:6px 0 0">${esc(s.org_name || '—')} · ${esc(s.event || '—')}<br><span class="note">${t('Ketua')}: ${esc(s.ketua || '—')} · ${t('Sekretaris')}: ${esc(s.sekretaris || '—')} · ${t('Bendahara')}: ${esc(s.bendahara || '—')} · ${esc(s.period || '')}</span></p></div>`;
}

export function mount(el) {
  el.querySelectorAll('[data-new]').forEach(x => x.onclick = () => form());
  el.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => form(db.byId('budgets', x.dataset.edit)));
  el.querySelector('[data-org]').onclick = orgForm;
}

function form(bg) {
  const isNew = !bg; bg = bg || { category: '', amount: 0, period: 'event' };
  const used = new Set(db.rows('budgets').map(x => x.category));
  openSheet({
    title: isNew ? t('Pos anggaran baru') : t('Ubah pos anggaran'),
    body: `<form data-f><label class="field"><span>${t('Akun / pos')}</span><input class="input" name="category" list="bcats" required value="${esc(bg.category)}" autofocus>
      <datalist id="bcats">${BENDAHARA.expense.filter(c => !used.has(c) || c === bg.category).map(c => `<option value="${esc(c)}">`).join('')}</datalist><small>${t('Gunakan nama yang sama dengan kategori pengeluaran agar realisasi terhitung otomatis.')}</small></label>
      <label class="field"><span>${t('Jumlah anggaran')}</span><input class="input num" name="amount" inputmode="numeric" required value="${bg.amount ? bg.amount.toLocaleString('id-ID') : ''}"></label>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      const a = el.querySelector('[name=amount]'); a.oninput = () => { a.value = unfmt(a.value) ? unfmt(a.value).toLocaleString('id-ID') : ''; };
      el.querySelector('[data-f]').onsubmit = async (e) => {
        e.preventDefault(); const row = { category: e.target.elements.category.value.trim(), amount: unfmt(a.value), period: 'event' };
        if (isNew) await db.add('budgets', row); else await db.update('budgets', bg.id, row);
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(t('Hapus pos anggaran ini?'), { ok: t('Hapus'), danger: true })) { await db.remove('budgets', bg.id); close(); } });
    },
  });
}

export function orgForm() {
  const b = db.book(), s = b.settings || {};
  const f = [['org_name', t('Nama organisasi / UKM')], ['event', t('Nama kegiatan / kepanitiaan')], ['period', t('Periode / tanggal kegiatan')], ['place', t('Tempat (untuk tanda tangan)')], ['ketua', t('Ketua')], ['sekretaris', t('Sekretaris')], ['bendahara', t('Bendahara')]];
  openSheet({
    title: t('Data organisasi'),
    body: `<form data-f>${f.map(([k, l]) => `<label class="field"><span>${l}</span><input class="input" name="${k}" value="${esc(s[k] || '')}"></label>`).join('')}<button class="btn primary block">${t('Simpan')}</button></form>`,
    onMount: (el, close) => el.querySelector('[data-f]').onsubmit = async (e) => {
      e.preventDefault(); const n = { ...s }; for (const [k] of f) n[k] = e.target.elements[k].value.trim();
      await db.updateBook(b.id, { settings: n }); toast(t('Tersimpan')); close();
    },
  });
}
