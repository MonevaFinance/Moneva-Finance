// i18n: teks sumber ditulis dalam Bahasa Indonesia; EN diambil dari kamus.
// t('Halo {nama}', {nama: 'Sari'})
import { EN } from './lang-en.js';

let lang = 'id';
try { lang = localStorage.getItem('moneva.lang') || (navigator.language || 'id').slice(0, 2); } catch { /* */ }
if (!['id', 'en'].includes(lang)) lang = 'id';

export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'id';
  try { localStorage.setItem('moneva.lang', lang); } catch { /* */ }
  document.documentElement.lang = lang;
}

export function t(key, vars) {
  let s = lang === 'en' ? (EN[key] ?? key) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}
