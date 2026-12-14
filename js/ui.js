// Komponen UI bersama: toast, sheet/modal, konfirmasi, kartu, state kosong.
import { icon, art } from './icons.js';
import { esc } from './util.js';
import { t } from './i18n.js';
import { tumpal } from './covers.js';
import { mountCharts } from './charts.js';

let toastWrap;
export function toast(msg, type = '') {
  if (!toastWrap) { toastWrap = document.createElement('div'); toastWrap.className = 'toast-wrap'; document.body.appendChild(toastWrap); }
  const el = document.createElement('div');
  el.className = 'toast ' + type; el.setAttribute('role', 'status');
  el.innerHTML = (type === 'err' ? icon('alert', 18) : icon('check', 18)) + `<span>${esc(msg)}</span>`;
  toastWrap.appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, type === 'err' ? 4200 : 2600);
}

const stack = [];
export function openSheet({ title, body, wide = false, onMount, onClose }) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="grab"></div>
    <div class="sheet-h"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="${t('Tutup')}">${icon('close', 18)}</button></div>
    <div class="sheet-b">${body}</div></div>`;
  document.body.appendChild(scrim);
  document.body.style.overflow = 'hidden';
  const sheet = scrim.querySelector('.sheet');
  const close = () => {
    if (!scrim.isConnected) return;
    scrim.remove(); stack.splice(stack.indexOf(close), 1);
    if (!stack.length) document.body.style.overflow = '';
    onClose?.();
  };
  stack.push(close);
  scrim.addEventListener('pointerdown', (e) => { if (e.target === scrim) close(); });
  scrim.querySelector('[data-close]').onclick = close;
  const setBody = (html) => { scrim.querySelector('.sheet-b').innerHTML = html; mountCharts(sheet); };
  mountCharts(sheet);
  onMount?.(sheet, close, setBody);
  setTimeout(() => sheet.querySelector('[autofocus]')?.focus(), 60);
  return close;
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) stack[stack.length - 1](); });

export function confirmDialog(message, { ok = t('Ya, lanjutkan'), danger = false } = {}) {
  return new Promise(res => {
    let done = false;
    openSheet({
      title: t('Konfirmasi'),
      body: `<p style="margin:0 0 18px;color:var(--text-2)">${esc(message)}</p>
        <div class="row"><button class="btn grow" data-no>${t('Batal')}</button><button class="btn grow ${danger ? 'danger' : 'primary'}" data-yes>${esc(ok)}</button></div>`,
      onMount: (el, close) => {
        el.querySelector('[data-yes]').onclick = () => { done = true; close(); res(true); };
        el.querySelector('[data-no]').onclick = () => close();
      },
      onClose: () => { if (!done) res(false); },
    });
  });
}

export const card = (title, sub, body, { right = '', cls = '' } = {}) => `<section class="card ${cls}">
  <div class="card-h"><div><div class="t">${esc(title)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}</div><div class="r">${right}${tumpal()}</div></div>${body}</section>`;

export const empty = (artName, title, text, action = '') => `<div class="empty">${art(artName, 72)}<b>${esc(title)}</b><div>${esc(text)}</div>${action ? `<div class="mt">${action}</div>` : ''}</div>`;

export const kpi = (artName, label, value, sub = '') => `<div class="card kpi">${art(artName, 52)}<div class="meta"><div class="caps">${esc(label)}</div><div class="v num">${esc(value)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div></div>`;

export function formToObj(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  }
  return o;
}

export function confetti() {
  const c = document.createElement('div'); c.className = 'confetti';
  const cols = ['#7A2E6E', '#B8933A', '#BA603E', '#8DB86F', '#D48FC3', '#F2C14E'];
  c.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-delay:${Math.random() * .5}s;animation-duration:${1.4 + Math.random()}s"></i>`).join('');
  document.body.appendChild(c); setTimeout(() => c.remove(), 3200);
}

export const avatarColor = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ['#7A2E6E', '#B8933A', '#BA603E', '#6F8F4E', '#5E7F94', '#9B5E8F', '#C9853F', '#3E6E8E'][h % 8]; };
export const initials = (s) => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
