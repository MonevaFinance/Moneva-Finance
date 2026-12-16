// Dashboard tiga mode dengan tab, chip filter, kartu KPI, dan grafik — mengikuti gaya referensi.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon, art } from '../icons.js';
import { chart, ring } from '../charts.js';
import { card, kpi, empty } from '../ui.js';
import { esc, rp, rpShort, pct, num, sum, toDate, mName, dName, ym, addDays, fmtDate } from '../util.js';
import { txs, filterTx, monthly, rank, peakText, isSale, cogsOf, totalBalance, walletBalance, pocketSpent, goalSaved, impulseWarnings, dismissWarning, nextMoves, upcomingBills } from '../analytics.js';
import { UMKM, BENDAHARA, kindOf } from '../personas.js';
import { bepInfo, lowStock, stockOf, openCredits, creditLeft, creditDue, duesAmount, duesPaidFor, duesArrears } from '../biz.js';

const F = { year: new Date().getFullYear(), months: new Set([...Array(12).keys()]), tab: {}, extra: {}, collapsed: true };
const C = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)', 'var(--c8)'];

export function render() {
  const b = db.book();
  const tabs = {
    personal: [['ringkasan', 'chart', t('Ringkasan')], ['pengeluaran', 'basket', t('Pengeluaran')], ['perilaku', 'heart', t('Perilaku')]],
    bendahara: [['ringkasan', 'chart', t('Ringkasan')], ['anggaran', 'scale', t('Anggaran')], ['bukukas', 'book', t('Buku Kas')]],
    umkm: [['ringkasan', 'chart', t('Ringkasan')], ['produk', 'box', t((UMKM[b.sector] || UMKM.fnb).productLabel)], ['operasional', 'clock', t('Operasional')]],
  }[b.mode];
  const tab = F.tab[b.id] || 'ringkasan';
  const icMap = { chart: 'chart', basket: 'cart', heart: 'heart', scale: 'file', book: 'book', box: 'box', clock: 'clock' };
  const head = `<div class="page-h">
      <div class="tabs" role="tablist">${tabs.map(([k, ic, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-tab="${k}">${icon(icMap[ic], 16)}${esc(l)}</button>`).join('')}</div>
      <div class="r"><div class="pill"><button data-y="-1" aria-label="${t('Tahun sebelumnya')}">${icon('chevronL', 15)}</button><button class="on" style="pointer-events:none">${F.year}</button><button data-y="1" aria-label="${t('Tahun berikutnya')}">${icon('chevronR', 15)}</button></div></div>
    </div>`;
  const all = txs();
  if (!all.length) return head + `<div class="card">${empty('receipt', t('Belum ada transaksi'), t('Mulai catat lewat tombol + : ketik manual, foto struk, atau rekam suara.'), `<button class="btn primary" data-act="add">${icon('plus', 18)} ${t('Catat transaksi pertama')}</button>`)}</div>`;
  const body = b.mode === 'personal' ? personal(b, tab, all) : b.mode === 'bendahara' ? bendahara(b, tab, all) : umkm(b, tab, all);
  return mobiCard(b) + todayPanel(b) + head + filterBar(b) + body;
}

export function mount(el) {
  const b = db.book();
  el.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { F.tab[b.id] = x.dataset.tab; rerender(el); });
  el.querySelectorAll('[data-y]').forEach(x => x.onclick = () => { F.year += Number(x.dataset.y); rerender(el); });
  el.querySelectorAll('[data-m]').forEach(x => x.onclick = () => {
    const m = Number(x.dataset.m);
    if (F.months.size === 12) F.months = new Set([m]);
    else if (F.months.has(m)) { F.months.delete(m); if (!F.months.size) F.months = new Set([...Array(12).keys()]); }
    else F.months.add(m);
    rerender(el);
  });
  el.querySelectorAll('[data-mall]').forEach(x => x.onclick = () => { F.months = new Set([...Array(12).keys()]); rerender(el); });
  el.querySelectorAll('[data-x]').forEach(x => x.onclick = () => {
    const [g, v] = x.dataset.x.split('|'), all = JSON.parse(x.closest('[data-opts]').dataset.opts);
    let s = F.extra[g] || new Set(all);
    if (s.size === all.length) s = new Set([v]); else if (s.has(v)) { s.delete(v); if (!s.size) s = new Set(all); } else s.add(v);
    F.extra[g] = s.size === all.length ? null : s; rerender(el);
  });
  el.querySelectorAll('[data-xall]').forEach(x => x.onclick = () => { F.extra[x.dataset.xall] = null; rerender(el); });
  el.querySelector('[data-ftoggle]')?.addEventListener('click', () => { F.collapsed = !F.collapsed; el.querySelector('.filters').classList.toggle('collapsed', F.collapsed); });
  el.querySelectorAll('[data-dismiss]').forEach(x => x.onclick = () => { dismissWarning(x.dataset.dismiss); x.closest('.alert').remove(); });
  el.querySelector('[data-story]')?.addEventListener('click', async () => (await import('../story.js')).openStory());
  el.querySelector('[data-bep]')?.addEventListener('click', bepForm);
  el.querySelector('[data-nextai]')?.addEventListener('click', () => { location.hash = '#/assistant?q=nextmove'; });
}
async function rerender(el) {
  const { mountCharts } = await import('../charts.js');
  el.innerHTML = render(); mountCharts(el); mount(el);
}

// ---------- filter ----------
function filterBar(b) {
  const groups = [];
  if (b.mode === 'personal') groups.push(['wallets', t('Dompet'), db.cashWallets().map(w => [w.id, w.name])]);
  if (b.mode === 'bendahara') groups.push(['divisions', t('Bidang'), BENDAHARA.divisions.map(d => [d, d])]);
  if (b.mode === 'umkm') {
    const S = UMKM[b.sector] || UMKM.fnb;
    groups.push(['sessions', t(S.sessionLabel), S.sessions.map(s => [s, t(s)])], ['channels', t('Channel'), S.channels.map(c => [c, c])]);
  }
  const mSel = F.months.size === 12 ? t('Semua bulan') : [...F.months].sort((a, c) => a - c).map(mName).join(', ');
  const exSel = groups.map(([k, l, opts]) => F.extra[k] ? opts.filter(o => F.extra[k].has(o[0])).map(o => o[1]).join(', ') : t('Semua {x}', { x: l.toLowerCase() })).join(' · ');
  return `<section class="card filters ${F.collapsed ? 'collapsed' : ''}">
    <div class="lead"><div class="caps">${icon('filter', 14)} ${t('Filter')}</div><small>${esc(mSel)} · ${esc(exSel)}</small></div>
    <button class="btn sm ghost filters-toggle" data-ftoggle>${icon('filter', 15)} ${t('Ubah')}</button>
    <div class="fgroup"><div class="fh">${t('Bulan')} <button data-mall>${t('Semua')}</button></div>
      <div class="chips">${[...Array(12).keys()].map(m => `<button class="chip ${F.months.has(m) ? '' : 'off'}" data-m="${m}">${mName(m)}</button>`).join('')}</div></div>
    ${groups.map(([k, l, opts]) => `<div class="fgroup" data-opts='${esc(JSON.stringify(opts.map(o => o[0])))}'><div class="fh">${esc(l)} <button data-xall="${k}">${t('Semua')}</button></div>
      <div class="chips">${opts.map(([v, lbl]) => `<button class="chip ${!F.extra[k] || F.extra[k].has(v) ? '' : 'off'}" data-x="${k}|${esc(v)}">${esc(lbl)}</button>`).join('')}</div></div>`).join('')}
  </section>`;
}
const ftx = (all) => filterTx(all, { year: F.year, months: F.months, wallets: F.extra.wallets, channels: F.extra.channels, sessions: F.extra.sessions, divisions: F.extra.divisions });
const yearOnly = (all) => filterTx(all, { year: F.year, wallets: F.extra.wallets, channels: F.extra.channels, sessions: F.extra.sessions, divisions: F.extra.divisions });
const monthLabels = () => [...Array(12).keys()].map(mName);
const g = (cls, ...cards) => `<div class="grid ${cls} mt">${cards.join('')}</div>`;

// =============== PERSONAL ===============
function personal(b, tab, all) {
  const list = ftx(all);
  const custom = db.rows('categories');
  const kind = (x) => x.kind || kindOf(b, x.category, custom);
  const exp = list.filter(x => x.type === 'expense' && !x.goal_id && kind(x) !== 'saving');
  const inc = list.filter(x => x.type === 'income' && !x.goal_id);
  const saved = sum(list.filter(x => x.goal_id && x.type === 'expense'), x => x.amount) - sum(list.filter(x => x.goal_id && x.type === 'income'), x => x.amount);
  const I = sum(inc, x => x.amount), E = sum(exp, x => x.amount);
  if (tab === 'pengeluaran') return personalSpend(b, exp, kind);
  if (tab === 'perilaku') return personalBehavior(b, all, exp, kind);
  const warns = impulseWarnings();
  const yl = yearOnly(all);
  const mi = monthly(yl.filter(x => !x.goal_id && x.type !== 'transfer'), F.year);
  const mExp = Array(12).fill(0); for (const x of yl) if (x.type === 'expense' && !x.goal_id && kind(x) !== 'saving') mExp[toDate(x.date).getMonth()] += x.amount;
  const nw = rank(exp, x => kind(x) === 'need' ? t('Kebutuhan') : t('Keinginan'));
  const needShare = (nw.find(r => r.label === t('Kebutuhan'))?.value || 0) / (E || 1);
  const cats = rank(exp, x => x.category, x => x.amount, 8);
  const goals = db.rows('goals');
  return `${warns.length ? `<div class="mt">${warns.slice(0, 3).map(w => `<div class="alert">${icon('alert', 20)}<div><b>${esc(w.title)}</b><p>${esc(w.text)}</p></div><button class="x" data-dismiss="${esc(w.id)}" aria-label="${t('Tutup')}">${icon('close', 16)}</button></div>`).join('')}</div>` : ''}
  <div class="grid g5 mt">
    ${kpi('coins', t('Pemasukan'), rpShort(I), t('{n} transaksi masuk', { n: inc.length }))}
    ${kpi('basket', t('Pengeluaran'), rpShort(E), t('Rata-rata {v}/hari', { v: rpShort(E / Math.max(1, new Set(exp.map(x => x.date.slice(0, 10))).size)) }))}
    ${kpi('piggy', t('Ditabung'), rpShort(saved), t('ke {n} target', { n: goals.length }))}
    ${kpi('wallet', t('Saldo total'), rpShort(totalBalance()), t('{n} dompet', { n: db.cashWallets().length }))}
    ${kpi('plant', t('Rasio menabung'), pct(I ? saved / I : 0, 1), I - E - saved >= 0 ? t('Sisa {v}', { v: rpShort(I - E - saved) }) : t('Defisit {v}', { v: rpShort(I - E - saved) }))}
  </div>
  ${g('g-wide', card(t('Arus Kas Bulanan'), peakText(mExp, monthLabels()) ? t('Pengeluaran: ') + peakText(mExp, monthLabels()) : '', chart('line', { labels: monthLabels(), series: [{ name: t('Pemasukan'), values: mi.inc, color: 'var(--c2)', dash: true }, { name: t('Pengeluaran'), values: mExp, color: 'var(--c1)' }], height: 250 }) + legendRow([[t('Pengeluaran'), 'var(--c1)'], [t('Pemasukan'), 'var(--c2)']])),
    card(t('Kebutuhan vs Keinginan'), t('{x} pengeluaran untuk kebutuhan · batas keinginan {l}', { x: pct(needShare), l: pct(b.settings?.wants_limit || 0.3) }), chart('donut', { items: nw.map((r, i) => ({ ...r, color: r.label === t('Kebutuhan') ? 'var(--c1)' : 'var(--c3)' })), center: { value: pct(needShare), label: t('kebutuhan') }, height: 250 })))}
  ${g('g-wide-r', card(t('Rasio Menabung'), t('Target sehat minimal 20% dari pemasukan'), chart('gauge', { value: I ? saved / I : 0, target: 0.2, label: pct(I ? saved / I : 0, 1), sub: t('dari pemasukan'), color: 'var(--c1)', height: 190 })),
    card(t('Ke Mana Pemasukanmu Pergi'), t('Pembagian pemasukan pada periode ini'), chart('stack', { items: [[t('Kebutuhan'), sum(exp.filter(x => kind(x) === 'need'), x => x.amount), 'var(--c1)'], [t('Keinginan'), sum(exp.filter(x => kind(x) === 'want'), x => x.amount), 'var(--c3)'], [t('Ditabung'), Math.max(0, saved), 'var(--c2)'], [t('Sisa'), Math.max(0, I - E - saved), 'var(--c4)']].map(([label, value, color]) => ({ label, value, color })), height: 120 })))}
  ${g('g-wide-r', card(t('Target Tabungan'), goals.length ? t('Terkumpul {a} dari {b}', { a: rpShort(sum(goals, goalSaved)), b: rpShort(sum(goals, x => x.target)) }) : '', goals.length ? `<div class="list">${goals.slice(0, 4).map(gl => { const s = goalSaved(gl); return `<a class="li click" href="#/goals" style="text-decoration:none;color:inherit">${ring(s / gl.target, { size: 54, stroke: 6, color: gl.color || 'var(--c1)' })}<span class="mid"><b>${esc(gl.name)}</b><small>${rpShort(s)} / ${rpShort(gl.target)}${gl.deadline ? ' · ' + fmtDate(gl.deadline) : ''}</small></span></a>`; }).join('')}</div>` : empty('target', t('Belum ada target'), t('Buat target seperti dana darurat atau barang impian.'), `<a class="btn sm" href="#/goals">${t('Buat target')}</a>`)),
    card(t('Pengeluaran per Kategori'), cats[0] ? t('{c} paling besar: {v} ({p})', { c: cats[0].label, v: rpShort(cats[0].value), p: pct(cats[0].value / (E || 1)) }) : '', chart('hbar', { items: cats.map((c, i) => ({ ...c, highlight: i === 0 })), mutedOthers: false, color: 'var(--c1)' })))}`;
}

function personalSpend(b, exp, kind) {
  const wd = [1, 2, 3, 4, 5, 6, 0];
  const need = wd.map(d => sum(exp.filter(x => toDate(x.date).getDay() === d && kind(x) === 'need'), x => x.amount));
  const want = wd.map(d => sum(exp.filter(x => toDate(x.date).getDay() === d && kind(x) === 'want'), x => x.amount));
  const busiest = wd[need.map((v, i) => v + want[i]).reduce((m, v, i, a) => (v > a[m] ? i : m), 0)];
  const month = ym(new Date());
  const pockets = db.rows('pockets').filter(p => !p.archived).map(p => ({ label: p.name, value: pocketSpent(p.id, month), target: p.budget, color: pocketSpent(p.id, month) > p.budget ? 'var(--c3)' : (p.color || 'var(--c1)'), note: t('Alokasi {v}', { v: rpShort(p.budget) }) }));
  const byWallet = rank(exp, x => db.byId('wallets', x.wallet_id)?.name || t('Lainnya'));
  const merch = rank(exp.filter(x => x.merchant), x => x.merchant, x => x.amount, 7);
  const E = sum(exp, x => x.amount);
  const hm = spendCalendar(exp);
  return `<section class="card mt"><div class="card-h"><div><div class="t">${t('Kalender Pengeluaran')}</div><div class="s">${t('12 minggu terakhir · makin gelap makin boros')}</div></div></div>${chart('heatmap', { rows: hm.rows, cols: hm.cols, values: hm.values, colStep: 2, height: 230 })}</section>
  ${g('g2',
    card(t('Pengeluaran per Hari'), t('{d} hari paling boros · kebutuhan vs keinginan', { d: dName(busiest) }), chart('columns', { labels: wd.map(dName), series: [{ name: t('Kebutuhan'), values: need, color: 'var(--c1)' }, { name: t('Keinginan'), values: want, color: 'var(--c3)' }], stacked: true, height: 270 }) + legendRow([[t('Kebutuhan'), 'var(--c1)'], [t('Keinginan'), 'var(--c3)']])),
    card(t('Pos Alokasi Bulan Ini'), t('Garis putus-putus = alokasi; merah = terlampaui'), pockets.length ? chart('hbar', { items: pockets, height: Math.max(160, pockets.length * 40) }) : empty('pocket', t('Belum ada pos'), t('Buat pos seperti uang jajan, tabungan, beli buku.'), `<a class="btn sm" href="#/wallets">${t('Atur pos')}</a>`)))}
  ${g('g2',
    card(t('Dompet yang Dipakai'), byWallet[0] ? t('{w} paling sering dipakai ({p})', { w: byWallet[0].label, p: pct(byWallet[0].value / (E || 1)) }) : '', chart('donut', { items: byWallet.map((r, i) => ({ ...r, color: C[i % 8] })), center: { value: rpShort(E), label: t('total keluar') }, height: 240 })),
    card(t('Tempat Belanja Teratas'), merch[0] ? t('{m} paling banyak menyerap uangmu', { m: merch[0].label }) : t('Isi nama tempat saat mencatat untuk melihat ini'), merch.length ? chart('hbar', { items: merch.map((m, i) => ({ ...m, highlight: i === 0 })), mutedOthers: true }) : empty('basket', t('Belum ada data tempat'), '')))}`;
}

function personalBehavior(b, all, exp, kind) {
  const hours = [...Array(24).keys()];
  const want = hours.map(h => sum(exp.filter(x => toDate(x.date).getHours() === h && kind(x) === 'want'), x => x.amount));
  const need = hours.map(h => sum(exp.filter(x => toDate(x.date).getHours() === h && kind(x) !== 'want'), x => x.amount));
  const late = sum(exp.filter(x => { const h = toDate(x.date).getHours(); return h >= 22 || h < 4; }), x => x.amount);
  const journals = db.rows('journals');
  const moodSpend = [1, 2, 3, 4, 5].map(m => {
    const js = journals.filter(j => j.mood === m);
    if (!js.length) return 0;
    return sum(js, j => sum(all.filter(x => x.type === 'expense' && kind(x) === 'want' && toDate(x.date) >= toDate(j.date) && toDate(x.date) <= addDays(j.date, 2)), x => x.amount)) / js.length;
  });
  const yl = yearOnly(all).filter(x => x.type === 'expense' && kind(x) === 'want');
  const wm = Array(12).fill(0); for (const x of yl) wm[toDate(x.date).getMonth()] += x.amount;
  const wishes = db.rows('wishes');
  const held = sum(wishes.filter(w => w.status === 'skipped'), w => w.price);
  const moodLbl = ['😣', '😟', '😐', '🙂', '😄'];
  const wantShare = sum(exp.filter(x => kind(x) === 'want'), x => x.amount) / (sum(exp, x => x.amount) || 1);
  const lim = b.settings?.wants_limit || 0.3;
  return `${g('g2', card(t('Porsi Belanja Keinginan'), t('Garis kuning = batas yang kamu tetapkan ({l})', { l: pct(lim) }), chart('gauge', { value: wantShare, target: lim, label: pct(wantShare), sub: wantShare > lim ? t('melewati batas') : t('masih aman'), color: wantShare > lim ? 'var(--c3)' : 'var(--c4)', height: 190 })),
    card(t('Kalender Belanja Keinginan'), t('Hari dan jam saat kamu paling sering jajan/belanja online'), (() => { const hh = [6, 9, 12, 15, 18, 21, 24]; const days = [1, 2, 3, 4, 5, 6, 0]; const wants = exp.filter(x => kind(x) === 'want'); return chart('heatmap', { rows: days.map(dName), cols: [t('Pagi'), t('Siang'), t('Sore'), t('Malam'), t('Larut')], values: days.map(d => [[5, 11], [11, 15], [15, 18], [18, 22], [22, 29]].map(([a, c]) => sum(wants.filter(x => { const dt = toDate(x.date); const h = dt.getHours() < 5 ? dt.getHours() + 24 : dt.getHours(); return dt.getDay() === d && h >= a && h < c; }), x => x.amount))), color: 'var(--c3)', padL: 40, height: 230 }); })()))}
  ${g('g2',
    card(t('Jam Belanja'), t('{v} dibelanjakan pukul 22.00–04.00 (jam rawan impulsif)', { v: rpShort(late) }), chart('columns', { labels: hours.map(h => String(h).padStart(2, '0')), series: [{ name: t('Kebutuhan'), values: need, color: 'var(--c2)' }, { name: t('Keinginan'), values: want, color: 'var(--c1)', hcolor: 'var(--c3)' }], stacked: true, highlight: [22, 23, 0, 1, 2, 3], values: false, height: 260 }) + legendRow([[t('Kebutuhan'), 'var(--c2)'], [t('Keinginan'), 'var(--c1)'], [t('Keinginan di jam rawan'), 'var(--c3)']])),
    card(t('Mood vs Belanja Keinginan'), t('Rata-rata belanja keinginan 48 jam setelah menulis jurnal'), journals.length ? chart('columns', { labels: moodLbl, series: [{ name: t('Belanja keinginan'), values: moodSpend, color: 'var(--c1)', hcolor: 'var(--c3)' }], highlight: [0, 1], height: 260 }) : empty('heart', t('Belum ada jurnal'), t('Tulis jurnal mindful untuk melihat kaitan emosi dan belanja.'), `<a class="btn sm" href="#/journal">${t('Tulis jurnal')}</a>`)))}
  ${g('g-wide',
    card(t('Tren Belanja Keinginan'), peakText(wm, monthLabels()), chart('line', { labels: monthLabels(), series: [{ name: t('Keinginan'), values: wm, color: 'var(--c3)' }], height: 230 })),
    card(t('Daftar Keinginan'), t('{v} berhasil ditahan dengan jeda pikir', { v: rpShort(held) }), chart('donut', { items: [[t('Menunggu'), 'waiting', 'var(--c2)'], [t('Dibeli'), 'bought', 'var(--c3)'], [t('Ditahan'), 'skipped', 'var(--c4)'], [t('Jadi target'), 'goal', 'var(--c1)']].map(([l, s, c]) => ({ label: l, value: wishes.filter(w => w.status === s).length, color: c })), center: { value: num(wishes.length), label: t('keinginan') }, fmt: (v) => num(v), height: 230 })))}`;
}

// =============== BENDAHARA ===============
function bendahara(b, tab, all) {
  const list = ftx(all);
  const inc = list.filter(x => x.type === 'income'), exp = list.filter(x => x.type === 'expense');
  const I = sum(inc, x => x.amount), E = sum(exp, x => x.amount);
  const budgets = db.rows('budgets'); const B = sum(budgets, x => x.amount);
  const allExp = all.filter(x => x.type === 'expense');
  if (tab === 'anggaran') {
    const rows = budgets.map(bg => ({ cat: bg.category, budget: bg.amount, actual: sum(allExp.filter(x => x.category === bg.category), x => x.amount) }));
    const extra = rank(allExp.filter(x => !budgets.find(bg => bg.category === x.category)), x => x.category);
    const divs = rank(allExp, x => x.division || t('Tanpa bidang'));
    return `${g('g-wide-r', card(t('Realisasi Anggaran'), t('Garis kuning = 100% RAB'), chart('gauge', { value: sum(rows, r => r.actual), max: Math.max(B, sum(rows, r => r.actual)) || 1, target: B, label: pct(sum(rows, r => r.actual) / (B || 1)), sub: t('{a} dari {b}', { a: rpShort(sum(rows, r => r.actual)), b: rpShort(B) }), color: sum(rows, r => r.actual) > B ? 'var(--c3)' : 'var(--c1)', height: 200 })),
      card(t('Pemakaian Dana per Bidang'), t('Komposisi seluruh pengeluaran'), chart('stack', { items: divs.map((r, i) => ({ ...r, color: C[i % 8] })), height: 120 })))}
    ${g('g-wide',
      card(t('RAB vs Realisasi'), t('Realisasi {a} dari anggaran {b} ({p})', { a: rpShort(sum(rows, r => r.actual)), b: rpShort(B), p: pct(sum(rows, r => r.actual) / (B || 1)) }),
        rows.length ? chart('columns', { labels: rows.map(r => r.cat.length > 10 ? r.cat.slice(0, 9) + '…' : r.cat), series: [{ name: t('Anggaran'), values: rows.map(r => r.budget), color: 'var(--c2)' }, { name: t('Realisasi'), values: rows.map(r => r.actual), color: 'var(--c1)' }], height: 280 }) + legendRow([[t('Anggaran'), 'var(--c2)'], [t('Realisasi'), 'var(--c1)']]) : empty('scale', t('Belum ada RAB'), t('Susun anggaran per akun untuk memantau realisasi.'), `<a class="btn sm" href="#/budget">${t('Susun RAB')}</a>`)),
      card(t('Sisa Anggaran'), t('Akun di luar RAB: {v}', { v: rpShort(sum(extra, r => r.value)) }), chart('donut', { items: [{ label: t('Terpakai'), value: Math.min(B, sum(rows, r => r.actual)), color: 'var(--c1)' }, { label: t('Sisa'), value: Math.max(0, B - sum(rows, r => r.actual)), color: 'var(--c2)' }], center: { value: pct(sum(rows, r => r.actual) / (B || 1)), label: t('terealisasi') }, height: 280 })))}
    <div class="card mt"><div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Akun')}</th><th class="n">${t('Anggaran')}</th><th class="n">${t('Realisasi')}</th><th class="n">${t('Selisih')}</th><th class="n">%</th><th>${t('Status')}</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.cat)}</td><td class="n">${rp(r.budget)}</td><td class="n">${rp(r.actual)}</td><td class="n ${r.budget - r.actual < 0 ? 'neg' : ''}">${rp(r.budget - r.actual)}</td><td class="n">${pct(r.actual / (r.budget || 1))}</td><td>${r.actual > r.budget ? `<span class="badge red">${t('Melebihi')}</span>` : r.actual > r.budget * 0.9 ? `<span class="badge want">${t('Hampir habis')}</span>` : `<span class="badge need">${t('Aman')}</span>`}</td></tr>`).join('')}
    </tbody><tfoot><tr><td>${t('Total')}</td><td class="n">${rp(B)}</td><td class="n">${rp(sum(rows, r => r.actual))}</td><td class="n">${rp(B - sum(rows, r => r.actual))}</td><td class="n">${pct(sum(rows, r => r.actual) / (B || 1))}</td><td></td></tr></tfoot></table></div></div>`;
  }
  if (tab === 'bukukas') {
    const sorted = [...list].filter(x => x.type !== 'transfer').sort((a, c) => toDate(a.date) - toDate(c.date));
    let bal = 0;
    const rowsH = sorted.map(x => { bal += x.type === 'income' ? x.amount : -x.amount; return `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.ref_no || '')}</td><td>${esc(x.note || x.category)}</td><td>${esc(x.category)}</td><td>${esc(x.division || '')}</td><td class="n">${x.type === 'income' ? rp(x.amount) : ''}</td><td class="n">${x.type === 'expense' ? rp(x.amount) : ''}</td><td class="n">${rp(bal)}</td></tr>`; });
    return `<div class="card mt"><div class="card-h"><div><div class="t">${t('Buku Kas Umum')}</div><div class="s">${t('{n} bukti transaksi pada filter ini · ekspor lengkap di Laporan & Excel', { n: sorted.length })}</div></div><div class="r"><a class="btn sm" href="#/reports">${icon('download', 16)} ${t('Unduh Excel')}</a></div></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Tanggal')}</th><th>${t('No. Bukti')}</th><th>${t('Uraian')}</th><th>${t('Akun')}</th><th>${t('Bidang')}</th><th class="n">${t('Debit (Masuk)')}</th><th class="n">${t('Kredit (Keluar)')}</th><th class="n">${t('Saldo')}</th></tr></thead>
      <tbody>${rowsH.join('')}</tbody><tfoot><tr><td colspan="5">${t('Jumlah')}</td><td class="n">${rp(I)}</td><td class="n">${rp(E)}</td><td class="n">${rp(I - E)}</td></tr></tfoot></table></div></div>`;
  }
  const yl = yearOnly(all); const m = monthly(yl, F.year);
  const src = rank(inc, x => x.category);
  const div = rank(exp, x => x.division || t('Tanpa bidang'), x => x.amount, 8);
  const acc = rank(exp, x => x.category, x => x.amount, 8);
  const realized = sum(allExp.filter(x => budgets.find(bg => bg.category === x.category)), x => x.amount);
  return `<div class="grid g5 mt">
    ${kpi('coins', t('Pemasukan'), rpShort(I), t('{n} bukti masuk', { n: inc.length }))}
    ${kpi('basket', t('Pengeluaran'), rpShort(E), t('{n} bukti keluar', { n: exp.length }))}
    ${kpi('wallet', t('Saldo kas'), rpShort(totalBalance()), t('{n} kas & rekening', { n: db.cashWallets().length }))}
    ${kpi('scale', t('Realisasi RAB'), pct(realized / (B || 1)), t('dari {v}', { v: rpShort(B) }))}
    ${kpi('people', t('Sumber dana'), num(src.length), src[0] ? t('{s} terbesar', { s: src[0].label }) : '')}
  </div>
  ${g('g-wide', card(t('Arus Kas Bulanan'), t('Saldo bersih tahun ini {v}', { v: rpShort(sum(m.inc) - sum(m.exp)) }), chart('columns', { labels: monthLabels(), series: [{ name: t('Masuk'), values: m.inc, color: 'var(--c2)' }, { name: t('Keluar'), values: m.exp, color: 'var(--c1)' }], height: 260 }) + legendRow([[t('Masuk'), 'var(--c2)'], [t('Keluar'), 'var(--c1)']])),
    card(t('Sumber Dana'), src[0] ? t('{s} menyumbang {p} pemasukan', { s: src[0].label, p: pct(src[0].value / (I || 1)) }) : '', chart('donut', { items: src.map((r, i) => ({ ...r, color: C[i % 8] })), center: { value: pct((src[0]?.value || 0) / (I || 1)), label: src[0]?.label || '' }, height: 260 })))}
  ${g('g2', card(t('Pengeluaran per Bidang'), div[0] ? t('Bidang {d} memakai {p} dana', { d: div[0].label, p: pct(div[0].value / (E || 1)) }) : '', chart('hbar', { items: div.map((r, i) => ({ ...r, highlight: i === 0 })), mutedOthers: true })),
    card(t('Pengeluaran per Akun'), acc[0] ? t('{a} terbesar: {v}', { a: acc[0].label, v: rpShort(acc[0].value) }) : '', chart('hbar', { items: acc, color: 'var(--c1)' })))}`;
}

// =============== UMKM ===============
function umkm(b, tab, all) {
  const S = UMKM[b.sector] || UMKM.fnb;
  const list = ftx(all);
  const sales = list.filter(isSale);
  const rev = sum(sales, x => x.amount), cg = sum(sales, cogsOf);
  if (!sales.length && tab !== 'operasional') return `<div class="card mt">${empty('register', t('Belum ada penjualan di periode ini'), t('Catat penjualan lewat Kasir Cepat atau ubah filter.'), `<a class="btn primary" href="#/products">${icon('cart', 18)} ${t('Buka Kasir Cepat')}</a>`)}</div>`;
  if (tab === 'produk') return umkmProducts(b, S, sales);
  if (tab === 'operasional') return umkmOps(b, S, list, sales);
  const items = sum(sales, x => sum(x.items || [], i => i.qty));
  const days = new Set(sales.map(x => x.date.slice(0, 10))).size;
  const yl = yearOnly(all).filter(isSale);
  const mSales = Array(12).fill(0); for (const x of yl) mSales[toDate(x.date).getMonth()] += x.amount;
  const ch = rank(sales, x => x.channel);
  const pay = rank(sales, x => x.method, () => 1);
  const cashless = 1 - (pay.find(p => p.label === 'Tunai')?.value || 0) / (sales.length || 1);
  const opex = yearOnly(all).filter(x => x.type === 'expense');
  const mOpex = Array(12).fill(0); for (const x of opex) mOpex[toDate(x.date).getMonth()] += x.amount;
  const mGross = Array(12).fill(0); for (const x of yl) mGross[toDate(x.date).getMonth()] += x.amount - cogsOf(x);
  const custs = sales.filter(x => x.customer);
  const counts = {}; for (const x of custs) counts[x.customer] = (counts[x.customer] || 0) + 1;
  const loyal = [[t('Pelanggan berulang'), custs.filter(x => counts[x.customer] > 1).length, 'var(--c1)'], [t('Sekali datang'), custs.filter(x => counts[x.customer] === 1).length, 'var(--c2)'], [t('Tanpa nama'), sales.length - custs.length, 'var(--bar-muted)']];
  return `<div class="grid g5 mt">
    ${kpi('coins', t('Penjualan bersih'), rpShort(rev), peakMonth(mSales))}
    ${kpi('people', t('Transaksi'), num(sales.length), t('{n} {p} per transaksi', { n: num(items / (sales.length || 1), 1), p: t(S.productLabel).toLowerCase() }))}
    ${kpi('bell', t('{p} terjual', { p: t(S.productLabel) }), num(items), t('Sekitar {n} per hari, {d} hari buka', { n: num(items / (days || 1)), d: days }))}
    ${kpi('register', t('Rata-rata per transaksi'), rp(rev / (sales.length || 1)), t('Tertinggi {v}', { v: rpShort(Math.max(0, ...sales.map(x => x.amount))) }))}
    ${kpi('plant', t('Margin kotor'), pct(rev ? (rev - cg) / rev : 0, 1), t('{v} laba kotor', { v: rpShort(rev - cg) }))}
  </div>
  ${g('g-wide', card(t('Penjualan Bersih Bulanan'), peakText(mSales, monthLabels()), chart('line', { labels: monthLabels(), series: [{ name: t('Penjualan'), values: mSales, color: 'var(--c1)' }], height: 250 })),
    card(t('Cara Pelanggan Membeli'), ch[0] ? t('{p} lewat {c}', { p: pct(ch[0].value / (rev || 1)), c: ch[0].label }) : '', chart('donut', { items: ch.map((r, i) => ({ ...r, color: C[i % 8] })), center: { value: pct((ch[0]?.value || 0) / (rev || 1)), label: ch[0]?.label || '' }, height: 250 })))}
  ${g('g2', card(t('Cara Pelanggan Membayar'), t('{p} transaksi non-tunai', { p: pct(cashless) }), chart('stack', { items: pay.map((r, i) => ({ ...r, color: C[i % 8] })), fmt: (v) => num(v) + ' ' + t('trx'), height: 140 })),
    b.sector === 'jasa'
      ? card(t('Siapa Pelanggan Kita'), t('{n} pelanggan bernama · {p} transaksi dari pelanggan berulang', { n: Object.keys(counts).length, p: pct(loyal[0][1] / (sales.length || 1)) }), chart('donut', { items: loyal.map(([l, v, c]) => ({ label: l, value: v, color: c })), center: { value: num(Object.keys(counts).length), label: t('pelanggan') }, fmt: (v) => num(v) + ' ' + t('trx'), height: 250 }))
      : card(t('Laba Kotor vs Biaya Operasional'), t('Laba bersih tahun ini {v}', { v: rpShort(sum(mGross) - sum(mOpex)) }), chart('columns', { labels: monthLabels(), series: [{ name: t('Laba kotor'), values: mGross, color: 'var(--c4)' }, { name: t('Biaya operasional'), values: mOpex, color: 'var(--c3)' }], height: 250 }) + legendRow([[t('Laba kotor'), 'var(--c4)'], [t('Biaya operasional'), 'var(--c3)']])))}`;
}
const peakMonth = (arr) => { const i = arr.reduce((m, v, k, a) => (v > a[m] ? k : m), 0); return arr[i] ? t('Bulan terbaik {m} · {v}', { m: mName(i), v: rpShort(arr[i]) }) : ''; };

function umkmProducts(b, S, sales) {
  const items = sales.flatMap(x => x.items || []);
  const prods = db.rows('products');
  const catOf = (i) => i.category || prods.find(p => p.name === i.name)?.category || t('Lainnya');
  const byCat = rank(items, catOf, i => i.qty * i.price);
  const rev = sum(byCat, r => r.value) || 1;
  const top = rank(items, i => i.name, i => i.qty * i.price, 6);
  const qty = rank(items, i => i.name, i => i.qty, 6);
  const margins = byCat.map(c => { const l = items.filter(i => catOf(i) === c.label); const r = sum(l, i => i.qty * i.price), cg = sum(l, i => i.qty * (i.cost || 0)); return { label: c.label, value: r ? (r - cg) / r : 0 }; });
  const hi = [...margins].sort((a, c) => c.value - a.value)[0], lo = [...margins].sort((a, c) => a.value - c.value)[0];
  return `${g('g-wide-r',
    card(t('Asal Penjualan'), byCat[0] ? t('{c} menyumbang {p} dari setiap rupiah', { c: byCat[0].label, p: pct(byCat[0].value / rev) }) : '', chart('donut', { items: byCat.map((r, i) => ({ ...r, color: ['var(--c6)', 'var(--c3)', 'var(--c8)', 'var(--c4)', 'var(--c5)', 'var(--c1)', 'var(--c7)', 'var(--c2)'][i % 8] })), center: { value: pct((byCat[0]?.value || 0) / rev), label: byCat[0]?.label || '' }, height: 260 })),
    card(t('{p} Unggulan · Top 6', { p: t(S.productLabel) }), top[0] ? t('{p} memimpin · top 6 = {x} penjualan', { p: top[0].label, x: pct(sum(top, r => r.value) / rev) }) : '', chart('hbar', { items: top.map((r, i) => ({ ...r, highlight: i === 0 })), mutedOthers: true, height: 260 })))}
  ${g('g-wide-r',
    card(t('Margin per Kategori'), hi ? t('{a} paling untung {x} · {b} terendah {y}', { a: hi.label, x: pct(hi.value), b: lo.label, y: pct(lo.value) }) : '', chart('hbar', { items: margins, color: 'var(--c4)', max: 1, fmt: (v) => pct(v) })),
    card(t('Paling Banyak Terjual'), qty[0] ? t('{p} terjual {n} kali', { p: qty[0].label, n: num(qty[0].value) }) : '', chart('hbar', { items: qty.map((r, i) => ({ ...r, color: i === 0 ? 'var(--c6)' : 'var(--bar-muted)' })), fmt: (v) => num(v) })))}`;
}

function umkmOps(b, S, list, sales) {
  const wd = [1, 2, 3, 4, 5, 6, 0];
  const sess = S.sessions;
  const sc = ['var(--c2)', 'var(--c1)', 'var(--c3)'];
  const bySess = sess.map(s => wd.map(d => sum(sales.filter(x => x.division === s && toDate(x.date).getDay() === d), x => x.amount)));
  const tot = wd.map((_, i) => sum(bySess, a => a[i]));
  const best = wd[tot.reduce((m, v, i, a) => (v > a[m] ? i : m), 0)];
  const hrs = [...new Set(sales.map(x => toDate(x.date).getHours()))].sort((a, c) => a - c);
  const hCount = hrs.map(h => sales.filter(x => toDate(x.date).getHours() === h).length);
  const peakH = hrs[hCount.indexOf(Math.max(...hCount))];
  const basket = [1, 2, 3, 4, 5].map(n => sales.filter(x => { const q = sum(x.items || [], i => i.qty); return n === 5 ? q >= 5 : q === n; }).length);
  const exp = list.filter(x => x.type === 'expense');
  const opex = rank(exp, x => x.category, x => x.amount, 8);
  const moves = nextMoves();
  const off = S.sessions[0];
  return `${g('g2',
    card(t('Penjualan per Hari & {s}', { s: t(S.sessionLabel) }), t('{d} paling ramai', { d: dName(best) }), chart('columns', { labels: wd.map(dName), series: sess.map((s, i) => ({ name: t(s), values: bySess[i], color: sc[i] })), height: 260 }) + legendRow(sess.map((s, i) => [t(s), sc[i]]))),
    card(t('Jam Ramai per Hari'), peakH != null ? t('Jam tersibuk {h}.00 · {n} transaksi', { h: peakH, n: num(Math.max(...hCount)) }) : '', chart('heatmap', { rows: wd.map(dName), cols: hrs.map(h => String(h).padStart(2, '0')), values: wd.map(d => hrs.map(h => sales.filter(x => { const dt = toDate(x.date); return dt.getDay() === d && dt.getHours() === h; }).length)), fmt: (v) => num(v) + ' ' + t('trx'), colStep: hrs.length > 12 ? 2 : 1, padL: 40, height: 260 })))}
  ${g('g2',
    card(t('Ukuran Keranjang'), t('Rata-rata {n} item per transaksi', { n: num(sum(sales, x => sum(x.items || [], i => i.qty)) / (sales.length || 1), 1) }), chart('columns', { labels: ['1', '2', '3', '4', '5+'], series: [{ name: t('Transaksi'), values: basket, color: 'var(--c1)' }], fmt: (v) => num(v) + ' ' + t('trx'), yfmt: (v) => num(v), vfmt: (v) => num(v), height: 240 })),
    card(t('Biaya Operasional'), opex[0] ? t('{c} terbesar · total {v}', { c: opex[0].label, v: rpShort(sum(opex, r => r.value)) }) : '', opex.length ? chart('hbar', { items: opex, color: 'var(--c3)' }) : empty('receipt', t('Belum ada biaya tercatat'), '')))}
  <section class="card mt"><div class="card-h"><div><div class="t">${t('Next Move · Rekomendasi Bisnis')}</div><div class="s">${t('Dihitung otomatis dari pola penjualan 2 bulan terakhir')}</div></div><div class="r"><button class="btn sm primary" data-nextai>${icon('spark', 16)} ${t('Analisis lebih dalam dengan AI')}</button></div></div>
    ${moves.length ? `<div class="grid g2">${moves.map(m => `<div class="row" style="align-items:flex-start;gap:12px">${art(m.icon === 'alert' ? 'bell' : m.icon, 44)}<div><b>${esc(m.title)}</b><div class="note" style="font-size:12.5px;color:var(--text-2)">${esc(m.text)}</div></div></div>`).join('')}</div>` : `<p class="muted">${t('Butuh minimal 10 transaksi penjualan untuk membuat rekomendasi.')}</p>`}
  </section>`;
}

// ---------- Mobi: sapaan & insight singkat ----------
function mobiCard(b) {
  const now = new Date(), h = now.getHours();
  const hi = h < 11 ? t('Selamat pagi') : h < 15 ? t('Selamat siang') : h < 18 ? t('Selamat sore') : t('Selamat malam');
  const all = txs(), d = now.getDate();
  const mtd = (list, back) => { const ref = new Date(now.getFullYear(), now.getMonth() - back, 1); return list.filter(x => { const dt = toDate(x.date); return dt.getFullYear() === ref.getFullYear() && dt.getMonth() === ref.getMonth() && dt.getDate() <= d; }); };
  let msg = '';
  if (b.mode === 'personal') {
    const cur = sum(mtd(all, 0).filter(x => x.type === 'expense' && !x.goal_id), x => x.amount), prev = sum(mtd(all, 1).filter(x => x.type === 'expense' && !x.goal_id), x => x.amount);
    const diff = prev ? (cur - prev) / prev : 0, w = impulseWarnings().length;
    msg = prev ? (diff <= 0 ? t('Pengeluaranmu bulan ini {p} lebih hemat dibanding periode yang sama bulan lalu. Pertahankan!', { p: pct(-diff) }) : t('Pengeluaranmu bulan ini {p} lebih besar dibanding periode yang sama bulan lalu.', { p: pct(diff) })) : t('Yuk mulai catat pengeluaran hari ini, aku bantu pantau polanya.');
    if (w) msg += ' ' + t('Ada {n} sinyal belanja impulsif yang perlu kamu lihat.', { n: w });
  } else if (b.mode === 'bendahara') {
    const B = sum(db.rows('budgets'), x => x.amount), R = sum(all.filter(x => x.type === 'expense' && db.rows('budgets').some(bg => bg.category === x.category)), x => x.amount);
    const due = upcomingBills(7).length;
    msg = t('Realisasi anggaran sudah {p} dengan saldo kas {v}.', { p: pct(R / (B || 1)), v: rpShort(totalBalance()) }) + (due ? ' ' + t('{n} tagihan/piutang jatuh tempo minggu ini.', { n: due }) : '');
  } else {
    const cur = sum(mtd(all, 0).filter(isSale), x => x.amount), prev = sum(mtd(all, 1).filter(isSale), x => x.amount);
    const diff = prev ? (cur - prev) / prev : 0;
    const top = rank(mtd(all, 0).filter(isSale).flatMap(x => x.items || []), i => i.name, i => i.qty * i.price, 1)[0];
    msg = prev ? (diff >= 0 ? t('Penjualan bulan ini naik {p} dibanding periode yang sama bulan lalu.', { p: pct(diff) }) : t('Penjualan bulan ini turun {p} dibanding periode yang sama bulan lalu.', { p: pct(-diff) })) : t('Catat penjualan pertamamu lewat Kasir Cepat.');
    if (top) msg += ' ' + t('{p} paling laris sejauh ini.', { p: top.label });
  }
  return `<section class="mobi-card"><img src="assets/brand/mobi.png" alt="Mobi" class="mobi-img"><div class="grow"><b>${esc(hi)}! ${t('Aku Mobi.')}</b><p>${esc(msg)}</p></div><div class="mobi-actions"><button class="btn sm" data-story>${icon('chart', 15)} ${t('Rekap minggu ini')}</button><a class="btn sm primary" href="#/assistant">${icon('spark', 15)} ${t('Tanya Mobi')}</a></div></section>`;
}

function spendCalendar(exp) {
  const end = new Date(); end.setHours(0, 0, 0, 0);
  const start = addDays(end, -(7 * 12 - 1) - ((end.getDay() + 6) % 7));
  const days = [1, 2, 3, 4, 5, 6, 0];
  const cols = [], values = days.map(() => []);
  const byDay = {};
  for (const x of exp) { const k = ymdLocal(toDate(x.date)); byDay[k] = (byDay[k] || 0) + x.amount; }
  for (let w = 0; w < 12; w++) {
    const ws = addDays(start, w * 7);
    cols.push(`${ws.getDate()}/${ws.getMonth() + 1}`);
    days.forEach((dd, i) => { const dt = addDays(ws, i); values[i].push(dt > end ? null : (byDay[ymdLocal(dt)] || 0)); });
  }
  return { rows: days.map(dName), cols, values };
}
const ymdLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const legendRow = (items) => `<div class="legend-row mt">${items.map(([l, c]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</div>`;
export { F as dashboardFilters, upcomingBills };

// ---------- panel "Hari Ini": target & titik impas, stok, kasbon (UMKM) · iuran & reimburse (bendahara) ----------
function todayPanel(b) {
  if (b.mode === 'umkm') {
    const S = UMKM[b.sector] || UMKM.fnb, I = bepInfo(b);
    const unit = { fnb: t('porsi'), retail: t('barang'), jasa: t('pesanan') }[b.sector] || t('item');
    const p = I.target ? Math.min(1, I.today / I.target) : 0;
    const done = I.today >= I.target && I.target > 0;
    const low = lowStock(), cr = openCredits(), crDue = cr.filter(c => ['overdue', 'soon'].includes(creditDue(c)));
    return `<div class="grid today mt">
      <section class="card today-target"><div class="row" style="gap:16px;align-items:center">${ring(p, { size: 86, stroke: 9, color: done ? 'var(--ok)' : 'var(--c1)', label: Math.round(p * 100) + '%' })}
        <div class="grow"><div class="caps">${t('Target hari ini')}</div><div class="v num">${rp(I.today)} <small>/ ${rpShort(I.target)}</small></div>
        <p>${done ? t('Target hari ini tercapai! 🎉') : I.unitsLeft ? t('Perlu jual sekitar {n} {u} lagi (rata-rata {v}/{u}).', { n: I.unitsLeft, u: unit, v: rpShort(I.avgUnit) }) : t('Kurang {v} lagi.', { v: rp(I.leftToday) })}</p></div>
        <button class="icon-btn" data-bep title="${t('Atur target')}" aria-label="${t('Atur target')}">${icon('settings', 17)}</button></div>
        <div class="bep-line"><span>${t('Titik impas bulan ini')}: <b>${rpShort(I.bepMonth)}</b></span><span>${I.mtd >= I.bepMonth ? `<b class="pos">${t('Sudah balik modal ✓')}</b>` : t('kurang {v}', { v: rpShort(I.bepMonth - I.mtd) })}</span></div>
        <div class="bar-mini"><i style="width:${Math.min(100, (I.mtd / (I.bepMonth || 1)) * 100).toFixed(1)}%"></i></div></section>
      <a class="card today-mini" href="#/products"><div class="caps">${t('Stok perlu restock')}</div><div class="v num ${low.length ? 'neg' : ''}">${low.length}</div><p>${low.length ? esc(low.slice(0, 3).map(x => `${x.name} (${stockOf(x)})`).join(', ')) : t('Semua stok aman.')}</p></a>
      <a class="card today-mini" href="#/credits"><div class="caps">${t('Kasbon belum lunas')}</div><div class="v num">${rpShort(sum(cr, creditLeft))}</div><p>${crDue.length ? t('{n} jatuh tempo dekat/lewat', { n: crDue.length }) : t('{n} pelanggan', { n: cr.length })}</p></a></div>`;
  }
  if (b.mode === 'bendahara') {
    const ms = db.rows('members').filter(m => m.active !== false), now = ym(new Date());
    const pend = db.rows('reimbursements').filter(r => r.status === 'pending');
    if (!ms.length && !pend.length) return '';
    const paid = ms.filter(m => duesAmount(m) > 0 && duesPaidFor(m, now) >= duesAmount(m)).length;
    const arr = sum(ms, m => sum(duesArrears(m), x => x.left));
    return `<div class="grid today two mt">
      <a class="card today-mini" href="#/dues"><div class="caps">${t('Iuran bulan ini')}</div><div class="v num">${paid}/${ms.length}</div><p>${t('anggota sudah bayar')} · ${t('tunggakan {v}', { v: rpShort(arr) })}</p></a>
      <a class="card today-mini" href="#/reimburse"><div class="caps">${t('Reimburse menunggu')}</div><div class="v num ${pend.length ? 'neg' : ''}">${pend.length}</div><p>${pend.length ? rp(sum(pend, r => r.amount)) : t('Tidak ada pengajuan baru.')}</p></a></div>`;
  }
  return '';
}

async function bepForm() {
  const { openSheet, toast } = await import('../ui.js');
  const b = db.book(), I = bepInfo(b);
  const unf = (v) => Number(String(v).replace(/[^\d]/g, '')) || 0, fm = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
  openSheet({
    title: t('Target harian & titik impas'),
    body: `<form data-f><p class="note" style="margin-top:0">${t('Titik impas = biaya tetap bulanan ÷ margin kontribusi ({m}). Target harian otomatis = titik impas ÷ jumlah hari dalam bulan.', { m: pct(I.cmr) })}</p>
      <label class="field"><span>${t('Biaya tetap per bulan')}</span><input class="input num" name="fixed" inputmode="numeric" value="${fm(I.manualFixed ? I.fixed : '')}" placeholder="${t('otomatis: {v}', { v: rp(I.fixedAuto) })}"></label>
      <p class="note">${t('Otomatis dihitung dari rata-rata 3 bulan pengeluaran sewa, gaji, listrik, air, internet, dan sejenisnya.')}</p>
      <label class="field"><span>${t('Target penjualan harian (opsional)')}</span><input class="input num" name="target" inputmode="numeric" value="${fm(I.manualTarget ? I.target : '')}" placeholder="${t('otomatis: {v}', { v: rp(Math.ceil(I.bepDay / 1000) * 1000) })}"></label>
      <button class="btn primary block mt">${t('Simpan')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]');
      f.querySelectorAll('.num').forEach(i => i.oninput = () => { i.value = fm(unf(i.value)); });
      f.onsubmit = async (e) => { e.preventDefault(); await db.updateBook(b.id, { settings: { ...(db.book().settings || {}), fixed_costs: unf(f.elements.fixed.value) || null, daily_target: unf(f.elements.target.value) || null } }); toast(t('Tersimpan')); close(); };
    },
  });
}
