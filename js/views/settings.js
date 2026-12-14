// Pengaturan: tampilan, buku, akun & sinkron cloud, AI, notifikasi, anggota tim, cadangan data.
import * as db from '../db.js';
import { t, getLang, setLang } from '../i18n.js';
import { icon } from '../icons.js';
import { toast, confirmDialog, openSheet } from '../ui.js';
import { esc, download, pct } from '../util.js';
import { localKey, setLocalKey } from '../ai.js';
import { MODES, UMKM } from '../personas.js';

let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

export function render() {
  const b = db.book(), cfg = db.cloudConfig();
  const cloud = db.state.mode === 'cloud';
  const th = document.documentElement.dataset.theme;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const sec = (title, body) => `<section class="card"><div class="card-h"><div><div class="t">${title}</div></div></div>${body}</section>`;
  const line = (label, ctrl, sub = '') => `<div class="row" style="justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line);gap:14px;flex-wrap:wrap"><div><b>${label}</b>${sub ? `<div class="note">${sub}</div>` : ''}</div><div>${ctrl}</div></div>`;
  return `<div class="page-h"><h1>${t('Pengaturan')}</h1></div>
  <div class="grid g2" style="align-items:start">
  <div class="stack">
    ${sec(t('Tampilan'), line(t('Bahasa'), `<div class="pill"><button class="${getLang() === 'id' ? 'on' : ''}" data-setlang="id">Indonesia</button><button class="${getLang() === 'en' ? 'on' : ''}" data-setlang="en">English</button></div>`)
      + line(t('Tema'), `<div class="pill"><button class="${th === 'light' ? 'on' : ''}" data-settheme="light">${icon('sun', 15)} ${t('Terang')}</button><button class="${th === 'dark' ? 'on' : ''}" data-settheme="dark">${icon('moon', 15)} ${t('Gelap')}</button></div>`)
      + line(t('Pasang sebagai aplikasi'), `<button class="btn sm" data-install>${icon('download', 15)} ${t('Pasang')}</button>`, t('Tambahkan Moneva ke layar utama HP atau desktop.')))}

    ${sec(t('Buku aktif'), `<form data-book class="stack" style="gap:6px">
      <label class="field"><span>${t('Nama buku')}</span><input class="input" name="name" value="${esc(b.name)}"></label>
      <div class="note">${t('Mode')}: <b>${t(MODES[b.mode].label)}</b>${b.mode === 'umkm' ? ' · ' + t((UMKM[b.sector] || UMKM.fnb).label) : ''}</div>
      ${b.mode === 'personal' ? `<label class="field"><span>${t('Batas porsi belanja keinginan')} (${pct(b.settings?.wants_limit || 0.3)})</span><input type="range" min="0.1" max="0.6" step="0.05" name="wants_limit" value="${b.settings?.wants_limit || 0.3}"><small>${t('AI akan memberi peringatan bila belanja keinginan melewati batas ini.')}</small></label>` : ''}
      <div class="row wrap"><button class="btn primary">${t('Simpan')}</button>${b.mode === 'bendahara' ? `<button type="button" class="btn" data-org>${t('Data organisasi & LPJ')}</button>` : ''}<button type="button" class="btn" data-books>${icon('swap', 15)} ${t('Ganti / tambah buku')}</button></div></form>
      <hr class="sep"><div class="row wrap"><button class="btn danger sm" data-cleardata>${t('Kosongkan isi buku ini')}</button><button class="btn danger sm" data-delbook>${icon('trash', 14)} ${t('Hapus buku')}</button></div>`)}

    ${sec(t('Notifikasi & pengingat'), line(t('Status izin'), perm === 'granted' ? `<span class="badge need">${t('Diizinkan')}</span>` : perm === 'denied' ? `<span class="badge red">${t('Diblokir browser')}</span>` : perm === 'unsupported' ? `<span class="badge">${t('Tidak didukung')}</span>` : `<button class="btn sm primary" data-perm>${t('Izinkan')}</button>`,
      t('Pengingat jatuh tempo tagihan, jadwal menabung, dan peringatan belanja impulsif muncul saat Moneva dibuka atau berjalan di latar (aplikasi terpasang).'))
      + (perm === 'granted' ? `<button class="btn sm mt" data-testnotif>${t('Kirim notifikasi uji')}</button>` : ''))}
  </div>
  <div class="stack">
    ${sec(t('Akun & sinkron cloud'), cloud
      ? `${line(t('Masuk sebagai'), `<button class="btn sm" data-logout>${icon('logout', 15)} ${t('Keluar')}</button>`, esc(db.state.user?.email))}
         ${line(t('Sinkronkan sekarang'), `<button class="btn sm" data-sync>${icon('cloud', 15)} ${t('Sinkron')}</button>`, t('Data otomatis tersimpan ke Supabase setiap ada perubahan.'))}
         ${line(t('Pindahkan data lokal'), `<button class="btn sm" data-upload>${icon('upload', 15)} ${t('Unggah')}</button>`, t('Salin buku yang dulu dibuat tanpa akun ke akun ini.'))}
         ${b.mode !== 'personal' ? `<div class="caps mt">${t('Anggota tim buku ini')}</div><div data-members class="list"><div class="loading"><span class="spinner"></span></div></div>
           <form data-invite class="row mt"><input class="input grow" type="email" name="email" placeholder="${t('email anggota (sudah punya akun Moneva)')}" required><select class="input" name="role" style="width:auto"><option value="editor">${t('Editor')}</option><option value="viewer">${t('Lihat saja')}</option></select><button class="btn primary">${t('Undang')}</button></form>` : ''}`
      : `<p class="note" style="margin-top:0">${t('Saat ini Moneva berjalan dalam mode lokal: data hanya ada di perangkat ini. Hubungkan ke Supabase agar data tersinkron di HP & laptop, bisa dibagikan ke tim, dan fitur AI berjalan aman lewat server.')}</p>
        <form data-cloud><label class="field"><span>Supabase URL</span><input class="input" name="url" value="${esc(cfg.url)}" placeholder="https://xxxx.supabase.co"></label>
        <label class="field"><span>Anon public key</span><input class="input" name="key" value="${esc(cfg.key)}" placeholder="eyJhbGciOi…"></label>
        <div class="row"><button class="btn primary grow">${icon('cloud', 16)} ${t('Simpan & masuk')}</button></div></form>`)}

    ${sec(t('Kecerdasan buatan (Gemini)'), cloud
      ? `<div class="alert ok">${icon('check', 18)}<div><b>${t('AI aktif lewat server')}</b><p>${t('Scan struk, perintah suara, split bill, refleksi jurnal, dan asisten memakai Edge Function Supabase. API key aman di server.')}</p></div></div>`
      : `<p class="note" style="margin-top:0">${t('Di mode lokal, kamu bisa memakai API key Gemini pribadimu (gratis dari Google AI Studio). Key hanya disimpan di perangkat ini dan dikirim langsung ke Google.')}</p>
        <form data-ai class="row"><input class="input grow" name="key" type="password" value="${esc(localKey())}" placeholder="AIza…" autocomplete="off"><button class="btn primary">${t('Simpan')}</button></form>
        <p class="note"><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">${t('Buat API key di Google AI Studio')}</a> · ${localKey() ? `<span class="badge need">${t('Key tersimpan')}</span>` : `<span class="badge">${t('Belum ada key')}</span>`}</p>`)}

    ${sec(t('Cadangan data'), line(t('Unduh cadangan'), `<button class="btn sm" data-backup>${icon('download', 15)} JSON</button>`, t('Semua buku & transaksi dalam satu file.'))
      + line(t('Pulihkan dari file'), `<label class="btn sm">${icon('upload', 15)} ${t('Pilih file')}<input type="file" accept="application/json" hidden data-restore></label>`, t('Data dari file digabung dengan data yang ada.')))}

    <p class="note" style="text-align:center">Moneva · ${db.state.mode === 'cloud' ? 'Cloud' : t('Lokal')} · <a href="https://github.com/MonevaFinance/Moneva-Finance" target="_blank" rel="noopener">GitHub</a></p>
  </div></div>`;
}

export function mount(el) {
  const app = () => import('../app.js');
  el.querySelectorAll('[data-setlang]').forEach(x => x.onclick = async () => { setLang(x.dataset.setlang); (await app()).render(); });
  el.querySelectorAll('[data-settheme]').forEach(x => x.onclick = async () => { (await app()).setTheme(x.dataset.settheme); (await app()).render(); });
  el.querySelector('[data-install]').onclick = async () => {
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
    openSheet({ title: t('Pasang Moneva'), body: `<ul style="padding-left:18px;color:var(--text-2);display:grid;gap:8px;margin:0"><li><b>Android (Chrome)</b>: ${t('menu ⋮ → Tambahkan ke layar utama / Instal aplikasi')}</li><li><b>iPhone (Safari)</b>: ${t('tombol Bagikan → Tambah ke Layar Utama')}</li><li><b>Laptop (Chrome/Edge)</b>: ${t('ikon instal di bilah alamat')}</li></ul>` });
  };
  el.querySelector('[data-book]').onsubmit = async (e) => {
    e.preventDefault(); const b = db.book(); const E = e.target.elements;
    const settings = { ...(b.settings || {}) }; if (E.wants_limit) settings.wants_limit = Number(E.wants_limit.value);
    await db.updateBook(b.id, { name: E.name.value.trim() || b.name, settings }); toast(t('Tersimpan'));
  };
  el.querySelector('[data-org]')?.addEventListener('click', async () => (await import('./budget.js')).orgForm());
  el.querySelector('[data-books]').onclick = async () => (await app()).openBooks();
  el.querySelector('[data-cleardata]').onclick = async () => {
    if (!(await confirmDialog(t('Hapus semua transaksi, dompet, target, jurnal, dan tagihan di buku ini? Buku tetap ada. Tindakan ini tidak bisa dibatalkan.'), { ok: t('Kosongkan'), danger: true }))) return;
    try { await db.clearBook(db.state.bookId); toast(t('Buku dikosongkan')); } catch (err) { toast(err.message, 'err'); }
  };
  el.querySelector('[data-delbook]').onclick = async () => {
    const b = db.book();
    if (!(await confirmDialog(t('Hapus buku "{n}" beserta seluruh isinya secara permanen?', { n: b.name }), { ok: t('Hapus permanen'), danger: true }))) return;
    await db.removeBook(b.id); location.hash = '#/dashboard'; (await app()).render();
  };
  el.querySelector('[data-perm]')?.addEventListener('click', async () => { await Notification.requestPermission(); (await app()).render(); });
  el.querySelector('[data-testnotif]')?.addEventListener('click', async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    const o = { body: t('Notifikasi Moneva berfungsi dengan baik.'), icon: 'assets/icons/icon-192.png' };
    if (reg) reg.showNotification('Moneva', o); else new Notification('Moneva', o);
  });
  el.querySelector('[data-cloud]')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const E = e.target.elements;
    if (!/^https:\/\/.+/.test(E.url.value.trim()) || E.key.value.trim().length < 20) { toast(t('URL atau key Supabase tidak valid'), 'err'); return; }
    db.setCloudConfig(E.url.value, E.key.value);
    localStorage.setItem('moneva.useCloud', '1');
    (await import('./auth.js')).show(document.getElementById('app'));
  });
  el.querySelector('[data-logout]')?.addEventListener('click', async () => { await db.signOut(); toast(t('Kamu sudah keluar')); });
  el.querySelector('[data-sync]')?.addEventListener('click', async () => { try { await db.pullCloud(); toast(t('Tersinkron')); } catch (e) { toast(e.message, 'err'); } });
  el.querySelector('[data-upload]')?.addEventListener('click', async () => { try { const n = await db.uploadLocalToCloud(); toast(n ? t('{n} buku lokal dipindahkan ke akun', { n }) : t('Tidak ada data lokal')); } catch (e) { toast(e.message, 'err'); } });
  el.querySelector('[data-ai]')?.addEventListener('submit', (e) => { e.preventDefault(); setLocalKey(e.target.elements.key.value); toast(t('API key disimpan di perangkat ini')); app().then(a => a.render()); });
  el.querySelector('[data-backup]').onclick = () => download(`moneva-cadangan-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify(db.snapshot())], { type: 'application/json' }));
  el.querySelector('[data-restore]').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { await db.restore(JSON.parse(await f.text()), { merge: true }); toast(t('Data dipulihkan')); } catch (err) { toast(err.message, 'err'); }
  };
  const mem = el.querySelector('[data-members]');
  if (mem) {
    const b = db.book();
    const draw = async () => {
      try {
        const list = await db.listMembers(b.id);
        mem.innerHTML = list.map(m => `<div class="li"><span class="mid"><b>${esc(m.email)}</b><small>${esc(m.role)}</small></span>${m.role !== 'owner' && b.owner_id === db.state.user?.id ? `<button class="btn sm ghost" data-rm="${m.user_id}">${icon('close', 14)}</button>` : ''}</div>`).join('') || `<p class="muted">${t('Belum ada anggota lain.')}</p>`;
        mem.querySelectorAll('[data-rm]').forEach(x => x.onclick = async () => { await db.removeMember(b.id, x.dataset.rm); draw(); });
      } catch (err) { mem.innerHTML = `<p class="note">${esc(err.message)}</p>`; }
    };
    draw();
    el.querySelector('[data-invite]').onsubmit = async (e) => {
      e.preventDefault();
      try { await db.inviteMember(b.id, e.target.elements.email.value.trim(), e.target.elements.role.value); toast(t('Anggota ditambahkan')); e.target.reset(); draw(); } catch (err) { toast(err.message, 'err'); }
    };
  }
}
