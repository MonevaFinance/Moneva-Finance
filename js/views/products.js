// UMKM: Kasir cepat + katalog produk/menu/layanan dengan HPP & margin.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { openSheet, toast, confirmDialog, empty, card, avatarColor } from '../ui.js';
import { esc, rp, pct, sum, num, toDate, addDays } from '../util.js';
import { UMKM, PAY_METHODS } from '../personas.js';
import { txs, isSale } from '../analytics.js';

let cart = {};
let pos = { channel: null, method: 'Tunai', session: null, customer: '', cat: 'all' };
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;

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
  for (const x of txs().filter(x => isSale(x) && toDate(x.date) > since)) for (const i of x.items || []) sold[i.name] = (sold[i.name] || 0) + i.qty;
  return `<div class="page-h"><h1>${t('Kasir Cepat')}</h1><div class="r"><button class="btn" data-new>${icon('plus', 17)} ${t(S.productLabel)}</button></div></div>
  <div class="grid g-wide">
    <section class="card">
      <div class="chips mb"><button class="chip soft ${pos.cat === 'all' ? 'on' : ''}" data-cat="all">${t('Semua')}</button>${cats.map(c => `<button class="chip soft ${pos.cat === c ? 'on' : ''}" data-cat="${esc(c)}">${esc(t(c))}</button>`).join('')}</div>
      ${shown.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px">${shown.map(p => `<button class="card flat" data-add="${p.id}" style="text-align:left;cursor:pointer;padding:12px;position:relative;${cart[p.id] ? 'border-color:var(--primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--primary) 15%,transparent)' : ''}">
        <span class="av" style="width:34px;height:34px;border-radius:10px;display:grid;place-items:center;color:#fff;font-weight:800;background:${avatarColor(p.category)}">${esc(p.name[0])}</span>
        <b style="display:block;margin-top:8px;font-size:13px;line-height:1.25">${esc(p.name)}</b><span class="num note">${rp(p.price)}</span>
        ${cart[p.id] ? `<span class="badge ai" style="position:absolute;top:10px;right:10px;font-size:13px">×${cart[p.id]}</span>` : ''}</button>`).join('')}</div>`
        : empty('box', t('Katalog masih kosong'), t('Tambahkan {p} beserta harga jual & HPP.', { p: t(S.productLabel).toLowerCase() }), `<button class="btn primary" data-new>${t('Tambah')}</button>`)}
    </section>
    <section class="card" style="align-self:start;position:sticky;top:12px">
      <div class="card-h"><div><div class="t">${t('Pesanan')}</div><div class="s">${lines.length ? t('{n} item', { n: sum(lines, x => x.q) }) : t('Ketuk produk untuk menambah')}</div></div></div>
      ${lines.length ? `<div class="list">${lines.map(({ p, q }) => `<div class="li"><span class="mid"><b>${esc(p.name)}</b><small class="num">${rp(p.price)}</small></span>
        <div class="row" style="gap:4px"><button class="btn sm" data-dec="${p.id}">−</button><b class="num" style="min-width:22px;text-align:center">${q}</b><button class="btn sm" data-inc="${p.id}">+</button></div><span class="amt num" style="min-width:86px">${rp(q * p.price)}</span></div>`).join('')}</div>` : ''}
      <div class="cols-2 mt"><label class="field"><span>${t('Channel')}</span><select class="input" data-pos="channel">${S.channels.map(c => `<option ${c === pos.channel ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('Bayar')}</span><select class="input" data-pos="method">${PAY_METHODS.map(c => `<option ${c === pos.method ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>
      <div class="cols-2"><label class="field"><span>${t(S.sessionLabel)}</span><select class="input" data-pos="session">${S.sessions.map(c => `<option value="${esc(c)}" ${c === pos.session ? 'selected' : ''}>${esc(t(c))}</option>`).join('')}</select></label>
        <label class="field"><span>${t('Pelanggan')}</span><input class="input" data-pos="customer" value="${esc(pos.customer)}" placeholder="${t('opsional')}"></label></div>
      <div class="row" style="margin:6px 0 12px"><span class="grow caps">${t('Total')}</span><span class="display num" style="font-size:30px">${rp(total)}</span></div>
      <div class="row"><button class="btn" data-clear ${lines.length ? '' : 'disabled'}>${t('Kosongkan')}</button><button class="btn primary grow" data-checkout ${lines.length ? '' : 'disabled'}>${icon('check', 18)} ${t('Simpan penjualan')}</button></div>
    </section>
  </div>
  <div class="section-t"><h2>${t('Katalog {p}', { p: t(S.productLabel) })}</h2></div>
  <div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>${t(S.productLabel)}</th><th>${t('Kategori')}</th><th class="n">${t('Harga jual')}</th><th class="n">HPP</th><th class="n">${t('Margin')}</th><th class="n">${t('Terjual 30 hari')}</th><th></th></tr></thead><tbody>
    ${prods.map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(t(p.category))}</td><td class="n">${rp(p.price)}</td><td class="n">${rp(p.cost)}</td><td class="n ${p.price && (p.price - p.cost) / p.price < 0.4 ? 'neg' : ''}">${pct(p.price ? (p.price - p.cost) / p.price : 0)}</td><td class="n">${num(sold[p.name] || 0)}</td><td><button class="btn sm ghost" data-edit="${p.id}">${icon('edit', 14)}</button></td></tr>`).join('')}
  </tbody></table></div></div>`;
}

export function mount(el) {
  const rer = () => { const y = scrollY; el.innerHTML = render(); mount(el); scrollTo(0, y); };
  el.querySelectorAll('[data-cat]').forEach(x => x.onclick = () => { pos.cat = x.dataset.cat; rer(); });
  el.querySelectorAll('[data-add],[data-inc]').forEach(x => x.onclick = () => { const id = x.dataset.add || x.dataset.inc; cart[id] = (cart[id] || 0) + 1; rer(); });
  el.querySelectorAll('[data-dec]').forEach(x => x.onclick = () => { const id = x.dataset.dec; cart[id] = Math.max(0, (cart[id] || 0) - 1); if (!cart[id]) delete cart[id]; rer(); });
  el.querySelectorAll('[data-pos]').forEach(x => x.onchange = () => { pos[x.dataset.pos] = x.value; });
  el.querySelector('[data-clear]')?.addEventListener('click', () => { cart = {}; rer(); });
  el.querySelectorAll('[data-new]').forEach(x => x.onclick = () => productForm());
  el.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => productForm(db.byId('products', x.dataset.edit)));
  el.querySelector('[data-checkout]')?.addEventListener('click', async () => {
    const items = Object.entries(cart).map(([id, q]) => { const p = db.byId('products', id); return { name: p.name, category: p.category, qty: q, price: p.price, cost: p.cost }; });
    const amount = sum(items, i => i.qty * i.price);
    const ws = db.rows('wallets').filter(w => !w.archived);
    const wallet = pos.method === 'Tunai' ? ws.find(w => w.kind === 'cash') : pos.method === 'Transfer Bank' ? ws.find(w => w.kind === 'bank') : ws.find(w => w.kind === 'ewallet');
    await db.add('transactions', { type: 'income', amount, category: 'Penjualan', items, channel: pos.channel, method: pos.method, division: pos.session, customer: pos.customer.trim(), wallet_id: (wallet || ws[0])?.id, date: new Date().toISOString(), source: 'pos', note: items.map(i => `${i.qty}× ${i.name}`).join(', ') });
    cart = {}; pos.customer = '';
    toast(t('Penjualan {v} tersimpan', { v: rp(amount) }));
  });
}

function productForm(p) {
  const b = db.book(), S = UMKM[b.sector] || UMKM.fnb;
  const isNew = !p;
  p = p || { name: '', category: S.productCats[0], price: 0, cost: 0 };
  openSheet({
    title: isNew ? t('Tambah {p}', { p: t(S.productLabel).toLowerCase() }) : t('Ubah {p}', { p: t(S.productLabel).toLowerCase() }),
    body: `<form data-f><label class="field"><span>${t('Nama')}</span><input class="input" name="name" required value="${esc(p.name)}" autofocus></label>
      <label class="field"><span>${t('Kategori')}</span><input class="input" name="category" list="pcats" value="${esc(p.category)}"><datalist id="pcats">${[...new Set([...S.productCats, ...db.rows('products').map(x => x.category)])].map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
      <div class="cols-2"><label class="field"><span>${t('Harga jual')}</span><input class="input num" name="price" inputmode="numeric" value="${p.price ? p.price.toLocaleString('id-ID') : ''}" required></label>
      <label class="field"><span>${t('HPP / modal per unit')}</span><input class="input num" name="cost" inputmode="numeric" value="${p.cost ? p.cost.toLocaleString('id-ID') : ''}"></label></div>
      <p class="note" data-m></p>
      <div class="row mt">${!isNew ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}<button class="btn primary grow">${t('Simpan')}</button></div></form>`,
    onMount: (el, close) => {
      const f = el.querySelector('[data-f]'), E = f.elements;
      const upd = () => { const pr = unfmt(E.price.value), c = unfmt(E.cost.value); el.querySelector('[data-m]').textContent = pr ? t('Margin kotor {p} · laba {v} per unit', { p: pct((pr - c) / pr), v: rp(pr - c) }) : ''; };
      [E.price, E.cost].forEach(i => i.addEventListener('input', () => { i.value = unfmt(i.value) ? unfmt(i.value).toLocaleString('id-ID') : ''; upd(); })); upd();
      f.onsubmit = async (e) => {
        e.preventDefault();
        const row = { name: E.name.value.trim(), category: E.category.value.trim() || t('Lainnya'), price: unfmt(E.price.value), cost: unfmt(E.cost.value), archived: false };
        if (isNew) await db.add('products', row); else await db.update('products', p.id, row);
        toast(t('Tersimpan')); close();
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => { if (await confirmDialog(t('Arsipkan produk ini? Riwayat penjualan tetap ada.'), { ok: t('Arsipkan'), danger: true })) { await db.update('products', p.id, { archived: true }); close(); } });
    },
  });
}
