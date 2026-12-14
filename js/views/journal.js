// Jurnal keuangan & emosi + daftar keinginan dengan jeda pikir (cooling-off).
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty, card } from '../ui.js';
import { esc, rp, fmtDate, toDate, addDays, daysBetween, sum } from '../util.js';
import { impulseWarnings, journalFlags, dismissWarning, txs } from '../analytics.js';
import { ai, aiAvailable } from '../ai.js';
import { openTxForm } from './input.js';

const MOODS = [[1, '😣', 'Berat'], [2, '😟', 'Cemas'], [3, '😐', 'Biasa'], [4, '🙂', 'Baik'], [5, '😄', 'Lega']];
let draft = { mood: 3, content: '' };

export function render() {
  const warns = impulseWarnings();
  const entries = db.rows('journals').sort((a, c) => toDate(c.date) - toDate(a.date));
  const wishes = db.rows('wishes').sort((a, c) => (a.status === 'waiting' ? -1 : 1) - (c.status === 'waiting' ? -1 : 1) || toDate(a.wait_until) - toDate(c.wait_until));
  const held = sum(wishes.filter(w => w.status === 'skipped'), w => w.price);
  return `<div class="page-h"><h1>${t('Jurnal Mindful')}</h1></div>
  ${warns.map(w => `<div class="alert">${icon('alert', 20)}<div><b>${esc(w.title)}</b><p>${esc(w.text)}</p></div><button class="x" data-dismiss="${esc(w.id)}">${icon('close', 16)}</button></div>`).join('')}
  <div class="grid g-wide">
    <div class="stack">
      <section class="card"><div class="card-h"><div><div class="t">${t('Apa yang kamu rasakan hari ini?')}</div><div class="s">${t('Tulis bebas: beban pikiran, keinginan, atau masalah keuangan. Menuliskannya membantu kita sadar sebelum belanja.')}</div></div></div>
        <div class="moods mb">${MOODS.map(([v, e, l]) => `<button type="button" class="${draft.mood === v ? 'on' : ''}" data-mood="${v}"><span>${e}</span>${t(l)}</button>`).join('')}</div>
        <textarea class="input" data-content rows="5" placeholder="${t('mis. Hari ini capek dan lihat teman-teman pamer barang baru, jadi pengen checkout…')}">${esc(draft.content)}</textarea>
        <div class="row mt"><span class="note grow">${t('Privat: hanya kamu yang bisa membaca jurnal ini.')}</span><button class="btn primary" data-save>${icon('check', 17)} ${t('Simpan jurnal')}</button></div></section>
      <section class="card"><div class="card-h"><div><div class="t">${t('Catatan sebelumnya')}</div></div></div>
        ${entries.length ? entries.slice(0, 30).map(j => { const f = journalFlags(j.content); const m = MOODS.find(x => x[0] === j.mood) || MOODS[2]; return `<div class="entry"><div class="h"><span style="font-size:22px">${m[1]}</span><b>${fmtDate(j.date, true)}</b>
          ${f.stress.length ? `<span class="badge want">${t('stres')}</span>` : ''}${f.fomo.length ? `<span class="badge red">FOMO</span>` : ''}
          <span style="margin-left:auto" class="row"><button class="btn sm ghost" data-reflect="${j.id}" title="${t('Refleksi AI')}">${icon('spark', 15)}</button><button class="btn sm ghost" data-delj="${j.id}" aria-label="${t('Hapus')}">${icon('trash', 15)}</button></span></div>
          <p>${esc(j.content)}</p>${j.ai_reflection ? `<div class="reflect">${esc(j.ai_reflection)}</div>` : ''}</div>`; }).join('') : empty('journal', t('Belum ada jurnal'), t('Mulai dengan satu kalimat tentang perasaanmu hari ini.'))}
      </section>
    </div>
    <div class="stack">
      ${card(t('Daftar Keinginan'), t('Beri jeda pikir sebelum membeli · {v} berhasil ditahan', { v: rp(held) }), `
        <form class="stack" data-wish style="gap:8px"><div class="cols-2"><input class="input" name="name" placeholder="${t('Barang yang diinginkan')}" required><input class="input num" name="price" inputmode="numeric" placeholder="Rp"></div>
          <input class="input" name="reason" placeholder="${t('Kenapa ingin? (jujur ya)')}">
          <div class="row"><select class="input" name="wait" style="width:auto">${[1, 3, 7, 14, 30].map(d => `<option value="${d}" ${d === 7 ? 'selected' : ''}>${t('Tunggu {n} hari', { n: d })}</option>`).join('')}</select><button class="btn primary grow">${icon('plus', 16)} ${t('Tambah')}</button></div></form>
        <div class="mt">${wishes.length ? wishes.map(w => { const left = daysBetween(new Date(), w.wait_until); return `<div class="wish"><div class="grow" style="min-width:0"><b>${esc(w.name)}</b> <span class="num muted">${rp(w.price)}</span>
          <div class="note">${w.status === 'waiting' ? (left > 0 ? t('Jeda pikir {n} hari lagi', { n: left }) : t('Jeda selesai. Masih ingin?')) : w.status === 'bought' ? t('Sudah dibeli') : w.status === 'goal' ? t('Dijadikan target') : t('Berhasil ditahan')}${w.reason ? ' · ' + esc(w.reason) : ''}</div></div>
          ${w.status === 'waiting' ? `<div class="row" style="gap:4px"><button class="btn sm" data-wbuy="${w.id}" ${left > 0 ? 'title="' + t('Masih dalam jeda pikir') + '"' : ''}>${t('Beli')}</button><button class="btn sm" data-wgoal="${w.id}">${t('Target')}</button><button class="btn sm" data-wskip="${w.id}">${t('Tahan')}</button></div>` : `<button class="btn sm ghost" data-wdel="${w.id}">${icon('trash', 14)}</button>`}</div>`; }).join('') : `<p class="muted">${t('Belum ada keinginan tercatat.')}</p>`}</div>`)}
      ${card(t('Tips mindful'), '', `<ul style="margin:0;padding-left:18px;color:var(--text-2);display:grid;gap:6px">
        <li>${t('Aturan 24 jam: tunda pembelian keinginan minimal sehari.')}</li>
        <li>${t('Hindari belanja online setelah pukul 22.00 saat lelah.')}</li>
        <li>${t('Saat stres, coba jalan kaki, ngobrol dengan teman, atau menulis di sini dulu.')}</li>
        <li>${t('Bisukan akun yang memicu FOMO, matikan notifikasi promo marketplace.')}</li></ul>`)}
    </div>
  </div>`;
}

export function mount(el) {
  const rer = async () => { el.innerHTML = render(); mount(el); };
  el.querySelectorAll('[data-dismiss]').forEach(x => x.onclick = () => { dismissWarning(x.dataset.dismiss); x.closest('.alert').remove(); });
  el.querySelectorAll('[data-mood]').forEach(x => x.onclick = () => { draft.content = el.querySelector('[data-content]').value; draft.mood = Number(x.dataset.mood); rer(); });
  el.querySelector('[data-content]').oninput = (e) => { draft.content = e.target.value; };
  el.querySelector('[data-save]').onclick = async () => {
    const content = el.querySelector('[data-content]').value.trim();
    if (!content) { toast(t('Tulis sesuatu dulu ya'), 'err'); return; }
    const f = journalFlags(content);
    const row = await db.add('journals', { date: new Date().toISOString(), mood: draft.mood, content, tags: [...f.stress, ...f.fomo], ai_reflection: '' });
    draft = { mood: 3, content: '' };
    toast(t('Jurnal tersimpan'));
    if ((f.stress.length || f.fomo.length || row.mood <= 2)) {
      setTimeout(() => openSheet({ title: t('Pelan-pelan dulu ya'), body: `<div class="alert info">${icon('heart', 20)}<div><p>${t('Sepertinya hari ini terasa berat. Saat emosi naik, kita lebih mudah belanja impulsif. Mau tunda belanja keinginan sampai besok?')}</p></div></div>
        <div class="row"><button class="btn grow" data-ok>${t('Oke, aku tunda')}</button>${aiAvailable() ? `<button class="btn primary grow" data-r>${icon('spark', 16)} ${t('Minta refleksi AI')}</button>` : ''}</div>`,
        onMount: (s, close) => { s.querySelector('[data-ok]').onclick = close; s.querySelector('[data-r]')?.addEventListener('click', () => { close(); reflect(row.id); }); } }), 300);
    }
  };
  el.querySelectorAll('[data-reflect]').forEach(x => x.onclick = () => reflect(x.dataset.reflect));
  el.querySelectorAll('[data-delj]').forEach(x => x.onclick = async () => { if (await confirmDialog(t('Hapus jurnal ini?'), { ok: t('Hapus'), danger: true })) db.remove('journals', x.dataset.delj); });
  el.querySelector('[data-wish]').onsubmit = async (e) => {
    e.preventDefault(); const E = e.target.elements;
    await db.add('wishes', { name: E.name.value.trim(), price: Number(E.price.value.replace(/\D/g, '')) || 0, reason: E.reason.value.trim(), wait_until: addDays(new Date(), Number(E.wait.value)).toISOString(), status: 'waiting' });
    toast(t('Ditambahkan. Kita lihat lagi nanti ya.'));
  };
  el.querySelectorAll('[data-wskip]').forEach(x => x.onclick = async () => { await db.update('wishes', x.dataset.wskip, { status: 'skipped' }); toast(t('Hebat! Uangmu tetap aman.')); });
  el.querySelectorAll('[data-wdel]').forEach(x => x.onclick = () => db.remove('wishes', x.dataset.wdel));
  el.querySelectorAll('[data-wgoal]').forEach(x => x.onclick = async () => {
    const w = db.byId('wishes', x.dataset.wgoal);
    await db.add('goals', { name: w.name, target: w.price, deadline: null, icon: 'target', color: '#BA603E', remind: 'weekly', remind_day: 5, done: false });
    await db.update('wishes', w.id, { status: 'goal' }); toast(t('Dijadikan target tabungan')); location.hash = '#/goals';
  });
  el.querySelectorAll('[data-wbuy]').forEach(x => x.onclick = async () => {
    const w = db.byId('wishes', x.dataset.wbuy);
    if (daysBetween(new Date(), w.wait_until) > 0 && !(await confirmDialog(t('Jeda pikir belum selesai ({n} hari lagi). Yakin beli sekarang?', { n: daysBetween(new Date(), w.wait_until) }), { ok: t('Tetap beli') }))) return;
    openTxForm({ type: 'expense', amount: w.price, note: w.name, kind: 'want', category: 'Belanja Online' }, { onSaved: () => db.update('wishes', w.id, { status: 'bought' }) });
  });
}

async function reflect(id) {
  const j = db.byId('journals', id); if (!j) return;
  if (!aiAvailable()) { toast(t('AI belum aktif. Masuk akun cloud atau isi API key Gemini di Pengaturan.'), 'err'); return; }
  toast(t('Meminta refleksi…'));
  try {
    const week = txs().filter(x => x.type === 'expense' && toDate(x.date) > addDays(j.date, -7) && toDate(x.date) <= addDays(j.date, 2));
    const r = await ai('reflect', { mood: j.mood, content: j.content, context: { total_7d: sum(week, x => x.amount), wants_7d: sum(week.filter(x => x.kind === 'want'), x => x.amount), late_night: week.filter(x => { const h = toDate(x.date).getHours(); return h >= 22 || h < 4; }).length } });
    await db.update('journals', id, { ai_reflection: r.text });
  } catch (e) { toast(e.message, 'err'); }
}
