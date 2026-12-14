// Target tabungan berbasis tujuan, dengan progres visual, level, streak, dan pengingat.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon, art } from '../icons.js';
import { openSheet, toast, confirmDialog, empty, card, confetti } from '../ui.js';
import { chart, ring } from '../charts.js';
import { esc, rp, rpShort, pct, sum, fmtDate, toDate, daysBetween, mName, ymd } from '../util.js';
import { goalSaved, goalDeposits, goalStreak, goalLevel } from '../analytics.js';
import { PALETTE } from '../personas.js';

const ICONS = ['piggy', 'target', 'heart', 'gift', 'box', 'plant'];
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;

export function render() {
  const goals = db.rows('goals');
  const total = sum(goals, goalSaved), target = sum(goals, g => g.target);
  const lv = goalLevel(total);
  // tabungan kumulatif 12 bulan terakhir
  const now = new Date(), labels = [], vals = [];
  const deps = goals.flatMap(goalDeposits);
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59);
    labels.push(mName(d.getMonth()));
    vals.push(sum(deps.filter(x => toDate(x.date) <= d), x => (x.type === 'income' ? -x.amount : x.amount)));
  }
  return `<div class="page-h"><h1>${t('Target Tabungan')}</h1><div class="r"><button class="btn primary" data-new>${icon('plus', 17)} ${t('Target baru')}</button></div></div>
  <div class="grid g-wide-r">
    <section class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${art('piggy', 84)}
      <div class="grow"><span class="level">★ ${t('Level {n} · {s}', { n: lv.level, s: t(lv.name) })}</span>
        <div class="display num" style="font-size:36px;margin-top:6px">${rp(total)}</div>
        <div class="note">${t('terkumpul dari total target {v}', { v: rp(target) })}</div>
        ${lv.next ? `<div class="progress mt"><i style="width:${Math.min(100, lv.progress * 100)}%;background:var(--gold)"></i></div><div class="note">${t('{v} lagi menuju level berikutnya', { v: rp(lv.next - total) })}</div>` : ''}</div></section>
    ${card(t('Perjalanan Menabung'), t('Total tabungan di akhir tiap bulan'), chart('line', { labels, series: [{ name: t('Tabungan'), values: vals, color: 'var(--c2)' }], height: 200 }))}
  </div>
  <div class="goals mt">${goals.length ? goals.map(goalCard).join('') : `<div class="card" style="grid-column:1/-1">${empty('target', t('Belum ada target'), t('Mulai dari dana darurat 3× pengeluaran bulanan, lalu barang impian.'), `<button class="btn primary" data-new>${t('Buat target pertama')}</button>`)}</div>`}</div>`;
}

function goalCard(g) {
  const s = goalSaved(g), p = s / (g.target || 1);
  const left = g.deadline ? daysBetween(new Date(), g.deadline) : null;
  const perMonth = left > 0 ? (g.target - s) / Math.max(1, left / 30) : 0;
  const streak = goalStreak(g);
  const stars = [0.25, 0.5, 0.75, 1].map(m => `<i class="${p >= m ? 'on' : ''}" title="${pct(m)}">${p >= m ? '★' : ''}</i>`).join('');
  return `<section class="card goal">
    <div class="top">${ring(p, { size: 72, stroke: 8, color: g.color || 'var(--c1)' })}<div class="grow" style="min-width:0"><b style="font-size:16px">${esc(g.name)}</b>
      <div class="note num">${rp(s)} / ${rp(g.target)}</div>
      <div class="note">${g.deadline ? (left >= 0 ? t('{n} hari lagi · {d}', { n: left, d: fmtDate(g.deadline) }) : t('Lewat tenggat {d}', { d: fmtDate(g.deadline) })) : t('Tanpa tenggat')}</div></div>
      <button class="btn sm ghost" data-edit="${g.id}" aria-label="${t('Ubah')}">${icon('edit', 15)}</button></div>
    <div class="row"><div class="stars">${stars}</div><span class="note" style="margin-left:auto">${streak ? `🔥 ${t('{n} minggu beruntun', { n: streak })}` : t('Mulai streak minggu ini')}</span></div>
    ${p >= 1 ? `<div class="alert ok" style="margin:0">${icon('check', 18)}<div><b>${t('Target tercapai!')}</b><p>${t('Selamat, kamu konsisten.')}</p></div></div>`
      : perMonth > 0 ? `<div class="note">${t('Sisihkan sekitar {v}/bulan agar tepat waktu.', { v: rpShort(perMonth) })}</div>` : ''}
    <div class="row"><button class="btn sm grow primary" data-dep="${g.id}">${icon('plus', 15)} ${t('Setor')}</button><button class="btn sm" data-wd="${g.id}">${t('Tarik')}</button></div>
  </section>`;
}

export function mount(el) {
  el.querySelectorAll('[data-new]').forEach(x => x.onclick = () => goalForm());
  el.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => goalForm(db.byId('goals', x.dataset.edit)));
  el.querySelectorAll('[data-dep]').forEach(x => x.onclick = () => move(db.byId('goals', x.dataset.dep), 'in'));
  el.querySelectorAll('[data-wd]').forEach(x => x.onclick = () => move(db.byId('goals', x.dataset.wd), 'out'));
}

function move(g, dir) {
  const ws = db.rows('wallets').filter(w => !w.archived);
  const before = goalSaved(g) / (g.target || 1);
  openSheet({
    title: dir === 'in' ? t('Setor ke {g}', { g: g.name }) : t('Tarik dari {g}', { g: g.name }),
    body: `<form data-f><label class="field"><span>${t('Nominal')}</span><input class="input big num" name="amount" inputmode="numeric" required autofocus></label>
      <div class="chips mb">${[50000, 100000, 250000, 500000, 1000000].map(v => `<button type="button" class="chip soft" data-v="${v}">${rpShort(v)}</button>`).join('')}</div>
      <label class="field"><span>${dir === 'in' ? t('Diambil dari') : t('Masuk ke')}</span><select class="input" name="wallet">${ws.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></label>
      <button class="btn primary block">${icon('check', 17)} ${dir === 'in' ? t('Setor') : t('Tarik')}</button></form>`,
    onMount: (el, close) => {
      const a = el.querySelector('[name=amount]');
      a.oninput = () => { a.value = unfmt(a.value) ? unfmt(a.value).toLocaleString('id-ID') : ''; };
      el.querySelectorAll('[data-v]').forEach(x => x.onclick = () => { a.value = Number(x.dataset.v).toLocaleString('id-ID'); });
      el.querySelector('[data-f]').onsubmit = async (e) => {
        e.preventDefault(); const v = unfmt(a.value); if (!v) return;
        await db.add('transactions', { type: dir === 'in' ? 'expense' : 'income', amount: v, wallet_id: e.target.elements.wallet.value, goal_id: g.id, category: 'Tabungan & Target', kind: 'saving', date: new Date().toISOString(), note: (dir === 'in' ? t('Setor') : t('Tarik')) + ' · ' + g.name, source: 'manual' });
        close();
        const after = goalSaved(g) / (g.target || 1);
        const crossed = [0.25, 0.5, 0.75, 1].find(m => before < m && after >= m);
        if (crossed) { confetti(); toast(crossed === 1 ? t('🎉 Target {g} tercapai!', { g: g.name }) : t('⭐ {p} menuju {g}!', { p: pct(crossed), g: g.name })); if (crossed === 1) db.update('goals', g.id, { done: true }); }
        else toast(dir === 'in' ? t('Setoran tercatat. Mantap!') : t('Penarikan tercatat'));
      };
    },
  });
}

function goalForm(g) {
  const isNew = !g;
  g = g || { name: '', target: 0, deadline: '', icon: 'piggy', color: PALETTE[db.rows('goals').length % PALETTE.length], remind: 'monthly', remind_day: 25 };
  openSheet({
    title: isNew ? t('Target baru') : t('Ubah target'),
    body: `<form data-f>
      <label class="field"><span>${t('Nama target')}</span><input class="input" name="name" required value="${esc(g.name)}" placeholder="${t('mis. Dana darurat, Laptop, Umrah')}" autofocus></label>
      <div class="cols-2"><label class="field"><span>${t('Jumlah target')}</span><input class="input num" name="target" inputmode="numeric" required value="${g.target ? g.target.toLocaleString('id-ID') : ''}"></label>
      <label class="field"><span>${t('Tenggat')}</span><input class="input" type="date" name="deadline" value="${g.deadline ? ymd(g.deadline) : ''}"></label></div>
      <div class="cols-2"><label class="field"><span>${t('Pengingat menabung')}</span><select class="input" name="remind">${[['none', t('Tidak ada')], ['weekly', t('Mingguan')], ['monthly', t('Bulanan')]].map(([k, l]) => `<option value="${k}" ${k === g.remind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>${t('Hari pengingat')}</span><input class="input" type="number" min="0" max="31" name="remind_day" value="${g.remind_day ?? 25}"><small>${t('Mingguan: 0=Minggu…6=Sabtu · Bulanan: tanggal')}</small></label></div>
      <div class="field"><span>${t('Warna')}</span><div class="chips">${PALETTE.slice(0, 8).map(c => `<label><input type="radio" name="color" value="${c}" ${c === g.color ? 'checked' : ''} hidden><span style="display:block;width:28px;height:28px;border-radius:9px;background:${c};cursor:pointer;outline:${c === g.color ? '3px solid var(--text)' : 'none'};outline-offset:2px"></span></label>`).join('')}</div></div>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      const tg = el.querySelector('[name=target]'); tg.oninput = () => { tg.value = unfmt(tg.value) ? unfmt(tg.value).toLocaleString('id-ID') : ''; };
      el.querySelectorAll('input[name=color]').forEach(r => r.onchange = () => el.querySelectorAll('input[name=color]').forEach(q => { q.nextElementSibling.style.outline = q.checked ? '3px solid var(--text)' : 'none'; }));
      el.querySelector('[data-f]').onsubmit = async (e) => {
        e.preventDefault(); const E = e.target.elements;
        const row = { name: E.name.value.trim(), target: unfmt(E.target.value), deadline: E.deadline.value || null, remind: E.remind.value, remind_day: Number(E.remind_day.value) || 0, color: E.color.value || g.color, icon: g.icon || 'piggy', done: false };
        if (isNew) await db.add('goals', row); else await db.update('goals', g.id, row);
        if (row.remind !== 'none' && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (await confirmDialog(t('Hapus target ini? Riwayat setoran tetap tercatat sebagai transaksi.'), { ok: t('Hapus'), danger: true })) { await db.remove('goals', g.id); close(); }
      });
    },
  });
}
