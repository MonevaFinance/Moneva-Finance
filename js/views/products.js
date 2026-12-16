// UMKM: Kasir cepat + katalog produk/menu/layanan dengan HPP, margin, stok & safety stock.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty, avatarColor } from '../ui.js';
import { esc, rp, pct, sum, num, toDate, addDays, ymd } from '../util.js';
import { UMKM, PAY_METHODS } from '../personas.js';
import { txs, isSale } from '../analytics.js';
import { stockStatus, stockOf, applyStock, suggestMin, daysLeft, dailySold, receivableWallet } from '../biz.js';
import { openNota } from '../nota.js';

let cart = {};
let pos = { channel: null, method: 'Tunai', session: null, customer: '', phone: '', due: '', cat: 'all' };
let lastSale = null; // { txId, creditId }
let onlyLow = false;
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
const fmtIn = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
const KASBON = 'Kasbon';
const STATUS = { ok: ['need', 'Aman'], low: ['want', 'Menipis'], out: ['red', 'Habis'] };
const stockBadge = (p) => { const s = stockStatus(p); if (s === 'off') return ''; const [cls, l] = STATUS[s]; return `<span class="badge ${cls}">${t(l)} · ${num(stockOf(p))}${p.unit ? ' ' + esc(p.unit) : ''}</span>`; };

export function render() {
  const b = db.book();
  const S = UMKM[b.sector] || UMKM.fnb;
  pos.channel ||= S.channels[0];
  const h = new Date().getHours();
  pos.session ||= h < 11 ? S.sessions[0] : h < 16 ? S.sessions[1] : S.sessions[2];
  const prods = db.rows('products').filter(p => !p.archived);
  const cats = [...new Set(prods.map(p => p.category))];
  const shown = prods.filter(p => pos.cat === 'all' || p.category === pos.cat);
  const lines = Object.entries(cart).map(([id, q]) => ({ p: db.byId('products', id), q })).filter(x => x.p && x.q > 0);
  const total = sum(lines, x => x.q * x.p.price);
  const sold = {}; const since = addDays(new Date(), -30);
  for (const x of txs().filter(x => isSale(x) && toDate(x.date) > since)) for (const i of x.items || []) { const k = i.pid || i.name; sold[k] = (sold[k] || 0) + i.qty; }
  const tracked = prods.filter(p => p.track_stock);
  const lowN = tracked.filter(p => stockStatus(p) !== 'ok').length;
  const table = prods.filter(p => !onlyLow || ['low', 'out'].includes(stockStatus(p)));
  const last = lastSale && db.byId('transactions', lastSale.txId);
  const isKasbon = pos.method === KASBON;
  return `<div class="page-h"><h1>${t('Kasir Cepat')}</h1><div class="r"><button class="btn" data-new>${icon('plus', 17)} ${t(S.productLabel)}</button></div></div>
  <div class="grid g-wide">
    <section class="card">
      <div class="chips mb"><button class="chip soft ${pos.cat === 'all' ? 'on' : ''}" data-cat="all">${t('Semua')}</button>${cats.map(c => `<button class="chip soft ${pos.cat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(t(c))}</button>`).join('')}</div>
      ${shown.length ? `<div class="pos-grid">${shown.map(p => { const st = stockStatus(p); return `<button class="card flat pos-tile ${cart[p.id] ? 'on' : ''} ${st === 'out' ? 'out' : ''}" data-add="${p.id}">
        <span class="av" style="background:${avatarColor(p.category)}">${esc(p.name[0])}</span>
        <b>${esc(p.name)}</b><span class="num note">${rp(p.price)}</span>
        ${st !== 'off' ? `<span class="pos-stock ${st}">${t('stok')} ${num(stockOf(p))}</span>` : ''}
        ${cart[p.id] ? `<span class="badge ai pos-q">×${cart[p.id]}</span>` : ''}</button>`; }).join('')}</div>`
        : empty('box', t('Katalog masih kosong'), t('Tambahkan {p} beserta harga jual & HPP.', { p: t(S.productLabel).toLowerCase() }), `<button class="btn primary" data-new>${t('Tambah')}</button>`)}
    </section>
    <section class="card" style="align-self:start;position:sticky;top:12px">
      <div class="card-h"><div><div class="t">${t('Pesanan')}</div><div class="s">${lines.length ? t('{n} item', { n: sum(lines, x => x.q) }) : t('Ketuk produk untuk menambah')}</div></div></div>
      ${lines.length ? `<div class="list">${lines.map(({ p, q }) => `<div class="li"><span class="mid"><b>${esc(p.name)}</b><small class="num">${rp(p.price)}${p.track_stock && q > stockOf(p) ? ` · <span class="neg">${t('melebihi stok ({n})', { n: num(stockOf(p)) })}</span>` : ''}</small></span>
        <div class="row" style="gap:4px"><button class="btn sm" data-dec="${p.id}">−</button><b class="num" style="min-width:22px;text-align:center">${q}</b><button class="btn sm" data-inc="${p.id}">+</button></div><span class="amt num" style="min-width:86px">${rp(q * p.price)}</span></div>`).join('')}</div>` : ''}
      <div class="cols-2 mt"><label class="field"><span>${t('Channel')}</span><select class="input" data-pos="channel">${S.channels.map(c => `<option ${c === pos.channel ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('Bayar')}</span><select class="input" data-pos="method" data-rerender>${[...PAY_METHODS, KASBON].map(c => `<option value="${esc(c)}" ${c === pos.method ? 'selected' : ''}>${c === KASBON ? t('Kasbon (bayar nanti)') : esc(c)}</option>`).join('')}</select></label></div>
      <div class="cols-2"><label class="field"><span>${t(S.sessionLabel)}</span><select class="input" data-pos="session">${S.sessions.map(c => `<option value="${esc(c)}" ${c === pos.session ? 'selected' : ''}>${esc(t(c))}</option>`).join('')}</select></label>
        <label class="field"><span>${t('Pelanggan')}${isKasbon ? ' *' : ''}</span><input class="input" data-pos="customer" value="${esc(pos.customer)}" placeholder="${isKasbon ? t('wajib untuk kasbon') : t('opsional')}"></label></div>
      ${isKasbon ? `<div class="cols-2"><label class="field"><span>${t('No. WhatsApp')}</span><input class="input" data-pos="phone" inputmode="tel" value="${esc(pos.phone)}" placeholder="08…"></label>
        <label class="field"><span>${t('Jatuh tempo')}</span><input class="input" type="date" data-pos="due" value="${esc(pos.due || ymd(addDays(new Date(), 7)))}"></label></div>` : ''}
      <div class="row" style="margin:6px 0 12px"><span class="grow caps">${t('Total')}</span><span class="display num" style="font-size:30px">${rp(total)}</span></div>
      <div class="row"><button class="btn" data-clear ${lines.length ? '' : 'disabled'}>${t('Kosongkan')}</button><button class="btn primary grow" data-checkout ${lines.length ? '' : 'disabled'}>${icon('check', 18)} ${isKasbon ? t('Simpan sebagai kasbon') : t('Simpan penjualan')}</button></div>
      ${last ? `<div class="last-sale"><span>${icon('check', 15)} ${t('Terakhir')}: <b class="num">${rp(last.amount)}</b>${last.customer ? ' · ' + esc(last.customer) : ''}</span><button class="btn sm" data-nota>${icon('receipt', 15)} ${t('Kirim nota')}</button></div>` : ''}
    </section>
  </div>
  <div class="section-t"><h2>${t('Katalog {p}', { p: t(S.productLabel) })}</h2>
    ${tracked.length ? `<div class="r"><button class="chip soft ${onlyLow ? 'on' : ''}" data-low>${icon('bell', 14)} ${t('Perlu restock')} (${lowN})</button></div>` : ''}</div>
  <div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>${t(S.productLabel)}</th><th>${t('Kategori')}</th><th class="n">${t('Harga jual')}</th><th class="n">HPP</th><th class="n">${t('Margin')}</th><th class="n">${t('Terjual 30 hari')}</th><th>${t('Stok')}</th><th></th></tr></thead><tbody>
    ${table.map(p => { const dl = p.track_stock ? daysLeft(p) : null; return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(t(p.category))}</td><td class="n">${rp(p.price)}</td><td class="n">${rp(p.cost)}</td><td class="n ${p.price && (p.price - p.cost) / p.price < 0.4 ? 'neg' : ''}">${pct(p.price ? (p.price - p.cost) / p.price : 0)}</td><td class="n">${num(sold[p.id] || sold[p.name] || 0)}</td>
      <td>${p.track_stock ? `${stockBadge(p)}${dl != null ? `<div class="note" style="font-size:11px">${t('cukup ±{n} hari', { n: dl })}${p.min_stock ? ' · ' + t('min {n}', { n: num(p.min_stock) }) : ''}</div>` : ''}` : `<span class="note">—</span>`}</td>
      <td class="row" style="gap:4px;justify-content:flex-end">${p.track_stock ? `<button class="btn sm" data-restock="${p.id}">${icon('plus', 14)} ${t('Restock')}</button>` : ''}<button class="btn sm ghost" data-edit="${p.id}" aria-label="${t('Ubah')}">${icon('edit', 14)}</button></td></tr>`; }).join('') || `<tr><td colspan="8" class="note center">${t('Semua stok aman.')}</td></tr>`}
  </tbody></table></div></div>`;
}

export function mount(el) {
  const rer = () => { const y = scrollY; el.innerHTML = render(); mount(el); scrollTo(0, y); };
  el.querySelectorAll('[data-cat]').forEach(x => x.onclick = () => { pos.cat = x.dataset.cat; rer(); });
  el.querySelectorAll('[data-add],[data-inc]').forEach(x => x.onclick = () => { const id = x.dataset.add || x.dataset.inc; cart[id] = (cart[id] || 0) + 1; rer(); });
  el.querySelectorAll('[data-dec]').forEach(x => x.onclick = () => { const id = x.dataset.dec; cart[id] = Math.max(0, (cart[id] || 0) - 1); if (!cart[id]) delete cart[id]; rer(); });
  el.querySelectorAll('[data-pos]').forEach(x => x.onchange = () => { pos[x.dataset.pos] = x.value; if (x.hasAttribute('data-rerender')) rer(); });
  el.querySelectorAll('input[data-pos]').forEach(x => x.oninput = () => { pos[x.dataset.pos] = x.value; });
  el.querySelector('[data-clear]')?.addEventListener('click', () => { cart = {}; rer(); });
  el.querySelectorAll('[data-new]').forEach(x => x.onclick = () => productForm());
  el.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => productForm(db.byId('products', x.dataset.edit)));
  el.querySelectorAll('[data-restock]').forEach(x => x.onclick = () => restockForm(db.byId('products', x.dataset.restock)));
  el.querySelector('[data-low]')?.addEventListener('click', () => { onlyLow = !onlyLow; rer(); });
  el.querySelector('[data-nota]')?.addEventListener('click', () => {
    const tx = db.byId('transactions', lastSale.txId); if (!tx) return;
    const c = lastSale.creditId && db.byId('credits', lastSale.creditId);
    openNota(tx, { credit: c ? { ...c, paid: 0 } : null, phone: c?.phone || '' });
  });
  el.querySelector('[data-checkout]')?.addEventListener('click', async () => {
    const isKasbon = pos.method === KASBON;
    if (isKasbon && !pos.customer.trim()) { toast(t('Isi nama pelanggan untuk kasbon.'), 'err'); el.querySelector('[data-pos="customer"]')?.focus(); return; }
    const items = Object.entries(cart).map(([id, q]) => { const p = db.byId('products', id); return { pid: p.id, name: p.name, category: p.category, qty: q, price: p.price, cost: p.cost }; });
    const amount = sum(items, i => i.qty * i.price);
    const ws = db.cashWallets();
    let wallet = pos.method === 'Tunai' ? ws.find(w => w.kind === 'cash') : pos.method === 'Transfer Bank' ? ws.find(w => w.kind === 'bank') : ws.find(w => w.kind === 'ewallet');
    if (isKasbon) wallet = await receivableWallet();
    const tx = await db.add('transactions', { type: 'income', amount, category: 'Penjualan', items, channel: pos.channel, method: pos.method, division: pos.session, customer: pos.customer.trim(), wallet_id: (wallet || ws[0])?.id, date: new Date().toISOString(), source: 'pos', note: items.map(i => `${i.qty}× ${i.name}`).join(', ') });
    let credit = null;
    if (isKasbon) credit = await db.add('credits', { date: tx.date, customer: pos.customer.trim(), phone: pos.phone.trim(), amount, due_date: pos.due || ymd(addDays(new Date(), 7)), note: tx.note, tx_id: tx.id, status: 'open' });
    const crossed = await applyStock(items, -1);
    lastSale = { txId: tx.id, creditId: credit?.id };
    cart = {}; pos.customer = ''; pos.phone = ''; pos.due = '';
    toast(isKasbon ? t('Kasbon {v} dicatat', { v: rp(amount) }) : t('Penjualan {v} tersimpan', { v: rp(amount) }));
    if (crossed.length) setTimeout(() => toast(t('Stok perlu diisi ulang: {p}', { p: crossed.map(p => `${p.name} (${num(stockOf(p))})`).join(', ') }), 'err'), 900);
  });
}

function productForm(p) {
  const b = db.book(), S = UMKM[b.sector] || UMKM.fnb;
  const isNew = !p;
  p = p || { name: '', category: S.productCats[0], price: 0, cost: 0, track_stock: b.sector === 'retail', stock: 0, min_stock: 0, unit: b.sector === 'fnb' ? 'porsi' : 'pcs' };
  openSheet({
    title: isNew ? t('Tambah {p}', { p: t(S.productLabel).toLowerCase() }) : t('Ubah {p}', { p: t(S.productLabel).toLowerCase() }),
    body: `<form data-f><label class="field"><span>${t('Nama')}</span><input class="input" name="name" required value="${esc(p.name)}" autofocus></label>
      <label class="field"><span>${t('Kategori')}</span><input class="input" name="category" list="pcats" value="${esc(p.category)}"><datalist id="pcats">${[...new Set([...S.productCats, ...db.rows('products').map(x => x.category)])].map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
      <div class="cols-2"><label class="field"><span>${t('Harga jual')}</span><input class="input num" name="price" inputmode="numeric" value="${fmtIn(p.price)}" required></label>
      <label class="field"><span>${t('HPP / modal per unit')}</span><input class="input num" name="cost" inputmode="numeric" value="${fmtIn(p.cost)}"></label></div>
      <p class="note" data-m></p>
      <label class="check"><input type="checkbox" name="track_stock" ${p.track_stock ? 'checked' : ''}> ${t('Pantau stok barang ini')}</label>
      <div data-stock class="${p.track_stock ? '' : 'hidden'}"><div class="cols-3 mt"><label class="field"><span>${t('Stok saat ini')}</span><input class="input" type="number" step="any" name="stock" value="${stockOf(p)}"></label>
        <label class="field"><span>${t('Satuan')}</span><input class="input" name="unit" value="${esc(p.unit || '')}" placeholder="pcs"></label>
        <label class="field"><span>${t('Safety stock')}</span><input class="input" type="number" min="0" step="any" name="min_stock" value="${Number(p.min_stock) || 0}"></label></div>
        <p class="note" style="margin-top:0">${t('Moneva memberi peringatan saat stok menyentuh safety stock, supaya kamu sempat restock sebelum habis. Isi 0 bila tidak perlu peringatan.')}
        ${!isNew ? ` <button type="button" class="btn sm" data-sug>${t('Pakai saran')}: ${num(suggestMin(p))}</button><br><span style="font-size:11.5px">${t('Saran = rata-rata terjual per hari ({d}) × 4 hari (waktu restock + cadangan).', { d: dailySold(p).toFixed(1).replace('.', ',') })}</span>` : ''}</p></div>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      const upd = () => { const pr = unfmt(E.price.value), c = unfmt(E.cost.value); el.querySelector('[data-m]').textContent = pr ? t('Margin kotor {p} · laba {v} per unit', { p: pct((pr - c) / pr), v: rp(pr - c) }) : ''; };
      [E.price, E.cost].forEach(i => i.addEventListener('input', () => { i.value = fmtIn(unfmt(i.value)); upd(); })); upd();
      E.track_stock.onchange = () => el.querySelector('[data-stock]').classList.toggle('hidden', !E.track_stock.checked);
      el.querySelector('[data-sug]')?.addEventListener('click', () => { E.min_stock.value = suggestMin(p); });
      f.onsubmit = async (e) => {
        e.preventDefault();
        const row = { name: E.name.value.trim(), category: E.category.value.trim() || t('Lainnya'), price: unfmt(E.price.value), cost: unfmt(E.cost.value), archived: false,
          track_stock: E.track_stock.checked, stock: Number(E.stock.value) || 0, min_stock: Math.max(0, Number(E.min_stock.value) || 0), unit: E.unit.value.trim() };
        if (isNew) await db.add('products', row); else await db.update('products', p.id, row);
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(t('Arsipkan produk ini? Riwayat penjualan tetap ada.'), { ok: t('Arsipkan'), danger: true })) { await db.update('products', p.id, { archived: true }); close(); } });
    },
  });
}

export function restockForm(p) {
  const b = db.book();
  const ws = db.cashWallets();
  const cat = (UMKM[b.sector] || UMKM.fnb).expense.find(c => /stok|bahan|barang|belanja/i.test(c)) || t('Pembelian Stok');
  openSheet({
    title: t('Restock {p}', { p: p.name }),
    body: `<form data-f><div class="note">${t('Stok sekarang')}: <b>${num(stockOf(p))} ${esc(p.unit || '')}</b>${p.min_stock ? ` · ${t('safety stock')} ${num(p.min_stock)}` : ''}</div>
      <div class="cols-2 mt"><label class="field"><span>${t('Jumlah masuk')}</span><input class="input" type="number" min="0" step="any" name="qty" required value="${Math.max(1, (Number(p.min_stock) || 0) * 2 - stockOf(p))}"></label>
      <label class="field"><span>${t('atau set stok jadi')}</span><input class="input" type="number" min="0" step="any" name="set" placeholder="${t('hasil hitung fisik')}"></label></div>
      <label class="check"><input type="checkbox" name="expense" checked> ${t('Catat juga sebagai pengeluaran pembelian')}</label>
      <div data-exp class="cols-2 mt"><label class="field"><span>${t('Total biaya')}</span><input class="input num" name="cost" inputmode="numeric"></label>
        <label class="field"><span>${t('Dibayar dari')}</span><select class="input" name="wallet">${ws.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></label></div>
      <button class="btn primary block mt">${t('Simpan restock')}</button></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      const fill = () => { E.cost.value = fmtIn(Math.round((Number(E.qty.value) || 0) * (Number(p.cost) || 0))); };
      E.qty.oninput = fill; fill();
      E.cost.oninput = () => { E.cost.value = fmtIn(unfmt(E.cost.value)); };
      E.expense.onchange = () => el.querySelector('[data-exp]').classList.toggle('hidden', !E.expense.checked);
      f.onsubmit = async (e) => {
        e.preventDefault();
        const setTo = E.set.value !== '' ? Number(E.set.value) : null;
        const qty = Number(E.qty.value) || 0;
        const next = setTo != null ? setTo : stockOf(p) + qty;
        await db.update('products', p.id, { stock: next });
        if (E.expense.checked && setTo == null && unfmt(E.cost.value) > 0)
          await db.add('transactions', { type: 'expense', amount: unfmt(E.cost.value), wallet_id: E.wallet.value, category: cat, date: new Date().toISOString(), source: 'manual', note: t('Restock {p} ({n})', { p: p.name, n: `${num(qty)} ${p.unit || ''}`.trim() }) });
        toast(t('Stok {p} sekarang {n}', { p: p.name, n: num(next) })); close();
      };
    },
  });
}
