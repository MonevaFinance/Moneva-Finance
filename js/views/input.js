// Input transaksi: manual, scan struk (OCR), suara (voice AI), dan pintu masuk split bill.
import * as db from '../db.js';
import { t, getLang } from '../i18n.js';
import { icon, art } from '../icons.js';
import { openSheet, toast, confirmDialog, formToObj } from '../ui.js';
import { esc, rp, toLocalInput, parseAmount, compressImage, blobToBase64, ymd, sum, num } from '../util.js';
import { categoriesFor, kindOf, PAY_METHODS, BENDAHARA, UMKM } from '../personas.js';
import { ai, aiAvailable, speechSupported, listen, recordAudio, localParse } from '../ai.js';

const fmtInput = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;

export function openQuick() {
  const b = db.book();
  const opts = [
    ['manual', 'edit', 'var(--c1)', t('Ketik manual'), t('Cepat, 3 ketukan')],
    ['scan', 'camera', 'var(--c3)', t('Scan struk'), t('Foto struk, AI isi otomatis')],
    ['voice', 'mic', 'var(--c2)', t('Perintah suara'), t('"Beli kopi 25 ribu pakai GoPay"')],
    ['split', 'split', 'var(--c4)', t('Split bill'), t('Bagi tagihan patungan')],
    ['import', 'file', 'var(--c6)', t('Import mutasi'), t('CSV/PDF mutasi bank & e-wallet')],
  ];
  if (b.mode === 'umkm') opts.splice(1, 0, ['pos', 'cart', 'var(--c5)', t('Kasir cepat'), t('Catat penjualan per {p}', { p: t((UMKM[b.sector] || UMKM.fnb).productLabel).toLowerCase() })]);
  openSheet({
    title: t('Catat transaksi'),
    body: `<div class="quick">${opts.map(([k, ic, c, l, s]) => `<button data-q="${k}"><span class="qi" style="background:${c}">${icon(ic, 20)}</span><b>${esc(l)}</b><small>${esc(s)}</small></button>`).join('')}</div>
      ${!aiAvailable() ? `<p class="note mt">${icon('info', 14)} ${t('Masuk akun agar scan struk dan suara dibaca AI. Tanpa akun, suara tetap dicatat dengan pengurai bawaan.')}</p>` : ''}`,
    onMount: (el, close) => el.querySelectorAll('[data-q]').forEach(x => x.onclick = async () => {
      close();
      const q = x.dataset.q;
      if (q === 'manual') openTxForm();
      else if (q === 'scan') openScan();
      else if (q === 'voice') openVoice();
      else if (q === 'split') (await import('./split.js')).openSplit();
      else if (q === 'pos') { location.hash = '#/products'; }
      else if (q === 'import') (await import('./import.js')).openImport();
    }),
  });
}

export function nextRef(type) {
  const prefix = type === 'income' ? 'BKM-' : 'BKK-';
  const n = Math.max(0, ...db.rows('transactions').filter(x => (x.ref_no || '').startsWith(prefix)).map(x => parseInt(x.ref_no.slice(4), 10) || 0));
  return prefix + String(n + 1).padStart(3, '0');
}

// ---------------- Formulir transaksi ----------------
export function openTxForm(init = {}, { onSaved } = {}) {
  const b = db.book();
  const editing = !!init.id && db.byId('transactions', init.id);
  const tx = { type: 'expense', date: new Date().toISOString(), items: [], ...init };
  const wallets = db.rows('wallets').filter(w => (!w.archived && w.kind !== 'receivable') || w.id === tx.wallet_id || w.id === tx.to_wallet_id);
  const custom = db.rows('categories');
  let cats = categoriesFor(b, custom);
  const S = UMKM[b.sector] || UMKM.fnb;
  let items = (tx.items || []).map(i => ({ ...i }));

  const catOptions = (type) => {
    const list = type === 'income' ? cats.income : cats.expense;
    const cur = tx.category && !list.find(c => c.name === tx.category) ? [{ name: tx.category }] : [];
    return [...cur, ...list].map(c => `<option value="${esc(c.name)}" ${c.name === tx.category ? 'selected' : ''}>${esc(t(c.name))}</option>`).join('') + `<option value="__new">+ ${t('Kategori baru…')}</option>`;
  };
  const walletOpts = (sel) => wallets.map(w => `<option value="${w.id}" ${w.id === sel ? 'selected' : ''}>${esc(w.name)}</option>`).join('');
  const body = () => `<form data-f>
    <div class="seg mb">${[['expense', t('Pengeluaran'), 'exp'], ['income', t('Pemasukan'), 'inc'], ['transfer', t('Transfer'), '']].map(([k, l, c]) => `<button type="button" class="${tx.type === k ? 'on ' + c : ''}" data-type="${k}">${l}</button>`).join('')}</div>
    <label class="field"><span>${t('Nominal')}</span><input class="input big num" name="amount" inputmode="numeric" placeholder="Rp 0" value="${fmtInput(tx.amount)}" autofocus required></label>
    ${tx.receipt ? `<div class="row mb" style="gap:12px"><img src="${esc(tx.receipt.startsWith('sb:') ? '' : tx.receipt)}" data-rcpt="${esc(tx.receipt)}" alt="${t('Foto struk')}" style="width:64px;height:84px;object-fit:cover;border-radius:10px;border:1px solid var(--line)"><span class="note">${t('Foto struk terlampir')}${tx.source === 'ocr' ? ' · ' + t('dibaca AI, periksa kembali') : ''}</span></div>` : ''}
    ${tx.type === 'transfer' ? `<div class="cols-2"><label class="field"><span>${t('Dari')}</span><select class="input" name="wallet_id">${walletOpts(tx.wallet_id)}</select></label><label class="field"><span>${t('Ke')}</span><select class="input" name="to_wallet_id">${walletOpts(tx.to_wallet_id || wallets[1]?.id)}</select></label></div>`
      : `<div class="cols-2"><label class="field"><span>${t('Kategori')}</span><select class="input" name="category">${catOptions(tx.type)}</select></label>
        <label class="field"><span>${tx.type === 'income' ? t('Masuk ke') : t('Dari dompet')}</span><select class="input" name="wallet_id">${walletOpts(tx.wallet_id)}</select></label></div>`}
    ${b.mode === 'personal' && tx.type === 'expense' ? `<div class="cols-2">
        <label class="field"><span>${t('Pos alokasi')}</span><select class="input" name="pocket_id"><option value="">— ${t('Tanpa pos')} —</option>${db.rows('pockets').filter(p => !p.archived).map(p => `<option value="${p.id}" ${p.id === tx.pocket_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('Jenis')}</span><select class="input" name="kind">${[['need', t('Kebutuhan')], ['want', t('Keinginan')], ['saving', t('Tabungan')]].map(([k, l]) => `<option value="${k}" ${(tx.kind || kindOf(b, tx.category, custom)) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>` : ''}
    ${b.mode === 'bendahara' && tx.type !== 'transfer' ? `<div class="cols-2">
        <label class="field"><span>${t('Bidang / divisi')}</span><select class="input" name="division"><option value="">—</option>${BENDAHARA.divisions.map(d => `<option ${d === tx.division ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('No. bukti')}</span><input class="input" name="ref_no" value="${esc(tx.ref_no || nextRef(tx.type))}"></label></div>
        <label class="field"><span>${tx.type === 'income' ? t('Sumber / pihak pemberi') : t('Dibayarkan kepada')}</span><input class="input" name="channel" value="${esc(tx.channel || '')}" placeholder="${tx.type === 'income' ? t('mis. PT Sponsor, anggota') : t('mis. Katering Bu Ani')}"></label>` : ''}
    ${b.mode === 'umkm' && tx.type === 'income' ? `<div class="cols-3">
        <label class="field"><span>${t('Channel')}</span><select class="input" name="channel">${S.channels.map(c => `<option ${c === tx.channel ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="field"><span>${t('Metode bayar')}</span><select class="input" name="method">${PAY_METHODS.map(c => `<option ${c === tx.method ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="field"><span>${t(S.sessionLabel)}</span><select class="input" name="division">${S.sessions.map(c => `<option ${c === tx.division ? 'selected' : ''} value="${esc(c)}">${esc(t(c))}</option>`).join('')}</select></label></div>
        <label class="field"><span>${t('Pelanggan')} <small>(${t('opsional')})</small></span><input class="input" name="customer" value="${esc(tx.customer || '')}" list="custlist"><datalist id="custlist">${[...new Set(db.rows('transactions').map(x => x.customer).filter(Boolean))].slice(0, 80).map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>` : ''}
    ${tx.type !== 'transfer' ? `<div class="cols-2"><label class="field"><span>${t('Tempat / toko')}</span><input class="input" name="merchant" value="${esc(tx.merchant || '')}"></label>
      <label class="field"><span>${t('Tanggal & jam')}</span><input class="input" type="datetime-local" name="date" value="${toLocalInput(tx.date)}"></label></div>`
      : `<label class="field"><span>${t('Tanggal & jam')}</span><input class="input" type="datetime-local" name="date" value="${toLocalInput(tx.date)}"></label>`}
    <label class="field"><span>${t('Catatan')}</span><input class="input" name="note" value="${esc(tx.note || '')}" placeholder="${t('mis. makan siang bareng tim')}"></label>
    ${tx.type !== 'transfer' ? `<details ${items.length ? 'open' : ''} class="mb"><summary style="cursor:pointer;font-weight:700;font-size:13px">${t('Rincian item')} (${items.length})</summary><div data-items class="mt"></div></details>` : ''}
    <div class="row mt">${editing ? `<button type="button" class="btn danger" data-del>${icon('trash', 16)}</button>` : ''}${editing && b.mode === 'umkm' && tx.type === 'income' ? `<button type="button" class="btn" data-nota>${icon('receipt', 16)} ${t('Nota')}</button>` : ''}
      ${!editing && tx.type === 'expense' && items.length > 1 ? `<button type="button" class="btn" data-tosplit>${icon('split', 16)} ${t('Split bill')}</button>` : ''}
      <button class="btn primary grow" type="submit">${icon('check', 18)} ${editing ? t('Simpan perubahan') : t('Simpan')}</button></div>
  </form>`;

  const itemsHtml = () => `<table class="items-table"><thead><tr><th>${t('Item')}</th><th style="width:56px">${t('Qty')}</th><th style="width:110px">${t('Harga')}</th><th></th></tr></thead><tbody>
    ${items.map((it, i) => `<tr><td><input data-i="${i}" data-k="name" value="${esc(it.name)}" list="prodlist"></td><td><input data-i="${i}" data-k="qty" inputmode="decimal" value="${it.qty}"></td><td><input data-i="${i}" data-k="price" inputmode="numeric" value="${fmtInput(it.price)}"></td><td><button type="button" class="btn sm ghost" data-rm="${i}" aria-label="${t('Hapus')}">${icon('close', 14)}</button></td></tr>`).join('')}
    </tbody></table><datalist id="prodlist">${db.rows('products').map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
    <div class="row mt"><button type="button" class="btn sm" data-additem>${icon('plus', 14)} ${t('Tambah item')}</button><span class="note" style="margin-left:auto">${t('Jumlah item')}: <b>${rp(sum(items, i => i.qty * i.price))}</b></span>
    <button type="button" class="btn sm" data-useitems>${t('Pakai sebagai nominal')}</button></div>`;

  openSheet({
    title: editing ? t('Ubah transaksi') : t('Transaksi baru'),
    body: body(),
    onMount: (el, close, setBody) => {
      const bind = () => {
        const f = el.querySelector('[data-f]');
        const amt = f.elements.amount;
        amt.addEventListener('input', () => { const p = amt.selectionStart, before = amt.value.length; amt.value = fmtInput(unfmt(amt.value)); amt.setSelectionRange(p + amt.value.length - before, p + amt.value.length - before); });
        el.querySelectorAll('[data-type]').forEach(x => x.onclick = () => { Object.assign(tx, readForm(f)); tx.type = x.dataset.type; tx.category = ''; if (b.mode === 'bendahara') tx.ref_no = nextRef(tx.type); if (b.mode === 'umkm' && tx.type === 'income') tx.category = 'Penjualan'; setBody(body()); bind(); });
        f.elements.category?.addEventListener('change', async (e) => {
          if (e.target.value === '__new') {
            const name = prompt(t('Nama kategori baru'));
            if (name?.trim()) {
              const k = tx.type === 'expense' && b.mode === 'personal' ? (confirm(t('Apakah ini termasuk KEBUTUHAN? (Batal = keinginan)')) ? 'need' : 'want') : null;
              await db.add('categories', { name: name.trim(), type: tx.type, kind: k, color: '' });
              cats = categoriesFor(b, db.rows('categories'));
              Object.assign(tx, readForm(f)); tx.category = name.trim(); setBody(body()); bind();
            } else e.target.value = tx.category || '';
          } else if (f.elements.kind) f.elements.kind.value = kindOf(b, e.target.value, db.rows('categories')) || 'want';
        });
        const box = el.querySelector('[data-items]');
        let drawPending = false;
        const drawItems = () => {
          if (!box || drawPending) return;
          drawPending = true;
          setTimeout(() => { drawPending = false; renderItems(); }, 0);
        };
        const renderItems = () => {
          box.innerHTML = itemsHtml();
          box.querySelectorAll('input[data-i]').forEach(inp => inp.addEventListener('change', () => {
            const it = items[inp.dataset.i], k = inp.dataset.k;
            it[k] = k === 'name' ? inp.value : k === 'price' ? unfmt(inp.value) : Number(inp.value.replace(',', '.')) || 0;
            if (k === 'name') { const p = db.rows('products').find(p => p.name === inp.value); if (p) { it.price = p.price; it.cost = p.cost; it.category = p.category; } }
            drawItems();
          }));
          box.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { items.splice(Number(x.dataset.rm), 1); drawItems(); });
          box.querySelector('[data-additem]').onclick = () => { items.push({ name: '', qty: 1, price: 0 }); renderItems(); box.querySelector(`input[data-i="${items.length - 1}"]`)?.focus(); };
          box.querySelector('[data-useitems]').onclick = () => { amt.value = fmtInput(sum(items, i => i.qty * i.price)); };
        };
        if (box) renderItems();
        const rimg = el.querySelector('[data-rcpt]');
        if (rimg && rimg.dataset.rcpt.startsWith('sb:')) db.receiptUrl(rimg.dataset.rcpt).then(u => { if (u) rimg.src = u; });
        el.querySelector('[data-nota]')?.addEventListener('click', async () => {
          const orig = db.byId('transactions', tx.id); if (!orig) return;
          const cr = db.rows('credits').find(c => c.tx_id === orig.id);
          const { creditPaid } = await import('../biz.js');
          (await import('../nota.js')).openNota(orig, { credit: cr ? { ...cr, paid: creditPaid(cr) } : null, phone: cr?.phone || '' });
        });
        el.querySelector('[data-del]')?.addEventListener('click', async () => {
          if (await confirmDialog(t('Hapus transaksi ini?'), { ok: t('Hapus'), danger: true })) {
            const orig = db.byId('transactions', tx.id);
            if (orig?.source === 'pos' && orig.items?.length) { const { applyStock } = await import('../biz.js'); await applyStock(orig.items, +1); }
            const cr = db.rows('credits').find(c => c.tx_id === tx.id); if (cr) await db.remove('credits', cr.id);
            await db.remove('transactions', tx.id).catch(() => {}); toast(t('Transaksi dihapus')); close();
          }
        });
        el.querySelector('[data-tosplit]')?.addEventListener('click', async () => { close(); (await import('./split.js')).openSplit({ items, title: f.elements.merchant?.value || '', tax: init.tax, service: init.service }); });
        f.onsubmit = async (e) => {
          e.preventDefault();
          const v = readForm(f);
          if (!v.amount) { toast(t('Nominal belum diisi'), 'err'); return; }
          if (v.type === 'transfer' && v.wallet_id === v.to_wallet_id) { toast(t('Dompet asal dan tujuan sama'), 'err'); return; }
          const row = { ...tx, ...v, items: items.filter(i => i.name), source: tx.source || 'manual' };
          delete row.tax; delete row.service;
          if (row.type === 'transfer') { row.category = 'Transfer'; row.pocket_id = null; }
          if (b.mode === 'personal' && row.type === 'expense' && !row.kind) row.kind = kindOf(b, row.category, db.rows('categories'));
          try {
            if (tx._receiptImg && !String(row.receipt || '').startsWith('sb:')) {
              row.id = row.id || crypto.randomUUID?.() || undefined;
              row.receipt = await db.saveReceipt(row.id, tx._receiptImg).catch(() => tx._receiptImg.dataUrl);
            }
            delete row._receiptImg;
            if (editing) await db.update('transactions', tx.id, row); else await db.add('transactions', row);
            toast(editing ? t('Perubahan disimpan') : t('Transaksi tersimpan'));
            close(); onSaved?.(row);
          } catch (err) { toast(err.message, 'err'); }
        };
      };
      bind();
    },
  });

  function readForm(f) {
    const o = formToObj(f);
    o.amount = unfmt(o.amount);
    o.date = o.date ? new Date(o.date).toISOString() : new Date().toISOString();
    for (const k of ['pocket_id', 'to_wallet_id', 'wallet_id']) if (o[k] === '') o[k] = null;
    return o;
  }
}

// ---------------- Scan struk ----------------
export function openScan({ forSplit = false, file: initialFile = null } = {}) {
  const b = db.book();
  openSheet({
    title: forSplit ? t('Scan struk untuk split bill') : t('Scan struk'),
    body: `<label class="dropzone">${art('receipt', 70)}<b style="display:block;margin-top:8px">${t('Ambil foto atau pilih gambar struk')}</b><span class="note">${t('Pastikan struk rata, terang, dan seluruh angka terlihat.')}</span>
      <input type="file" accept="image/*" capture="environment" hidden data-file></label>
      <div data-state></div>${initialFile ? `<button class="btn sm ghost mt" data-asimport>${t('Ini mutasi bank/e-wallet? Import sebagai mutasi')}</button>` : ''}`,
    onMount: (el, close) => {
      const state = el.querySelector('[data-state]');
      el.querySelector('[data-asimport]')?.addEventListener('click', async () => { close(); (await import('./import.js')).openImport(initialFile); });
      const handle = async (file) => {
        if (!file) return;
        el.querySelector('.dropzone').style.display = 'none';
        const img = await compressImage(file);
        state.innerHTML = `<img class="receipt-prev" src="${img.dataUrl}" alt=""><div class="loading"><span class="spinner"></span> ${t('AI sedang membaca struk…')}</div>`;
        let data = null;
        if (aiAvailable()) {
          try {
            const cats = categoriesFor(b, db.rows('categories'));
            data = await ai('receipt', { image: img.base64, mime: img.mime, categories: cats.expense.map(c => c.name) });
          } catch (err) {
            state.querySelector('.loading').innerHTML = `<div class="alert">${icon('alert', 20)}<div><b>${t('Struk belum bisa dibaca AI')}</b><p>${esc(err.message)}</p></div></div>`;
          }
        } else {
          state.querySelector('.loading').innerHTML = `<div class="alert info">${icon('info', 20)}<div><b>${t('AI belum aktif')}</b><p>${t('Isi nominal secara manual; foto struk tetap tersimpan sebagai bukti.')}</p></div></div>`;
        }
        const items = (data?.items || []).map(i => ({ name: i.name, qty: Number(i.qty) || 1, price: Math.round(Number(i.price) || 0) }));
        if (data?.warning && !items.length) toast(data.warning, 'err');
        const go = async () => {
          close();
          if (forSplit) { (await import('./split.js')).openSplit({ items, title: data?.merchant || '', tax: data?.tax, service: data?.service, discount: data?.discount, receipt: img }); return; }
          openTxForm({
            type: 'expense', amount: Math.round(data?.total || sum(items, i => i.qty * i.price)) || '', merchant: data?.merchant || '', items,
            category: data?.category || '', method: data?.payment_method || '', date: parseDate(data?.date), source: data ? 'ocr' : 'manual',
            note: data?.merchant ? t('Belanja di {m}', { m: data.merchant }) : '', receipt: img.dataUrl, _receiptImg: img, tax: data?.tax, service: data?.service,
          });
        };
        if (data) {
          state.innerHTML = `<img class="receipt-prev" src="${img.dataUrl}" alt="">
            <div class="card flat"><div class="row"><b class="grow">${esc(data.merchant || t('Struk'))}</b><b class="num">${rp(data.total)}</b></div>
            <div class="note">${items.length} ${t('item')}${data.tax ? ' · ' + t('pajak') + ' ' + rp(data.tax) : ''}${data.service ? ' · ' + t('servis') + ' ' + rp(data.service) : ''}${data.date ? ' · ' + esc(data.date) : ''}</div></div>
            <div class="row mt"><button class="btn" data-split>${icon('split', 16)} ${t('Split bill')}</button><button class="btn primary grow" data-go>${t('Periksa & simpan')} ${icon('chevronR', 16)}</button></div>`;
          state.querySelector('[data-go]').onclick = go;
          state.querySelector('[data-split]').onclick = async () => { close(); (await import('./split.js')).openSplit({ items, title: data.merchant, tax: data.tax, service: data.service, discount: data.discount, receipt: img }); };
          if (forSplit) go();
        } else {
          state.insertAdjacentHTML('beforeend', `<button class="btn primary block mt" data-go>${t('Isi manual')}</button>`);
          state.querySelector('[data-go]').onclick = go;
        }
      };
      el.querySelector('[data-file]').onchange = (e) => handle(e.target.files[0]);
      if (initialFile) handle(initialFile);
    },
  });
}
const parseDate = (s) => { if (!s) return new Date().toISOString(); const d = new Date(s); return isNaN(d) || d > new Date(Date.now() + 864e5) ? new Date().toISOString() : d.toISOString(); };

// ---------------- Suara ----------------
export function openVoice() {
  const b = db.book();
  const cats = categoriesFor(b, db.rows('categories'));
  const wallets = db.cashWallets();
  const ctx = () => ({ now: new Date().toString(), mode: b.mode, sector: b.sector, expense: cats.expense.map(c => c.name), income: cats.income.map(c => c.name), wallets: wallets.map(w => w.name), catalog: b.mode === 'umkm' ? db.rows('products').map(p => ({ name: p.name, price: p.price })) : [] });
  const canSpeech = speechSupported(), canAI = aiAvailable();
  let rec = null, recorder = null, text = '', results = [];
  const examples = b.mode === 'umkm' ? [t('Laku 3 nasi goreng sama 2 es teh, bayar QRIS'), t('Beli bahan baku di pasar 450 ribu tunai')]
    : b.mode === 'bendahara' ? [t('Terima iuran anggota 750 ribu ke kas tunai'), t('Bayar konsumsi rapat 320 ribu')]
      : [t('Beli kopi 25 ribu pakai GoPay'), t('Kemarin makan siang 35 ribu, terus isi bensin 20 ribu')];
  openSheet({
    title: t('Catat dengan suara'),
    body: `<p class="note" style="margin-top:-4px">${t('Tekan mikrofon, lalu ceritakan transaksimu secara alami.')}</p>
      <button class="mic-btn" data-mic aria-label="${t('Mulai rekam')}">${icon('mic', 38)}</button>
      <div class="transcript" data-tr>${esc(t('Contoh: "{a}"', { a: examples[0] }))}</div>
      <div class="row mt"><input class="input grow" data-text placeholder="${t('…atau ketik perintahmu di sini')}"><button class="btn" data-parse>${icon('send', 16)}</button></div>
      <p class="note">${!canSpeech && !canAI ? t('Browser ini tidak mendukung pengenalan suara. Gunakan kolom ketik.') : canAI ? t('Dipahami oleh AI Gemini.') : t('Dipahami oleh pengurai bawaan (aktifkan AI untuk hasil lebih akurat).')}</p>
      <div data-res></div>`,
    onMount: (el, close) => {
      const tr = el.querySelector('[data-tr]'), mic = el.querySelector('[data-mic]'), res = el.querySelector('[data-res]');
      const parse = async (payload) => {
        res.innerHTML = `<div class="loading"><span class="spinner"></span> ${t('Memahami perintah…')}</div>`;
        try {
          const out = canAI ? await ai('voice', { ...ctx(), ...payload }) : localParse(payload.text || '', { ...ctx(), mode: b.mode });
          if (out.transcript && payload.audio) tr.textContent = out.transcript;
          results = (out.transactions || []).filter(x => x.amount > 0).map(x => normalize(x, b, cats, wallets));
          if (!results.length) { res.innerHTML = `<div class="alert info">${icon('info', 20)}<div><b>${t('Belum ada transaksi yang terdeteksi')}</b><p>${esc(out.question || t('Sebutkan nominal dan untuk apa.'))}</p></div></div>`; return; }
          drawResults();
        } catch (err) { res.innerHTML = `<div class="alert">${icon('alert', 20)}<div><b>${t('Gagal memproses')}</b><p>${esc(err.message)}</p></div></div>`; }
      };
      const drawResults = () => {
        res.innerHTML = `<div class="caps mt" style="margin-bottom:6px">${t('Hasil · periksa sebelum disimpan')}</div><div class="list">${results.map((x, i) => `<div class="li"><label class="toggle" style="width:40px"><input type="checkbox" data-pick="${i}" checked><span></span></label>
          <div class="mid click" data-edit="${i}" style="cursor:pointer"><b>${esc(x.note || t(x.category) || '')}</b><small>${t(x.type === 'income' ? 'Pemasukan' : x.type === 'transfer' ? 'Transfer' : 'Pengeluaran')} · ${esc(t(x.category || ''))} · ${esc(db.byId('wallets', x.wallet_id)?.name || '')}${x.items?.length ? ' · ' + x.items.length + ' ' + t('item') : ''}</small></div>
          <span class="amt num ${x.type === 'income' ? 'pos' : ''}">${rp(x.amount)}</span></div>`).join('')}</div>
          <button class="btn primary block mt" data-saveall>${icon('check', 18)} ${t('Simpan {n} transaksi', { n: results.length })}</button>`;
        res.querySelectorAll('[data-edit]').forEach(x => x.onclick = () => { const r = results[x.dataset.edit]; close(); openTxForm(r); });
        res.querySelectorAll('[data-pick]').forEach(x => x.onchange = () => { const n = res.querySelectorAll('[data-pick]:checked').length; res.querySelector('[data-saveall]').textContent = t('Simpan {n} transaksi', { n }); });
        res.querySelector('[data-saveall]').onclick = async () => {
          const picked = [...res.querySelectorAll('[data-pick]:checked')].map(x => results[x.dataset.pick]);
          for (const r of picked) {
            if (b.mode === 'bendahara') r.ref_no = nextRef(r.type);
            await db.add('transactions', r).catch(e => toast(e.message, 'err'));
          }
          toast(t('{n} transaksi tersimpan', { n: picked.length })); close();
        };
      };
      mic.onclick = async () => {
        if (rec || recorder) { // berhenti
          mic.classList.remove('rec');
          if (rec) { rec.stop(); rec = null; }
          if (recorder) { const blob = await recorder.stop(); recorder = null; tr.textContent = t('Memproses rekaman…'); parse({ audio: await blobToBase64(blob), mime: blob.type }); }
          return;
        }
        try {
          if (canSpeech) {
            text = ''; tr.textContent = t('Mendengarkan…');
            rec = listen({ lang: getLang() === 'en' ? 'en-US' : 'id-ID', onText: (s) => { text = s; tr.textContent = s; }, onEnd: () => { mic.classList.remove('rec'); rec = null; if (text) parse({ text }); }, onError: (er) => { toast(t('Mikrofon: {e}', { e: er }), 'err'); mic.classList.remove('rec'); rec = null; } });
          } else if (canAI) { recorder = await recordAudio(); tr.textContent = t('Merekam… tekan lagi untuk selesai'); }
          else { toast(t('Pengenalan suara tidak didukung di browser ini'), 'err'); return; }
          mic.classList.add('rec');
        } catch (err) { toast(err.message, 'err'); }
      };
      const send = () => { const v = el.querySelector('[data-text]').value.trim(); if (v) { tr.textContent = v; parse({ text: v }); } };
      el.querySelector('[data-parse]').onclick = send;
      el.querySelector('[data-text]').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
    },
  });
}

function normalize(x, b, cats, wallets) {
  const findW = (name) => !name ? null : wallets.find(w => w.name.toLowerCase() === name.toLowerCase()) || wallets.find(w => w.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(w.name.toLowerCase()));
  const type = ['income', 'expense', 'transfer'].includes(x.type) ? x.type : 'expense';
  const list = (type === 'income' ? cats.income : cats.expense).map(c => c.name);
  let category = list.find(c => c.toLowerCase() === String(x.category || '').toLowerCase()) || (type === 'transfer' ? 'Transfer' : (b.mode === 'umkm' && type === 'income' ? 'Penjualan' : list[list.length - 1]));
  const w = findW(x.wallet) || (b.mode === 'umkm' && type === 'income' ? wallets.find(w => w.kind === 'cash') : null) || wallets[0];
  const items = (x.items || []).map(i => { const p = db.rows('products').find(p => p.name.toLowerCase() === String(i.name).toLowerCase()); return { name: p?.name || i.name, qty: Number(i.qty) || 1, price: Math.round(Number(i.price) || p?.price || 0), cost: p?.cost || 0, category: p?.category }; });
  const row = { type, amount: Math.round(Number(x.amount)), category, wallet_id: w?.id || null, to_wallet_id: type === 'transfer' ? findW(x.to_wallet)?.id || null : null, date: parseDate(x.date), note: x.note || '', merchant: x.merchant || '', items, source: 'voice' };
  if (b.mode === 'personal' && type === 'expense') row.kind = kindOf(b, category, db.rows('categories'));
  if (b.mode === 'umkm' && type === 'income') { const S = UMKM[b.sector] || UMKM.fnb; row.channel = S.channels[0]; row.method = 'Tunai'; const h = new Date(row.date).getHours(); row.division = h < 11 ? S.sessions[0] : h < 16 ? S.sessions[1] : S.sessions[2]; }
  if (b.mode === 'bendahara') row.ref_no = nextRef(type);
  return row;
}
