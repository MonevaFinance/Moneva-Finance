// Halaman publik Moneva (tanpa akun):
//   share.html#t=<token>  → laporan transparansi kas (baca-saja)
//   share.html#r=<token>  → formulir pengajuan reimburse
import { CONFIG } from './config.js';
import { t, getLang, setLang } from './i18n.js';
import { esc, rp, rpShort, fmtDate, compressImage, uid } from './util.js';
import { chart, mountCharts, initTooltips } from './charts.js';
import { logoFull } from './covers.js';
import { BENDAHARA } from './personas.js';

const app = document.getElementById('app');
const unfmt = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0;
const fmtIn = (v) => (v ? Number(v).toLocaleString('id-ID') : '');
let sb = null;
async function client() {
  if (sb) return sb;
  const mod = await import(CONFIG.SUPABASE_JS);
  sb = mod.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  return sb;
}
const params = new URLSearchParams(location.hash.slice(1));
const shell = (inner) => `<div class="pub"><header class="pub-h">${logoFull()}<div class="pill"><button data-l="id" class="${getLang() === 'id' ? 'on' : ''}">ID</button><button data-l="en" class="${getLang() === 'en' ? 'on' : ''}">EN</button></div></header>${inner}
  <footer class="pub-f">${t('Dibuat dengan Moneva · halaman ini hanya bisa dibaca')}</footer></div>`;
const bindLang = () => app.querySelectorAll('[data-l]').forEach(x => x.onclick = () => { setLang(x.dataset.l); start(); });
const fail = (msg) => { app.innerHTML = shell(`<section class="card pub-msg"><img src="assets/brand/mobi.png" alt="" class="mobi-hero"><b>${esc(msg)}</b><p class="note">${t('Minta link terbaru ke bendahara.')}</p></section>`); bindLang(); };

async function report(token) {
  app.innerHTML = shell(`<div class="loading" style="min-height:50vh"><span class="spinner"></span></div>`); bindLang();
  let data;
  try { const c = await client(); const { data: d, error } = await c.rpc('public_cash_report', { p_token: token }); if (error) throw error; data = d; }
  catch (e) { console.warn(e); return fail(t('Laporan tidak dapat dimuat. Periksa koneksi internet.')); }
  if (!data) return fail(t('Link laporan tidak aktif atau sudah diganti.'));
  const B = data.book || {}; const bal = Number(data.opening) + Number(data.income) - Number(data.expense);
  const inc = data.by_category.filter(x => x.type === 'income'), exp = data.by_category.filter(x => x.type === 'expense');
  const tx = data.transactions || [];
  const colors = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)', 'var(--c8)'];
  let q = '', type = 'all';
  const rows = () => tx.filter(x => (type === 'all' || x.type === type) && (!q || `${x.note || ''} ${x.category || ''} ${x.division || ''}`.toLowerCase().includes(q)));
  const list = () => rows().slice(0, 300).map(x => `<tr><td>${fmtDate(x.date)}</td><td><b>${esc(x.note || t(x.category || ''))}</b><div class="note">${esc(t(x.category || ''))}${x.division ? ' · ' + esc(x.division) : ''}${x.ref_no ? ' · ' + esc(x.ref_no) : ''}</div></td><td class="n ${x.type === 'income' ? 'pos' : 'neg'}">${x.type === 'income' ? '+' : '−'}${rp(x.amount)}</td></tr>`).join('') || `<tr><td colspan="3" class="note center">${t('Tidak ada transaksi.')}</td></tr>`;
  app.innerHTML = shell(`<section class="pub-hero"><div class="caps">${t('Laporan Transparansi Kas')}</div><h1>${esc(B.org_name || B.name || '')}</h1>${B.event ? `<p class="lead">${esc(B.event)}${B.period ? ' · ' + esc(B.period) : ''}</p>` : ''}
      <p class="note">${t('Diperbarui {d}', { d: data.updated_at ? new Date(data.updated_at).toLocaleString(getLang() === 'en' ? 'en-GB' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-' })}${B.bendahara ? ' · ' + t('Bendahara: {n}', { n: esc(B.bendahara) }) : ''}</p></section>
    <div class="grid g3 pub-kpi"><div class="card kpi"><div class="meta"><div class="caps">${t('Saldo kas')}</div><div class="v num">${rp(bal)}</div></div></div>
      <div class="card kpi"><div class="meta"><div class="caps">${t('Total pemasukan')}</div><div class="v num pos">${rp(data.income)}</div></div></div>
      <div class="card kpi"><div class="meta"><div class="caps">${t('Total pengeluaran')}</div><div class="v num neg">${rp(data.expense)}</div></div></div></div>
    <div class="grid g2 mt">
      <section class="card"><div class="card-h"><div class="t">${t('Sumber Pemasukan')}</div></div>${inc.length ? chart('donut', { items: inc.map((x, i) => ({ label: t(x.category), value: Number(x.total), color: colors[i % 8] })), center: { value: rpShort(data.income), label: t('total masuk') } }) : `<p class="note">${t('Belum ada pemasukan.')}</p>`}</section>
      <section class="card"><div class="card-h"><div class="t">${t('Pengeluaran per Bidang')}</div></div>${data.by_division.length ? chart('hbar', { items: data.by_division.map((x, i) => ({ label: x.division, value: Number(x.total), color: colors[(i + 2) % 8] })) }) : `<p class="note">${t('Belum ada pengeluaran.')}</p>`}</section>
    </div>
    <section class="card mt"><div class="card-h"><div class="t">${t('Pengeluaran per Akun')}</div></div>${exp.length ? chart('hbar', { items: exp.slice(0, 10).map((x, i) => ({ label: t(x.category), value: Number(x.total), color: colors[(i + 4) % 8] })) }) : ''}</section>
    <section class="card mt"><div class="card-h"><div><div class="t">${t('Daftar Transaksi')}</div><div class="s">${t('{n} transaksi terakhir', { n: tx.length })}</div></div></div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><input class="input grow" data-q placeholder="${t('Cari keterangan, akun, atau bidang…')}" style="min-width:200px">
        <div class="tabs sm"><button class="on" data-ty="all">${t('Semua')}</button><button data-ty="income">${t('Masuk')}</button><button data-ty="expense">${t('Keluar')}</button></div></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>${t('Tanggal')}</th><th>${t('Keterangan')}</th><th class="n">${t('Nominal')}</th></tr></thead><tbody data-rows>${list()}</tbody></table></div></section>`);
  bindLang(); mountCharts(app); initTooltips();
  const body = app.querySelector('[data-rows]');
  app.querySelector('[data-q]').oninput = (e) => { q = e.target.value.trim().toLowerCase(); body.innerHTML = list(); };
  app.querySelectorAll('[data-ty]').forEach(x => x.onclick = () => { type = x.dataset.ty; app.querySelectorAll('[data-ty]').forEach(y => y.classList.toggle('on', y === x)); body.innerHTML = list(); });
}

async function form(token) {
  app.innerHTML = shell(`<div class="loading" style="min-height:50vh"><span class="spinner"></span></div>`); bindLang();
  let info;
  try { const c = await client(); const { data, error } = await c.rpc('reimburse_form_info', { p_token: token }); if (error) throw error; info = data; }
  catch (e) { console.warn(e); return fail(t('Formulir tidak dapat dimuat. Periksa koneksi internet.')); }
  if (!info) return fail(t('Link formulir tidak aktif atau sudah diganti.'));
  const divs = info.divisions?.length ? info.divisions : BENDAHARA.divisions;
  const saved = JSON.parse(localStorage.getItem('moneva.reimb.me') || '{}');
  app.innerHTML = shell(`<section class="pub-hero"><div class="caps">${t('Formulir Reimburse')}</div><h1>${esc(info.org_name || info.name)}</h1>${info.event ? `<p class="lead">${esc(info.event)}</p>` : ''}
      <p class="note">${t('Isi data di bawah dan lampirkan foto nota. Bendahara akan memeriksa lalu mencairkan dananya.')}</p></section>
    <form class="card pub-form" data-f>
      <div class="cols-2"><label class="field"><span>${t('Nama lengkap')} *</span><input class="input" name="name" required maxlength="80" value="${esc(saved.name || '')}"></label>
      <label class="field"><span>${t('No. WhatsApp')}</span><input class="input" name="phone" inputmode="tel" maxlength="30" placeholder="08…" value="${esc(saved.phone || '')}"></label></div>
      <div class="cols-2"><label class="field"><span>${t('Nominal')} *</span><input class="input num" name="amount" inputmode="numeric" required placeholder="Rp"></label>
      <label class="field"><span>${t('Tanggal belanja')}</span><input class="input" type="date" name="date" value="${new Date().toISOString().slice(0, 10)}"></label></div>
      <label class="field"><span>${t('Bidang')}</span><select class="input" name="division">${divs.map(d => `<option>${esc(d)}</option>`).join('')}</select></label>
      <label class="field"><span>${t('Keterangan')} *</span><textarea class="input" name="note" rows="3" maxlength="500" required placeholder="${t('mis. Beli 3 rim kertas untuk sertifikat')}"></textarea></label>
      <label class="field"><span>${t('Foto nota')} *</span><input class="input" type="file" name="photo" accept="image/*" capture="environment" required></label>
      <div data-prev class="nota-prev hidden"></div>
      <button class="btn primary block mt" data-send>${t('Kirim pengajuan')}</button>
      <p class="note center">${t('Data hanya dikirim ke bendahara {o}.', { o: esc(info.org_name || info.name) })}</p></form>`);
  bindLang();
  const f = app.querySelector('[data-f]'), E = f.elements;
  E.amount.oninput = () => { E.amount.value = fmtIn(unfmt(E.amount.value)); };
  let img = null;
  E.photo.onchange = async () => { const file = E.photo.files[0]; if (!file) return; img = await compressImage(file, 1400, 0.8); const p = app.querySelector('[data-prev]'); p.innerHTML = `<img src="${img.dataUrl}" alt="">`; p.classList.remove('hidden'); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (!unfmt(E.amount.value)) { alert(t('Isi nominal.')); return; }
    if (!img) { alert(t('Lampirkan foto nota.')); return; }
    const btn = app.querySelector('[data-send]'); btn.disabled = true; btn.textContent = t('Mengirim…');
    try {
      const c = await client();
      const path = `${token}/${uid()}.jpg`;
      const blob = await (await fetch(img.dataUrl)).blob();
      const up = await c.storage.from('reimburse').upload(path, blob, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const { error } = await c.rpc('submit_reimbursement', { p_token: token, p_name: E.name.value.trim(), p_phone: E.phone.value.trim(), p_amount: unfmt(E.amount.value), p_note: E.note.value.trim(), p_division: E.division.value, p_date: E.date.value || null, p_photo: path });
      if (error) throw error;
      try { localStorage.setItem('moneva.reimb.me', JSON.stringify({ name: E.name.value.trim(), phone: E.phone.value.trim() })); } catch { /* */ }
      app.querySelector('.pub-form').outerHTML = `<section class="card pub-msg"><img src="assets/brand/mobi.png" alt="" class="mobi-hero"><b>${t('Pengajuan terkirim!')}</b><p>${t('{v} untuk "{n}" sudah diterima bendahara. Kamu akan dikabari lewat WhatsApp bila nomormu diisi.', { v: rp(unfmt(E.amount.value)), n: esc(E.note.value.trim()) })}</p><button class="btn" onclick="location.reload()">${t('Ajukan lagi')}</button></section>`;
    } catch (err) { console.warn(err); alert(t('Gagal mengirim: {e}', { e: err.message || err })); btn.disabled = false; btn.textContent = t('Kirim pengajuan'); }
  };
}

function start() {
  if (!CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY) return fail(t('Halaman publik belum tersedia di versi ini.'));
  if (params.get('t')) return report(params.get('t'));
  if (params.get('r')) return form(params.get('r'));
  fail(t('Link tidak dikenali.'));
}
document.documentElement.lang = getLang();
start();
