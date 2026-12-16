// Bendahara: Iuran / uang kas bulanan per anggota, tunggakan, dan pengingat WhatsApp.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty, kpi, avatarColor, initials } from '../ui.js';
import { esc, rp, rpShort, sum, ym, mName, mLong, ymd, pct } from '../util.js';
import { duesAmount, duesPaidFor, duesArrears, duesPeriods, openWA } from '../biz.js';

let year = new Date().getFullYear();
const CAT = 'Iuran Anggota';
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
const fmtIn = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
const pLabel = (p) => { const [y, m] = p.split('-').map(Number); return `${mLong(m - 1)} ${y}`; };

export function render() {
  const b = db.book(), s = b.settings || {};
  const members = db.rows('members').slice().sort((a, c) => String(a.name).localeCompare(String(c.name)));
  const active = members.filter(m => m.active !== false);
  const amt = Number(s.dues_amount) || 0;
  const now = ym(new Date());
  const paidNow = active.filter(m => duesPaidFor(m, now) >= duesAmount(m) && duesAmount(m) > 0);
  const collectedNow = sum(active, m => duesPaidFor(m, now));
  const arrears = active.map(m => ({ m, a: duesArrears(m) })).filter(x => x.a.length);
  const totalArrears = sum(arrears, x => sum(x.a, y => y.left));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const collectedYear = sum(members, m => sum(months, p => duesPaidFor(m, p)));
  if (!amt) return `<div class="page-h"><h1>${t('Iuran Kas')}</h1></div>
    <section class="card">${empty('coins', t('Atur iuran dulu'), t('Tentukan nominal iuran bulanan, lalu tambahkan anggota. Moneva akan menghitung tunggakan setiap bulan.'), `<button class="btn primary" data-setup>${t('Atur iuran')}</button>`)}</section>`;
  return `<div class="page-h"><div><h1>${t('Iuran Kas')}</h1><div class="note">${t('Iuran {v} per bulan · ketuk kotak bulan untuk mencatat pembayaran', { v: rp(amt) })}</div></div>
    <div class="r"><button class="btn" data-setup>${icon('settings', 16)} ${t('Atur iuran')}</button><button class="btn primary" data-addm>${icon('plus', 17)} ${t('Anggota')}</button></div></div>
  <div class="grid g4">${kpi('people', t('Lunas bulan ini'), `${paidNow.length}/${active.length}`, pct(active.length ? paidNow.length / active.length : 0) + ' ' + t('anggota'))}
    ${kpi('coins', t('Terkumpul {m}', { m: mLong(new Date().getMonth()) }), rpShort(collectedNow), t('target {v}', { v: rpShort(sum(active, m => duesAmount(m))) }))}
    ${kpi('bell', t('Total tunggakan'), rpShort(totalArrears), t('{n} anggota menunggak', { n: arrears.length }))}
    ${kpi('register', t('Terkumpul {y}', { y: year }), rpShort(collectedYear), t('semua anggota'))}</div>
  ${arrears.length ? `<section class="card mt"><div class="card-h"><div><div class="t">${t('Perlu diingatkan')}</div><div class="s">${t('Ketuk WhatsApp untuk mengirim pengingat yang sudah berisi rincian tunggakan.')}</div></div></div>
    <div class="remind-list">${arrears.sort((a, c) => c.a.length - a.a.length).slice(0, 12).map(({ m, a }) => `<div class="remind"><span class="av" style="background:${avatarColor(m.name)}">${esc(initials(m.name))}</span><div class="mid"><b>${esc(m.name)}</b><small>${a.length} ${t('bulan')} · ${rp(sum(a, x => x.left))}</small></div>
      <button class="btn sm" data-wa="${m.id}">${icon('bell', 14)} WhatsApp</button><button class="btn sm primary" data-payall="${m.id}">${t('Catat')}</button></div>`).join('')}</div></section>` : ''}
  <section class="card mt"><div class="card-h"><div><div class="t">${t('Rekap Iuran {y}', { y: year })}</div><div class="s">${t('✓ lunas · angka = dibayar sebagian · ! belum bayar')}</div></div>
    <div class="r"><div class="pill"><button data-y="-1" aria-label="${t('Tahun sebelumnya')}">${icon('chevronL', 15)}</button><button class="on" style="pointer-events:none">${year}</button><button data-y="1" aria-label="${t('Tahun berikutnya')}">${icon('chevronR', 15)}</button></div></div></div>
    ${members.length ? `<div class="table-wrap"><table class="tbl dues"><thead><tr><th class="stick">${t('Anggota')}</th>${months.map((p, i) => `<th class="c">${mName(i)}</th>`).join('')}<th class="n">${t('Tunggakan')}</th></tr></thead><tbody>
    ${members.map(m => { const due = new Set(duesPeriods(m)); const ar = duesArrears(m); return `<tr class="${m.active === false ? 'off' : ''}"><td class="stick"><button class="linklike" data-editm="${m.id}">${esc(m.name)}</button>${m.dues ? `<small class="note"> · ${rpShort(m.dues)}</small>` : ''}</td>
      ${months.map(p => { const paid = duesPaidFor(m, p), need = duesAmount(m); const st = paid >= need && need > 0 ? 'ok' : paid > 0 ? 'part' : due.has(p) && m.active !== false ? 'due' : 'na';
        return `<td class="c"><button class="dcell ${st}" data-cell="${m.id}|${p}" title="${esc(pLabel(p))}: ${rp(paid)}">${st === 'ok' ? '✓' : st === 'part' ? rpShort(paid).replace('Rp ', '') : st === 'due' ? '!' : '·'}</button></td>`; }).join('')}
      <td class="n ${ar.length ? 'neg' : ''}">${ar.length ? rp(sum(ar, x => x.left)) : '—'}</td></tr>`; }).join('')}
    </tbody></table></div>` : empty('people', t('Belum ada anggota'), t('Tambahkan anggota satu per satu atau tempel daftar nama sekaligus.'), `<button class="btn primary" data-addm>${t('Tambah anggota')}</button>`)}</section>`;
}

export function mount(el) {
  const rer = () => { el.innerHTML = render(); mount(el); };
  el.querySelectorAll('[data-setup]').forEach(x => x.onclick = setupForm);
  el.querySelectorAll('[data-addm]').forEach(x => x.onclick = () => memberForm());
  el.querySelectorAll('[data-editm]').forEach(x => x.onclick = () => memberForm(db.byId('members', x.dataset.editm)));
  el.querySelectorAll('[data-y]').forEach(x => x.onclick = () => { year += Number(x.dataset.y); rer(); });
  el.querySelectorAll('[data-wa]').forEach(x => x.onclick = () => remind(db.byId('members', x.dataset.wa)));
  el.querySelectorAll('[data-payall]').forEach(x => x.onclick = () => payForm(db.byId('members', x.dataset.payall)));
  el.querySelectorAll('[data-cell]').forEach(x => x.onclick = () => { const [id, p] = x.dataset.cell.split('|'); payForm(db.byId('members', id), p); });
}

function remind(m) {
  const b = db.book(), a = duesArrears(m);
  const org = b.settings?.org_name || b.name;
  const msg = t('Halo {n} 👋 Pengingat iuran kas {o}: {l} belum tercatat, total {v}. Terima kasih 🙏', { n: m.name, o: org, l: a.map(x => pLabel(x.period)).join(', '), v: rp(sum(a, x => x.left)) });
  openWA(m.phone, msg);
}

function payForm(m, period) {
  const b = db.book(), ws = db.cashWallets(), amt = duesAmount(m);
  const ar = duesArrears(m).map(x => x.period);
  const options = [...new Set([...ar, ...(period ? [period] : []), ym(new Date())])].sort();
  const already = period ? duesPayments(m, period) : [];
  openSheet({
    title: t('Iuran {n}', { n: m.name }),
    body: `<form data-f>
      ${already.length ? `<div class="paid-box">${already.map(x => `<div class="row"><span class="grow">${t('Dibayar')} ${rp(x.amount)} · ${new Date(x.date).toLocaleDateString()}</span><button type="button" class="btn sm ghost" data-undo="${x.id}">${t('Batalkan')}</button></div>`).join('')}</div>` : ''}
      <div class="caps mt">${t('Bulan yang dibayar')}</div>
      <div class="chips mt">${options.map(p => `<label class="chip soft"><input type="checkbox" name="p" value="${p}" ${(period && duesPaidFor(m, period) < amt ? p === period : ar.includes(p)) && duesPaidFor(m, p) < amt ? 'checked' : ''}> ${esc(pLabel(p))}${duesPaidFor(m, p) ? ` (${rpShort(duesPaidFor(m, p))})` : ''}</label>`).join('')}</div>
      <div class="cols-2 mt"><label class="field"><span>${t('Per bulan')}</span><input class="input num" name="amount" inputmode="numeric" value="${fmtIn(amt)}"></label>
      <label class="field"><span>${t('Masuk ke')}</span><select class="input" name="wallet">${ws.map(w => `<option value="${w.id}" ${w.id === b.settings?.dues_wallet ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label></div>
      <label class="field"><span>${t('Tanggal bayar')}</span><input class="input" type="date" name="date" value="${ymd(new Date())}"></label>
      <p class="note" data-sum></p>
      <button class="btn primary block">${t('Catat pembayaran')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      const upd = () => { const n = [...f.querySelectorAll('[name=p]:checked')].length; el.querySelector('[data-sum]').textContent = n ? t('Total {v} untuk {n} bulan', { v: rp(n * unfmt(E.amount.value)), n }) : ''; };
      E.amount.oninput = () => { E.amount.value = fmtIn(unfmt(E.amount.value)); upd(); };
      f.querySelectorAll('[name=p]').forEach(x => x.onchange = upd); upd();
      el.querySelectorAll('[data-undo]').forEach(x => x.onclick = async () => { if (await confirmDialog(t('Batalkan pembayaran ini?'), { ok: t('Batalkan'), danger: true })) { await db.remove('transactions', x.dataset.undo); close(); } });
      f.onsubmit = async (e) => {
        e.preventDefault();
        const ps = [...f.querySelectorAll('[name=p]:checked')].map(x => x.value); const per = unfmt(E.amount.value);
        if (!ps.length || !per) { toast(t('Pilih bulan dan nominal.'), 'err'); return; }
        const date = new Date(E.date.value + 'T' + new Date().toTimeString().slice(0, 5)).toISOString();
        await db.addMany('transactions', ps.map(p => ({ type: 'income', amount: per, wallet_id: E.wallet.value, category: CAT, channel: t('Anggota'), date, source: 'manual', link: 'member:' + m.id, period: p, customer: m.name, note: t('Iuran {n} · {p}', { n: m.name, p: pLabel(p) }) })));
        toast(t('Iuran {n} tercatat ({k} bulan)', { n: m.name, k: ps.length })); close();
      };
    },
  });
}
const duesPayments = (m, p) => db.rows('transactions').filter(x => x.link === 'member:' + m.id && x.period === p);

function setupForm() {
  const b = db.book(), s = b.settings || {}, ws = db.cashWallets();
  openSheet({
    title: t('Atur iuran'),
    body: `<form data-f><div class="cols-2"><label class="field"><span>${t('Nominal per bulan')}</span><input class="input num" name="amount" inputmode="numeric" value="${fmtIn(s.dues_amount)}" required></label>
      <label class="field"><span>${t('Mulai ditagih')}</span><input class="input" type="month" name="start" value="${esc(s.dues_start || ym(new Date()))}"></label></div>
      <label class="field"><span>${t('Kas penampung iuran')}</span><select class="input" name="wallet">${ws.map(w => `<option value="${w.id}" ${w.id === s.dues_wallet ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
      <p class="note">${t('Anggota bisa diberi nominal khusus (mis. pengurus atau anggota baru) dari halaman anggota.')}</p>
      <button class="btn primary block">${t('Simpan')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      E.amount.oninput = () => { E.amount.value = fmtIn(unfmt(E.amount.value)); };
      f.onsubmit = async (e) => { e.preventDefault(); await db.updateBook(b.id, { settings: { ...(db.book().settings || {}), dues_amount: unfmt(E.amount.value), dues_start: E.start.value, dues_wallet: E.wallet.value } }); toast(t('Tersimpan')); close(); };
    },
  });
}

function memberForm(m) {
  const isNew = !m, b = db.book();
  m = m || { name: '', phone: '', dues: null, since: b.settings?.dues_start || ym(new Date()), active: true, note: '' };
  openSheet({
    title: isNew ? t('Tambah anggota') : t('Ubah anggota'),
    body: `<form data-f>${isNew ? `<div class="tabs sm" style="margin-bottom:12px"><button type="button" class="on" data-mode="one">${t('Satu anggota')}</button><button type="button" data-mode="bulk">${t('Tempel daftar')}</button></div>` : ''}
      <div data-one><div class="cols-2"><label class="field"><span>${t('Nama')}</span><input class="input" name="name" value="${esc(m.name)}"></label>
      <label class="field"><span>${t('No. WhatsApp')}</span><input class="input" name="phone" inputmode="tel" value="${esc(m.phone || '')}" placeholder="08…"></label></div></div>
      <div data-bulk class="hidden"><label class="field"><span>${t('Satu anggota per baris, format: Nama, 08xx')}</span><textarea class="input" name="bulk" rows="7" placeholder="Rani Putri, 081234567890&#10;Bagas Pratama"></textarea></label></div>
      <div class="cols-2"><label class="field"><span>${t('Nominal khusus (opsional)')}</span><input class="input num" name="dues" inputmode="numeric" value="${fmtIn(m.dues)}" placeholder="${rp(b.settings?.dues_amount || 0)}"></label>
      <label class="field"><span>${t('Mulai ditagih')}</span><input class="input" type="month" name="since" value="${esc(m.since || '')}"></label></div>
      ${!isNew ? `<label class="check"><input type="checkbox" name="active" ${m.active !== false ? 'checked' : ''}> ${t('Masih aktif (ditagih iuran)')}</label>` : ''}
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements; let mode = 'one';
      E.dues.oninput = () => { E.dues.value = fmtIn(unfmt(E.dues.value)); };
      el.querySelectorAll('[data-mode]').forEach(x => x.onclick = () => { mode = x.dataset.mode; el.querySelectorAll('[data-mode]').forEach(y => y.classList.toggle('on', y === x)); el.querySelector('[data-one]').classList.toggle('hidden', mode !== 'one'); el.querySelector('[data-bulk]').classList.toggle('hidden', mode !== 'bulk'); });
      f.onsubmit = async (e) => {
        e.preventDefault();
        const base = { dues: unfmt(E.dues.value) || null, since: E.since.value || null, note: '' };
        if (mode === 'bulk') {
          const list = E.bulk.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [n, ...rest] = l.split(/[,;\t]/); return { ...base, name: n.trim(), phone: rest.join('').trim(), active: true }; }).filter(x => x.name);
          if (!list.length) return; await db.addMany('members', list); toast(t('{n} anggota ditambahkan', { n: list.length })); close(); return;
        }
        if (!E.name.value.trim()) { toast(t('Isi nama anggota.'), 'err'); return; }
        const row = { ...base, name: E.name.value.trim(), phone: E.phone.value.trim(), active: isNew ? true : E.active.checked };
        if (isNew) await db.add('members', row); else await db.update('members', m.id, row);
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(t('Hapus anggota ini? Riwayat pembayarannya tetap ada di buku kas.'), { ok: t('Hapus'), danger: true })) { await db.remove('members', m.id); close(); } });
    },
  });
}
