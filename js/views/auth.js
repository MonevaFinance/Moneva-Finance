// Masuk / daftar akun Supabase.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { logoMark } from '../covers.js';
import { esc } from '../util.js';
import { toast } from '../ui.js';

let mode = 'in';
export function show(root) {
  root.innerHTML = `<div class="onb"><div class="box" style="max-width:440px">
    <div class="hero">${logoMark(52)}<h1 style="font-size:52px">Mone<i>va</i></h1><p>${t('Masuk agar data tersinkron di HP & laptop, dan bisa dibagikan ke tim bendahara.')}</p></div>
    <form class="card" data-f>
      <div class="seg mb"><button type="button" class="${mode === 'in' ? 'on' : ''}" data-m="in">${t('Masuk')}</button><button type="button" class="${mode === 'up' ? 'on' : ''}" data-m="up">${t('Daftar')}</button></div>
      <label class="field"><span>Email</span><input class="input" type="email" name="email" required autocomplete="email" autofocus></label>
      <label class="field"><span>${t('Kata sandi')}</span><input class="input" type="password" name="password" required minlength="6" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}"></label>
      <button class="btn primary block" type="submit">${mode === 'in' ? t('Masuk') : t('Buat akun')}</button>
      ${mode === 'in' ? `<button type="button" class="btn ghost block mt" data-reset>${t('Lupa kata sandi?')}</button>` : ''}
      <hr class="sep"><button type="button" class="btn block" data-local>${icon('device', 18)} ${t('Pakai tanpa akun (mode lokal)')}</button>
    </form></div></div>`;
  root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; show(root); });
  root.querySelector('[data-local]').onclick = async () => { db.useLocal(); await db.signOut().catch(() => {}); (await import('../app.js')).render(); };
  root.querySelector('[data-reset]')?.addEventListener('click', async () => {
    const email = root.querySelector('[name=email]').value.trim();
    if (!email) return toast(t('Isi email dulu'), 'err');
    try { await db.resetPassword(email); toast(t('Tautan atur ulang kata sandi sudah dikirim ke email.')); } catch (e) { toast(e.message, 'err'); }
  });
  root.querySelector('[data-f]').onsubmit = async (e) => {
    e.preventDefault();
    const email = e.target.elements.email.value.trim(), password = e.target.elements.password.value;
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
    try {
      if (mode === 'up') {
        const r = await db.signUp(email, password);
        if (!r.session) { toast(t('Akun dibuat. Cek email untuk konfirmasi, lalu masuk.')); mode = 'in'; show(root); return; }
      }
      await db.signIn(email, password);
      toast(t('Berhasil masuk'));
      sessionStorage.removeItem('moneva.cover');
      (await import('../app.js')).render();
    } catch (err) {
      toast(esc(err.message || String(err)), 'err'); btn.disabled = false; btn.textContent = mode === 'in' ? t('Masuk') : t('Buat akun');
    }
  };
}
