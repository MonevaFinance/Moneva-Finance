// Moneva — titik masuk aplikasi: tema, bahasa, router, kerangka tampilan, notifikasi.
import * as db from './db.js';
import { t, getLang, setLang } from './i18n.js';
import { icon } from './icons.js';
import { logoMark } from './covers.js';
import { initTooltips, mountCharts } from './charts.js';
import { toast, openSheet } from './ui.js';
import { esc, fmtDate, rp } from './util.js';
import { upcomingBills, impulseWarnings } from './analytics.js';
import { MODES, UMKM } from './personas.js';
import { lowStock, openCredits, creditDue, creditLeft, stockOf } from './biz.js';

// ---------- tema ----------
export function getTheme() { return document.documentElement.dataset.theme || 'light'; }
export function setTheme(th) {
  document.documentElement.dataset.theme = th;
  try { localStorage.setItem('moneva.theme', th); } catch { /* */ }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', th === 'dark' ? '#140811' : '#F7F0EB');
}
setTheme(localStorage.getItem('moneva.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
setLang(getLang());

// ---------- rute ----------
const ROUTES = {
  dashboard: () => import('./views/dashboard.js'),
  tx: () => import('./views/transactions.js'),
  wallets: () => import('./views/wallets.js'),
  journal: () => import('./views/journal.js'),
  goals: () => import('./views/goals.js'),
  calendar: () => import('./views/calendar.js'),
  reports: () => import('./views/reports.js'),
  products: () => import('./views/products.js'),
  budget: () => import('./views/budget.js'),
  accounting: () => import('./views/accounting.js'),
  dues: () => import('./views/dues.js'),
  reimburse: () => import('./views/reimburse.js'),
  credits: () => import('./views/credits.js'),
  assistant: () => import('./views/assistant.js'),
  settings: () => import('./views/settings.js'),
};

export function navItems(book) {
  const m = book?.mode;
  const items = [
    ['dashboard', 'chart', t('Dashboard')],
    ['tx', 'list', t('Transaksi')],
    ['wallets', 'wallet', m === 'personal' ? t('Dompet & Pos') : t('Kas & Rekening')],
  ];
  if (m === 'personal') items.push(['journal', 'journal', t('Jurnal Mindful')], ['goals', 'target', t('Target Tabungan')]);
  if (m === 'umkm') items.push(['products', 'box', t((UMKM[book.sector] || UMKM.fnb).productLabel)], ['credits', 'people', t('Kasbon')]);
  if (m === 'bendahara') items.push(['budget', 'scale', t('Anggaran (RAB)')], ['dues', 'coins', t('Iuran Kas')], ['reimburse', 'receipt', t('Reimburse')]);
  if (m === 'bendahara' || m === 'umkm') items.push(['accounting', 'book', t('Akuntansi')]);
  items.push(['calendar', 'calendar', t('Kalender')], ['reports', 'file', t('Laporan & Excel')], ['assistant', 'spark', t('Mobi · Asisten AI')], ['settings', 'settings', t('Pengaturan')]);
  return items;
}

const root = document.getElementById('app');
let current = null, currentMod = null, showCoverNext = true;

export function route() { return (location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard'); }
export function go(r) { if (route() === r) render(); else location.hash = '#/' + r; }

async function render() {
  if (!db.state.ready) return;
  const b = db.book();
  if (!b) { (await import('./views/onboarding.js')).show(root); return; }
  if (/[?&](shared|import)=1/.test(location.hash)) showCoverNext = false;
  if (showCoverNext && sessionStorage.getItem('moneva.cover') !== '0') {
    showCoverNext = false; (await import('./views/cover.js')).show();
  }
  showCoverNext = false;
  const r = ROUTES[route()] ? route() : 'dashboard';
  shell(b, r);
  const main = root.querySelector('#view');
  try {
    const mod = await ROUTES[r]();
    if (route() !== r && ROUTES[route()]) return; // pengguna sudah pindah halaman
    currentMod = mod; current = r;
    main.innerHTML = mod.render();
    mountCharts(main);
    mod.mount?.(main);
    handleIntent();
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="card"><b>${t('Terjadi kesalahan saat memuat halaman.')}</b><p class="muted">${esc(e.message)}</p></div>`;
  }
}
export const rerender = () => render();

// file yang dibagikan ke Moneva (Web Share Target) atau pintasan "Import mutasi"
async function handleIntent() {
  const h = location.hash;
  if (!/[?&](shared|import)=1/.test(h)) return;
  history.replaceState(null, '', location.pathname + location.search + '#/' + route());
  if (/import=1/.test(h)) { (await import('./views/import.js')).openImport(); return; }
  try {
    const c = await caches.open('moneva-share'); const res = await c.match('shared-file'); if (!res) return;
    await c.delete('shared-file');
    const blob = await res.blob();
    const file = new File([blob], decodeURIComponent(res.headers.get('x-name') || 'file'), { type: res.headers.get('content-type') || blob.type });
    if (file.type.startsWith('image/') && !/mutasi|statement|riwayat|history/i.test(file.name)) (await import('./views/input.js')).openScan({ file });
    else (await import('./views/import.js')).openImport(file);
  } catch (e) { console.warn('Berkas yang dibagikan tidak bisa dibuka', e); }
}

// angka penanda di menu: stok menipis, kasbon jatuh tempo, reimburse menunggu
function navBadges(b) {
  const o = {};
  if (b.mode === 'umkm') { o.products = lowStock().length; o.credits = openCredits().filter(c => ['overdue', 'soon'].includes(creditDue(c))).length; }
  if (b.mode === 'bendahara') o.reimburse = db.rows('reimbursements').filter(r => r.status === 'pending').length;
  return o;
}

function shell(b, r) {
  const items = navItems(b);
  const warns = b.mode === 'personal' ? impulseWarnings().length : 0;
  const due = upcomingBills(7).filter(x => x.days <= (x.bill.remind_days ?? 3)).length;
  const badges = navBadges(b);
  const bell = warns + due + (badges.products || 0) + (badges.credits || 0) + (badges.reimburse || 0);
  const th = getTheme(), lang = getLang();
  const sector = b.mode === 'umkm' ? ' · ' + t((UMKM[b.sector] || UMKM.fnb).label) : '';
  const mobileNav = [
    ['dashboard', 'home', t('Beranda')], ['tx', 'list', t('Transaksi')], ['add'],
    [b.mode === 'personal' ? 'journal' : b.mode === 'umkm' ? 'products' : 'budget', b.mode === 'personal' ? 'journal' : b.mode === 'umkm' ? 'box' : 'scale', b.mode === 'personal' ? t('Mindful') : b.mode === 'umkm' ? t((UMKM[b.sector] || UMKM.fnb).productLabel) : t('Anggaran')],
    ['more', 'menu', t('Lainnya')],
  ];
  root.innerHTML = `<div class="app">
    <aside class="side" aria-label="${t('Navigasi')}">
      <a class="brand" href="#/dashboard">${logoMark(34)}<span class="name">Mone<i>va</i></span></a>
      <button class="btn primary add-btn" data-act="add">${icon('plus', 18)} ${t('Catat transaksi')}</button>
      ${items.map(([k, ic, label]) => `<a class="navlink ${k === r ? 'on' : ''}" href="#/${k}">${icon(ic, 19)}<span>${esc(label)}</span>${k === 'assistant' && warns ? `<span class="badge red">${warns}</span>` : badges[k] ? `<span class="badge red">${badges[k]}</span>` : ''}</a>`).join('')}
      <div class="foot">
        <div class="caps" style="margin:0 10px 6px">${db.state.mode === 'cloud' ? t('Tersinkron') : t('Mode lokal')}</div>
        <div class="note" style="margin:0 10px">${db.state.mode === 'cloud' ? esc(db.state.user?.email || '') : t('Data tersimpan di perangkat ini')}</div>
      </div>
    </aside>
    <div class="main">
      <header class="topbar">
        <a class="brand" href="#/dashboard">${logoMark(30)}<span class="name">Mone<i>va</i></span></a>
        <span class="sep"></span>
        <button class="book-btn" data-act="books" title="${t('Ganti buku / mode')}"><span class="book-name">${esc(b.name)}</span>${icon('chevronD', 16)}</button>
        <span class="caps hide-sm" style="white-space:nowrap">${t(MODES[b.mode].label)}${esc(sector)}</span>
        <span class="spacer"></span>
        <div class="tools">
          <button class="icon-btn hide-sm" data-act="cover" title="${t('Sampul')}" aria-label="${t('Sampul')}">${icon('home', 18)}</button>
          <button class="icon-btn" data-act="notif" aria-label="${t('Notifikasi')}">${icon('bell', 18)}${bell ? '<span class="dot"></span>' : ''}</button>
          <div class="pill" role="group" aria-label="${t('Bahasa')}"><button class="${lang === 'id' ? 'on' : ''}" data-lang="id">ID</button><button class="${lang === 'en' ? 'on' : ''}" data-lang="en">EN</button></div>
          <div class="pill" role="group" aria-label="${t('Tema')}"><button class="${th === 'light' ? 'on' : ''}" data-th="light">${icon('sun', 15)}<span class="lbl">${t('Terang')}</span></button><button class="${th === 'dark' ? 'on' : ''}" data-th="dark">${icon('moon', 15)}<span class="lbl">${t('Gelap')}</span></button></div>
        </div>
      </header>
      <main id="view"><div class="loading"><span class="spinner"></span></div></main>
    </div>
    <nav class="bottom-nav" aria-label="${t('Navigasi')}">
      ${mobileNav.map(([k, ic, label]) => k === 'add' ? `<button class="fab" data-act="add" aria-label="${t('Catat transaksi')}">${icon('plus', 26)}</button>`
        : k === 'more' ? `<button data-act="more" class="${!['dashboard', 'tx', 'journal', 'products', 'budget'].includes(r) ? 'on' : ''}">${icon(ic, 22)}<span>${esc(label)}</span></button>`
          : `<a href="#/${k}" class="${k === r ? 'on' : ''}">${icon(ic, 22)}<span>${esc(label)}</span></a>`).join('')}
    </nav>
  </div>`;
}

// ---------- aksi global ----------
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act],[data-lang],[data-th]');
  if (!el || !root.contains(el) && !el.closest('.cover')) return;
  if (el.dataset.lang) { setLang(el.dataset.lang); render(); document.querySelector('.cover') && (await import('./views/cover.js')).show(); return; }
  if (el.dataset.th && !el.closest('.sheet')) { setTheme(el.dataset.th); render(); const cv = document.querySelector('.cover'); if (cv) (await import('./views/cover.js')).show(); return; }
  const act = el.dataset.act;
  if (act === 'add') (await import('./views/input.js')).openQuick();
  else if (act === 'cover') (await import('./views/cover.js')).show();
  else if (act === 'books') openBooks();
  else if (act === 'notif') openNotifications();
  else if (act === 'more') openMore();
});

function openMore() {
  const b = db.book();
  const items = navItems(b);
  openSheet({
    title: t('Menu'),
    body: `<div class="list">${items.map(([k, ic, label]) => `<a class="li click" href="#/${k}" data-go style="text-decoration:none;color:inherit"><span class="av" style="background:var(--surface-3);color:var(--primary)">${icon(ic, 20)}</span><span class="mid"><b>${esc(label)}</b></span>${icon('chevronR', 18)}</a>`).join('')}
      <a class="li click" data-cover style="cursor:pointer"><span class="av" style="background:var(--surface-3);color:var(--primary)">${icon('home', 20)}</span><span class="mid"><b>${t('Lihat sampul')}</b></span>${icon('chevronR', 18)}</a></div>`,
    onMount: (el, close) => {
      el.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', close));
      el.querySelector('[data-cover]').onclick = async () => { close(); (await import('./views/cover.js')).show(); };
    },
  });
}

export function openBooks() {
  const books = db.state.books;
  openSheet({
    title: t('Buku keuangan'),
    body: `<p class="note" style="margin-top:-6px">${t('Satu aplikasi untuk semua peran. Pindah antar buku Personal, Bendahara, dan UMKM kapan saja.')}</p>
    <div class="list">${books.map(b => `<button class="li click" data-book="${b.id}" style="width:100%;border:0;background:none;text-align:left">
      <span class="av" style="background:${b.mode === 'personal' ? 'var(--c1)' : b.mode === 'bendahara' ? 'var(--c2)' : 'var(--c3)'}">${icon(MODES[b.mode].icon, 20)}</span>
      <span class="mid"><b>${esc(b.name)}</b><small>${t(MODES[b.mode].label)}${b.mode === 'umkm' ? ' · ' + t((UMKM[b.sector] || UMKM.fnb).label) : ''}</small></span>
      ${b.id === db.state.bookId ? `<span class="badge ai">${t('Aktif')}</span>` : icon('chevronR', 18)}</button>`).join('')}</div>
    <button class="btn block mt" data-new>${icon('plus', 18)} ${t('Tambah buku baru')}</button>`,
    onMount: (el, close) => {
      el.querySelectorAll('[data-book]').forEach(x => x.onclick = () => { db.switchBook(x.dataset.book); close(); showCoverNext = true; sessionStorage.removeItem('moneva.cover'); go('dashboard'); render(); });
      el.querySelector('[data-new]').onclick = async () => { close(); (await import('./views/onboarding.js')).newBook(); };
    },
  });
}

function extraAlerts(b) {
  let h = '';
  if (b.mode === 'umkm') {
    const low = lowStock();
    if (low.length) h += `<a class="alert" href="#/products" data-go style="text-decoration:none;color:inherit">${icon('box', 20)}<div><b>${t('{n} barang perlu restock', { n: low.length })}</b><p>${esc(low.slice(0, 5).map(p => `${p.name} (${stockOf(p)})`).join(', '))}</p></div></a>`;
    const cr = openCredits().filter(c => ['overdue', 'soon'].includes(creditDue(c)));
    if (cr.length) h += `<a class="alert" href="#/credits" data-go style="text-decoration:none;color:inherit">${icon('people', 20)}<div><b>${t('{n} kasbon jatuh tempo', { n: cr.length })}</b><p>${esc(cr.slice(0, 4).map(c => `${c.customer} ${rp(creditLeft(c))}`).join(', '))}</p></div></a>`;
  }
  if (b.mode === 'bendahara') {
    const n = db.rows('reimbursements').filter(r => r.status === 'pending').length;
    if (n) h += `<a class="alert info" href="#/reimburse" data-go style="text-decoration:none;color:inherit">${icon('receipt', 20)}<div><b>${t('{n} pengajuan reimburse menunggu', { n })}</b><p>${t('Periksa nota lalu setujui atau tolak.')}</p></div></a>`;
  }
  return h;
}

function openNotifications() {
  const b = db.book();
  const bills = upcomingBills(14);
  const warns = b.mode === 'personal' ? impulseWarnings() : [];
  const kindLbl = { bill: t('Tagihan'), installment: t('Cicilan'), debt: t('Utang'), receivable: t('Piutang') };
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
  openSheet({
    title: t('Notifikasi'),
    body: `${perm === 'default' ? `<div class="alert info">${icon('bell', 20)}<div><b>${t('Aktifkan pengingat')}</b><p>${t('Izinkan notifikasi agar Moneva bisa mengingatkan jatuh tempo tagihan dan target tabungan.')}</p><button class="btn sm primary mt" data-perm>${t('Izinkan notifikasi')}</button></div></div>` : ''}
      ${warns.map(w => `<div class="alert">${icon('alert', 20)}<div><b>${esc(w.title)}</b><p>${esc(w.text)}</p></div></div>`).join('')}
      ${extraAlerts(b)}
      <div class="caps" style="margin:14px 0 4px">${t('Jatuh tempo 14 hari ke depan')}</div>
      ${bills.length ? `<div class="list">${bills.map(x => `<a class="li click" href="#/calendar" data-go style="text-decoration:none;color:inherit"><span class="av" style="background:${x.days < 0 ? 'var(--danger)' : x.days <= 3 ? 'var(--terra)' : 'var(--c2)'}">${icon('calendar', 18)}</span><span class="mid"><b>${esc(x.bill.title)}</b><small>${kindLbl[x.bill.kind] || ''} · ${fmtDate(x.date)} · ${x.days < 0 ? t('terlambat {n} hari', { n: -x.days }) : x.days === 0 ? t('hari ini') : t('{n} hari lagi', { n: x.days })}</small></span><span class="amt num">${rp(x.bill.amount)}</span></a>`).join('')}</div>` : `<p class="muted">${t('Tidak ada tagihan dalam waktu dekat.')}</p>`}`,
    onMount: (el, close) => {
      el.querySelector('[data-perm]')?.addEventListener('click', async () => { await Notification.requestPermission(); close(); checkReminders(true); });
      el.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', close));
    },
  });
}

// ---------- pengingat (notifikasi sistem saat aplikasi dibuka) ----------
async function notify(title, body, tag) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const key = 'moneva.notified.' + tag;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification(title, { body, tag, icon: 'assets/icons/icon-192.png', badge: 'assets/icons/icon-192.png' });
    else new Notification(title, { body, tag });
  } catch { /* */ }
}
export function checkReminders() {
  const b = db.book(); if (!b) return;
  const today = new Date().toISOString().slice(0, 10);
  for (const x of upcomingBills(7)) {
    if (x.days <= (x.bill.remind_days ?? 3)) notify(`${x.bill.title} · ${rp(x.bill.amount)}`, x.days < 0 ? t('Sudah lewat jatuh tempo {n} hari.', { n: -x.days }) : x.days === 0 ? t('Jatuh tempo hari ini.') : t('Jatuh tempo {n} hari lagi ({d}).', { n: x.days, d: fmtDate(x.date) }), `bill-${x.bill.id}-${today}`);
  }
  if (b.mode === 'umkm') {
    for (const p of lowStock()) notify(t('Stok {p} menipis', { p: p.name }), t('Sisa {n}. Saatnya restock sebelum habis.', { n: stockOf(p) }), `stock-${p.id}-${today}`);
    for (const c of openCredits().filter(c => creditDue(c) === 'overdue')) notify(t('Kasbon {n} lewat jatuh tempo', { n: c.customer }), rp(creditLeft(c)), `credit-${c.id}-${today}`);
  }
  if (b.mode === 'personal') {
    for (const w of impulseWarnings()) notify('Moneva · ' + w.title, w.text, `warn-${w.id}`);
    const d = new Date();
    for (const g of db.rows('goals').filter(g => !g.done && g.remind && g.remind !== 'none')) {
      const hit = g.remind === 'weekly' ? d.getDay() === (g.remind_day ?? 5) % 7 : d.getDate() === (g.remind_day || 1);
      if (hit) notify(t('Waktunya menabung: {g}', { g: g.name }), t('Sisihkan sedikit hari ini supaya target tetap di jalur.'), `goal-${g.id}-${today}`);
    }
  }
}

// ---------- mulai ----------
window.addEventListener('hashchange', render);
let dataTimer = null;
db.onChange((what) => {
  if (what === 'error') { toast(t('Gagal menyimpan ke server. Periksa koneksi internet.'), 'err'); return; }
  if (what === 'init') return;
  clearTimeout(dataTimer);
  dataTimer = setTimeout(() => { const y = scrollY; render().then(() => scrollTo(0, y)); }, 80);
});

(async function boot() {
  initTooltips();
  await db.init();
  if (!db.state.books.length && db.state.mode === 'local' && db.cloudConfigured() && localStorage.getItem('moneva.useCloud') === '1') {
    (await import('./views/auth.js')).show(root); return;
  }
  render();
  checkReminders();
  setInterval(checkReminders, 60 * 60 * 1000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { /* */ });
})();

window.addEventListener('beforeunload', () => db.flush());
export { render };
