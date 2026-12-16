// Onboarding: sampul minimalis → pilih mode → (sektor UMKM) → nama buku & data contoh.
import * as db from '../db.js';
import { t, getLang } from '../i18n.js';
import { icon, art } from '../icons.js';
import { logoFull, star } from '../covers.js';
import { esc, uid } from '../util.js';
import { PERSONAL, BENDAHARA, UMKM, PALETTE } from '../personas.js';
import { seedBook } from '../seed.js';
import { toast } from '../ui.js';

let st = { step: 0, mode: null, sector: null, adding: false };

export function show(root, opts = {}) {
  st = { step: opts.adding ? 1 : 0, mode: null, sector: null, adding: !!opts.adding, name: '', org: '', event: '', seed: true };
  draw(root);
}
export function newBook() {
  const root = document.getElementById('app');
  show(root, { adding: true });
  scrollTo(0, 0);
}

function draw(root) {
  const th = document.documentElement.dataset.theme, lang = getLang();
  const tools = `<div class="row" style="justify-content:center;gap:8px;margin-bottom:18px">
    <div class="pill"><button class="${lang === 'id' ? 'on' : ''}" data-l="id">ID</button><button class="${lang === 'en' ? 'on' : ''}" data-l="en">EN</button></div>
    <div class="pill"><button class="${th === 'light' ? 'on' : ''}" data-t="light">${icon('sun', 15)}<span class="lbl">${t('Terang')}</span></button><button class="${th === 'dark' ? 'on' : ''}" data-t="dark">${icon('moon', 15)}<span class="lbl">${t('Gelap')}</span></button></div></div>`;
  const steps = `<div class="steps">${[1, 2, 3].map(i => `<i class="${st.step >= i ? 'on' : ''}"></i>`).join('')}</div>`;
  let body = '';
  if (st.step === 0) {
    body = `<div class="hero">${logoFull()}<h1 class="sr">Moneva</h1><div class="orn-line">${star(16)}</div>
      <p>${t('Satu platform untuk keuangan pribadi, kas organisasi, dan pembukuan usaha. Catat lewat foto struk atau suara, kenali pola belanja emosionalmu, dan terima laporan Excel yang tersusun otomatis.')}</p></div>
      <div class="grid g3 mb">
        ${feature('camera', t('Pencatatan Praktis'), t('Scan struk, perintah suara, dan split bill.'))}
        ${feature('heart', t('Mindful finance'), t('Jurnal emosi & peringatan belanja impulsif.'))}
        ${feature('file', t('Laporan Otomatis'), t('Dashboard interaktif & Excel siap pakai.'))}
      </div>
      <div class="stack" style="max-width:380px;margin:0 auto">
        <button class="btn primary block" data-next>${t('Mulai sekarang')} ${icon('chevronR', 18)}</button>
        ${db.cloudConfigured() ? `<button class="btn block" data-auth>${icon('cloud', 18)} ${t('Masuk / daftar akun (sinkron antar perangkat)')}</button>` : ''}
        <p class="note" style="text-align:center">${db.cloudConfigured() ? t('Tanpa akun, data disimpan di perangkat ini dan bisa dipindahkan ke akun nanti.') : t('Data disimpan aman di perangkat ini. Sinkron cloud bisa diaktifkan di Pengaturan.')}</p>
      </div>`;
  } else if (st.step === 1) {
    body = `<div class="hero"><h1 style="font-size:44px">${t('Pilih peranmu')}</h1><p>${t('Kamu bisa menambah buku lain dengan mode berbeda kapan saja.')}</p></div>${steps}
      <div class="choices">
        ${choice('personal', 'piggy', t('Personal'), t('Uang pribadi, pos jajan/tabungan, jurnal emosi, target menabung.'))}
        ${choice('bendahara', 'scale', t('Bendahara'), t('Kas organisasi, UKM, kepanitiaan: RAB, buku kas, buku besar, LPJ.'))}
        ${choice('umkm', 'basket', t('UMKM'), t('Penjualan, produk, margin, channel, dan rekomendasi langkah bisnis.'))}
      </div>
      <div class="row mt" style="justify-content:space-between">
        <button class="btn ghost" data-back>${icon('chevronL', 18)} ${st.adding ? t('Batal') : t('Kembali')}</button>
        <button class="btn primary" data-next ${st.mode ? '' : 'disabled'}>${t('Lanjut')} ${icon('chevronR', 18)}</button></div>`;
  } else if (st.step === 2 && st.mode === 'umkm' && !st.sector) {
    body = `<div class="hero"><h1 style="font-size:44px">${t('Bidang usahamu')}</h1><p>${t('Kategori, channel penjualan, dan grafik akan disesuaikan.')}</p></div>${steps}
      <div class="choices">
        ${choice('fnb', 'bell', t('Kuliner (F&B)'), t('Warung, rumah makan, kafe, katering.'), 'sector')}
        ${choice('retail', 'basket', t('Retail & Toko Online'), t('Fashion, wastra, kerajinan, toko marketplace.'), 'sector')}
        ${choice('jasa', 'register', t('Jasa'), t('Laundry, salon, bengkel, desain, les.'), 'sector')}
      </div>
      <div class="row mt" style="justify-content:space-between"><button class="btn ghost" data-back>${icon('chevronL', 18)} ${t('Kembali')}</button><span></span></div>`;
  } else {
    const def = st.mode === 'personal' ? t('Keuangan Pribadi') : st.mode === 'bendahara' ? t('Kas Kepanitiaan') : st.sector === 'fnb' ? t('Rumah Makan Saya') : st.sector === 'retail' ? t('Toko Saya') : t('Usaha Jasa Saya');
    body = `<div class="hero"><h1 style="font-size:44px">${t('Beri nama bukumu')}</h1></div>${steps}
      <form class="card" style="max-width:520px;margin:0 auto" data-form>
        <label class="field"><span>${st.mode === 'umkm' ? t('Nama usaha') : st.mode === 'bendahara' ? t('Nama buku kas') : t('Nama buku')}</span><input class="input" name="name" required value="${esc(st.name || def)}" autofocus></label>
        ${st.mode === 'bendahara' ? `<label class="field"><span>${t('Organisasi / UKM')}</span><input class="input" name="org" placeholder="${t('mis. BEM Fakultas Ekonomi')}"></label>
          <label class="field"><span>${t('Kegiatan / kepanitiaan')}</span><input class="input" name="event" placeholder="${t('mis. Dies Natalis 2026')}"></label>` : ''}
        ${st.mode === 'personal' ? `<label class="field"><span>${t('Pemasukan bulanan (perkiraan)')}</span><input class="input" name="income" inputmode="numeric" placeholder="Rp 5.000.000"></label>` : ''}
        <label class="row" style="justify-content:space-between;margin:6px 0 14px"><span><b>${t('Isi dengan data contoh')}</b><br><small class="muted">${t('Agar grafik langsung terlihat. Bisa dihapus kapan saja di Pengaturan.')}</small></span>
          <span class="toggle"><input type="checkbox" name="seed" ${st.seed ? 'checked' : ''}><span></span></span></label>
        <div class="row"><button type="button" class="btn ghost" data-back>${icon('chevronL', 18)} ${t('Kembali')}</button><button class="btn primary grow" type="submit">${t('Buat buku')} ${icon('check', 18)}</button></div>
      </form>`;
  }
  root.innerHTML = `<div class="onb"><div class="box">${tools}${body}</div></div>`;
  bind(root);
}

const feature = (ic, title, text) => `<div class="card" style="display:flex;gap:12px;align-items:flex-start"><span class="av" style="width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--surface-3);color:var(--primary);flex:none">${icon(ic, 20)}</span><div><b>${esc(title)}</b><div class="note">${esc(text)}</div></div></div>`;
const choice = (key, a, title, text, field = 'mode') => `<button type="button" class="choice ${st[field] === key ? 'on' : ''}" data-${field}="${key}">${art(a, 56)}<b>${esc(title)}</b><small>${esc(text)}</small></button>`;

function bind(root) {
  const $ = (s) => root.querySelector(s);
  root.querySelectorAll('[data-l]').forEach(b => b.onclick = async () => { (await import('../i18n.js')).setLang(b.dataset.l); draw(root); });
  root.querySelectorAll('[data-t]').forEach(b => b.onclick = async () => { (await import('../app.js')).setTheme(b.dataset.t); draw(root); });
  root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { st.mode = b.dataset.mode; st.sector = null; draw(root); });
  root.querySelectorAll('[data-sector]').forEach(b => b.onclick = () => { st.sector = b.dataset.sector; st.step = 3; draw(root); });
  $('[data-next]')?.addEventListener('click', () => { st.step = st.step === 0 ? 1 : 2; draw(root); });
  $('[data-auth]')?.addEventListener('click', async () => (await import('./auth.js')).show(root));
  $('[data-back]')?.addEventListener('click', async () => {
    if (st.step === 1 && st.adding) { (await import('../app.js')).render(); return; }
    if (st.step === 3 && st.mode === 'umkm') { st.sector = null; st.step = 2; }
    else st.step = Math.max(0, st.step - 1);
    draw(root);
  });
  $('[data-form]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>`;
    try {
      const E = f.elements;
      await createBook({ name: E.name.value.trim(), org: E.org?.value.trim(), event: E.event?.value.trim(), income: E.income?.value, seed: E.seed.checked });
      sessionStorage.removeItem('moneva.cover');
      location.hash = '#/dashboard';
      const app = await import('../app.js'); app.render();
      (await import('./cover.js')).show();
    } catch (err) {
      console.error(err); toast(err.message || t('Gagal membuat buku'), 'err'); btn.disabled = false; btn.textContent = t('Buat buku');
    }
  });
}

async function createBook({ name, org, event, income, seed }) {
  const settings = {};
  if (st.mode === 'bendahara') Object.assign(settings, { org_name: org || '', event: event || '' });
  if (st.mode === 'personal') Object.assign(settings, { wants_limit: 0.3, monthly_income: Number(String(income || '').replace(/\D/g, '')) || 0 });
  const book = await db.addBook({ name, mode: st.mode, sector: st.mode === 'umkm' ? st.sector : null, settings });
  if (seed) {
    const data = seedBook(book);
    if (data.settings) await db.updateBook(book.id, { settings: { ...data.settings, ...Object.fromEntries(Object.entries(settings).filter(([, v]) => v)) } });
    for (const tbl of ['wallets', 'pockets', 'products', 'goals', 'budgets', 'bills', 'wishes', 'journals', 'transactions', 'ledger', 'members', 'reimbursements', 'credits']) {
      if (data[tbl]?.length) await db.addMany(tbl, data[tbl]);
    }
  } else {
    const B = book.id;
    if (st.mode === 'personal') {
      await db.addMany('wallets', PERSONAL.wallets.map(([n, k], i) => ({ id: uid(), book_id: B, name: n, kind: k, opening: 0, color: PALETTE[i], archived: false })));
      await db.addMany('pockets', PERSONAL.pockets.slice(0, 3).map(([n, b, c]) => ({ id: uid(), book_id: B, name: n, budget: b, color: c, icon: 'pocket', archived: false })));
    } else if (st.mode === 'bendahara') {
      await db.addMany('wallets', BENDAHARA.wallets.map(([n, k], i) => ({ id: uid(), book_id: B, name: n, kind: k, opening: 0, color: PALETTE[i], archived: false })));
    } else {
      await db.addMany('wallets', [['Kas Laci', 'cash'], ['Rekening Usaha', 'bank'], ['QRIS & E-Wallet', 'ewallet']].map(([n, k], i) => ({ id: uid(), book_id: B, name: n, kind: k, opening: 0, color: PALETTE[i], archived: false })));
      await db.addMany('products', UMKM[st.sector].products.slice(0, 6).map(([n, c, p, h]) => ({ id: uid(), book_id: B, name: n, category: c, price: p, cost: h, archived: false })));
    }
  }
}
