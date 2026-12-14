// Kalender finansial: tagihan, cicilan, utang/piutang, pengingat menabung, dan transaksi harian.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty } from '../ui.js';
import { esc, rp, rpShort, fmtDate, ymd, toDate, sum, mLong, dName, addDays, startOfDay, daysBetween } from '../util.js';
import { billOccurrences, isPaid, upcomingBills, txs } from '../analytics.js';

const KIND = { bill: ['Tagihan', 'var(--c1)'], installment: ['Cicilan', 'var(--c5)'], debt: ['Utang', 'var(--c3)'], receivable: ['Piutang', 'var(--c4)'] };
const S = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: ymd(new Date()) };
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;

export function render() {
  const first = new Date(S.y, S.m, 1), last = new Date(S.y, S.m + 1, 0);
  const start = addDays(first, -((first.getDay() + 6) % 7)); // mulai Senin
  const end = addDays(last, 6 - ((last.getDay() + 6) % 7));
  const bills = db.rows('bills');
  const occ = {};
  for (const b of bills) for (const d of billOccurrences(b, start, end)) (occ[ymd(d)] ||= []).push({ b, d });
  const goalRem = {};
  for (const g of db.rows('goals').filter(g => !g.done && g.remind && g.remind !== 'none')) {
    for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
      if ((g.remind === 'weekly' && d.getDay() === (g.remind_day ?? 5) % 7) || (g.remind === 'monthly' && d.getDate() === (g.remind_day || 1))) (goalRem[ymd(d)] ||= []).push(g);
    }
  }
  const spend = {};
  for (const x of txs()) if (x.type === 'expense') { const k = x.date.slice(0, 10); spend[k] = (spend[k] || 0) + x.amount; }
  const today = ymd(new Date());
  const cells = [];
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    const k = ymd(d);
    cells.push(`<button class="d ${d.getMonth() !== S.m ? 'out' : ''} ${k === today ? 'today' : ''} ${k === S.sel ? 'sel' : ''}" data-d="${k}"><b>${d.getDate()}</b>
      ${spend[k] ? `<span class="amt num">−${rpShort(spend[k], true)}</span>` : ''}
      <span class="dots">${(occ[k] || []).map(o => `<i style="background:${isPaid(o.b, o.d) ? 'var(--muted)' : KIND[o.b.kind]?.[1]}"></i>`).join('')}${(goalRem[k] || []).map(() => '<i style="background:var(--gold)"></i>').join('')}</span></button>`);
  }
  const selD = toDate(S.sel + 'T00:00');
  const dayBills = (occ[S.sel] || []);
  const dayTx = txs().filter(x => x.date.slice(0, 10) === S.sel).sort((a, c) => toDate(a.date) - toDate(c.date));
  const up = upcomingBills(30);
  const monthDue = sum(Object.entries(occ).filter(([k]) => k.slice(0, 7) === `${S.y}-${String(S.m + 1).padStart(2, '0')}`).flatMap(([, l]) => l).filter(o => o.b.kind !== 'receivable'), o => o.b.amount);
  return `<div class="page-h"><h1>${t('Kalender Finansial')}</h1><div class="r"><button class="btn primary" data-new>${icon('plus', 17)} ${t('Tagihan / pengingat')}</button></div></div>
  <div class="grid g-wide">
    <section class="card">
      <div class="row mb"><button class="icon-btn" data-nav="-1" aria-label="${t('Bulan sebelumnya')}">${icon('chevronL', 18)}</button><h2 class="display grow" style="margin:0;text-align:center;font-size:28px">${mLong(S.m)} ${S.y}</h2><button class="icon-btn" data-nav="1" aria-label="${t('Bulan berikutnya')}">${icon('chevronR', 18)}</button></div>
      <div class="cal">${[1, 2, 3, 4, 5, 6, 0].map(i => `<div class="dow">${dName(i)}</div>`).join('')}${cells.join('')}</div>
      <div class="legend-row mt">${Object.values(KIND).map(([l, c]) => `<span><i style="background:${c}"></i>${t(l)}</span>`).join('')}<span><i style="background:var(--gold)"></i>${t('Pengingat menabung')}</span><span>${t('Kewajiban bulan ini')}: <b>${rp(monthDue)}</b></span></div>
    </section>
    <div class="stack">
      <section class="card"><div class="card-h"><div><div class="t">${fmtDate(selD)}</div><div class="s">${t('Agenda & transaksi hari ini')}</div></div></div>
        ${dayBills.length ? `<div class="list">${dayBills.map(({ b, d }) => billRow(b, d)).join('')}</div>` : ''}
        ${(goalRem[S.sel] || []).map(g => `<div class="li"><span class="av" style="background:var(--gold)">${icon('target', 18)}</span><span class="mid"><b>${t('Menabung untuk {g}', { g: esc(g.name) })}</b><small>${t('Pengingat rutin')}</small></span><a class="btn sm" href="#/goals">${t('Setor')}</a></div>`).join('')}
        ${dayTx.length ? `<div class="caps mt">${t('Transaksi')}</div><div class="list">${dayTx.map(x => `<div class="li"><span class="mid"><b>${esc(x.note || x.merchant || t(x.category))}</b><small>${esc(t(x.category))}</small></span><span class="amt num ${x.type === 'income' ? 'pos' : ''}">${x.type === 'income' ? '+' : x.type === 'expense' ? '−' : ''}${rp(x.amount)}</span></div>`).join('')}</div>` : ''}
        ${!dayBills.length && !dayTx.length && !(goalRem[S.sel] || []).length ? `<p class="muted">${t('Tidak ada agenda.')}</p>` : ''}
      </section>
      <section class="card"><div class="card-h"><div><div class="t">${t('Jatuh tempo 30 hari')}</div><div class="s">${t('Notifikasi dikirim sesuai jarak pengingat tiap tagihan')}</div></div></div>
        ${up.length ? `<div class="list">${up.slice(0, 10).map(x => billRow(x.bill, x.date, true)).join('')}</div>` : empty('calendar', t('Aman'), t('Tidak ada tagihan dalam 30 hari.'))}</section>
    </div>
  </div>`;
}

function billRow(b, d, showDate = false) {
  const paid = isPaid(b, d), days = daysBetween(new Date(), d);
  const [kl, col] = KIND[b.kind] || KIND.bill;
  return `<div class="li"><span class="av" style="background:${paid ? 'var(--muted)' : col}">${icon(b.kind === 'receivable' ? 'download' : 'calendar', 18)}</span>
    <span class="mid click" data-edit="${b.id}" style="cursor:pointer"><b>${esc(b.title)}</b><small>${t(kl)}${b.counterpart ? ' · ' + esc(b.counterpart) : ''}${showDate ? ' · ' + fmtDate(d) : ''} · ${paid ? t('lunas') : days < 0 ? t('terlambat {n} hari', { n: -days }) : days === 0 ? t('hari ini') : t('{n} hari lagi', { n: days })}${b.repeat !== 'none' ? ' · ' + t({ weekly: 'mingguan', monthly: 'bulanan', yearly: 'tahunan' }[b.repeat] || '') : ''}</small></span>
    <span class="amt num">${rp(b.amount)}${!paid ? `<small><button class="btn sm" data-pay="${b.id}|${ymd(d)}" style="margin-top:4px">${b.kind === 'receivable' ? t('Diterima') : t('Bayar')}</button></small>` : `<small><span class="badge need">${icon('check', 11)} ${t('Lunas')}</span></small>`}</span></div>`;
}

export function mount(el) {
  const rer = async () => { el.innerHTML = render(); mount(el); };
  el.querySelectorAll('[data-nav]').forEach(x => x.onclick = () => { S.m += Number(x.dataset.nav); if (S.m < 0) { S.m = 11; S.y--; } if (S.m > 11) { S.m = 0; S.y++; } rer(); });
  el.querySelectorAll('[data-d]').forEach(x => x.onclick = () => { S.sel = x.dataset.d; rer(); });
  el.querySelector('[data-new]').onclick = () => billForm(null, S.sel);
  el.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => billForm(db.byId('bills', x.dataset.edit)));
  el.querySelectorAll('[data-pay]').forEach(x => x.onclick = async () => {
    const [id, d] = x.dataset.pay.split('|'); const b = db.byId('bills', id);
    const rec = b.kind === 'receivable';
    if (!(await confirmDialog(rec ? t('Tandai {s} sudah diterima {v} dan catat sebagai pemasukan?', { s: b.title, v: rp(b.amount) }) : t('Tandai {s} lunas {v} dan catat sebagai pengeluaran?', { s: b.title, v: rp(b.amount) }), { ok: t('Ya, catat') }))) return;
    const book = db.book();
    const cat = rec ? (book.mode === 'personal' ? 'Lainnya' : book.mode === 'umkm' ? 'Pendapatan Lain' : 'Lainnya') : (book.mode === 'personal' ? (b.kind === 'installment' ? 'Tagihan & Utilitas' : 'Tagihan & Utilitas') : book.mode === 'umkm' ? 'Lainnya' : 'Lainnya');
    await db.add('transactions', { type: rec ? 'income' : 'expense', amount: b.amount, wallet_id: b.wallet_id || db.rows('wallets')[0]?.id, category: cat, kind: book.mode === 'personal' && !rec ? 'need' : null, date: new Date().toISOString(), note: b.title, merchant: b.counterpart || '', source: 'manual' });
    await db.update('bills', id, { paid: [...(b.paid || []), d] });
    toast(rec ? t('Piutang diterima & dicatat') : t('Tagihan lunas & dicatat'));
  });
}

function billForm(b, date) {
  const isNew = !b;
  b = b || { title: '', amount: 0, due_date: date || ymd(new Date()), repeat: 'monthly', kind: 'bill', counterpart: '', remind_days: 3, wallet_id: db.rows('wallets')[0]?.id };
  openSheet({
    title: isNew ? t('Tagihan / pengingat baru') : t('Ubah tagihan'),
    body: `<form data-f>
      <div class="seg mb">${Object.entries(KIND).map(([k, [l]]) => `<button type="button" class="${b.kind === k ? 'on' : ''}" data-k="${k}">${t(l)}</button>`).join('')}</div>
      <label class="field"><span>${t('Judul')}</span><input class="input" name="title" required value="${esc(b.title)}" placeholder="${t('mis. Listrik, Cicilan motor, Pinjaman ke Rani')}" autofocus></label>
      <div class="cols-2"><label class="field"><span>${t('Nominal')}</span><input class="input num" name="amount" inputmode="numeric" value="${b.amount ? b.amount.toLocaleString('id-ID') : ''}" required></label>
        <label class="field"><span>${t('Jatuh tempo')}</span><input class="input" type="date" name="due_date" value="${ymd(b.due_date)}" required></label></div>
      <div class="cols-2"><label class="field"><span>${t('Berulang')}</span><select class="input" name="repeat">${[['none', t('Sekali')], ['weekly', t('Mingguan')], ['monthly', t('Bulanan')], ['yearly', t('Tahunan')]].map(([k, l]) => `<option value="${k}" ${k === b.repeat ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field"><span>${t('Ingatkan H-')}</span><input class="input" type="number" min="0" max="30" name="remind_days" value="${b.remind_days ?? 3}"></label></div>
      <div class="cols-2"><label class="field"><span>${t('Pihak terkait')}</span><input class="input" name="counterpart" value="${esc(b.counterpart || '')}"></label>
        <label class="field"><span>${t('Dompet')}</span><select class="input" name="wallet_id">${db.rows('wallets').filter(w => !w.archived).map(w => `<option value="${w.id}" ${w.id === b.wallet_id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label></div>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      let kind = b.kind;
      el.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { kind = x.dataset.k; el.querySelectorAll('[data-k]').forEach(y => y.classList.toggle('on', y === x)); });
      const a = el.querySelector('[name=amount]'); a.oninput = () => { a.value = unfmt(a.value) ? unfmt(a.value).toLocaleString('id-ID') : ''; };
      el.querySelector('[data-f]').onsubmit = async (e) => {
        e.preventDefault(); const E = e.target.elements;
        const row = { title: E.title.value.trim(), amount: unfmt(E.amount.value), due_date: E.due_date.value, repeat: E.repeat.value, kind, counterpart: E.counterpart.value.trim(), remind_days: Number(E.remind_days.value) || 0, wallet_id: E.wallet_id.value || null, paid: b.paid || [] };
        if (isNew) await db.add('bills', row); else await db.update('bills', b.id, row);
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(t('Hapus tagihan ini?'), { ok: t('Hapus'), danger: true })) { await db.remove('bills', b.id); close(); } });
    },
  });
}
