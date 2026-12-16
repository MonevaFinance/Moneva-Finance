// Utilitas kecil: format angka/tanggal, escape HTML, id, tanggal.
import { getLang } from './i18n.js';

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() :
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  }));

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const loc = () => (getLang() === 'en' ? 'en-US' : 'id-ID');

export function rp(n, opts = {}) {
  const v = Math.round(Number(n) || 0);
  const s = Math.abs(v).toLocaleString(loc());
  return (v < 0 ? '−' : '') + (opts.noPrefix ? '' : 'Rp ') + s;
}

// Ringkas: Rp 2,21 M / Rp 199 jt / Rp 12,5 rb  (EN: Rp 2.21B / Rp 199M / Rp 12.5K)
export function rpShort(n, noPrefix = false) {
  const v = Number(n) || 0, a = Math.abs(v), en = getLang() === 'en';
  const units = en ? [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]
    : [[1e12, ' T'], [1e9, ' M'], [1e6, ' jt'], [1e3, ' rb']];
  let out = null;
  for (const [d, u] of units) {
    if (a >= d) {
      const x = a / d;
      out = x.toLocaleString(loc(), { maximumFractionDigits: x >= 100 ? 0 : x >= 10 ? 1 : 2 }) + u;
      break;
    }
  }
  if (!out) out = Math.round(a).toLocaleString(loc());
  return (v < 0 ? '−' : '') + (noPrefix ? '' : 'Rp ') + out;
}

export const num = (n, d = 0) => (Number(n) || 0).toLocaleString(loc(), { maximumFractionDigits: d });
export const pct = (n, d = 0) => (Number.isFinite(n) ? (n * 100).toLocaleString(loc(), { maximumFractionDigits: d }) : '0') + '%';

export const MONTHS = {
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
export const MONTHS_LONG = {
  id: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
export const DAYS = {
  id: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};
export const mName = (i) => MONTHS[getLang()][i];
export const mLong = (i) => MONTHS_LONG[getLang()][i];
export const dName = (i) => DAYS[getLang()][i];

export const toDate = (d) => (d instanceof Date ? d : new Date(d));
export const ymd = (d) => {
  const x = toDate(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const ym = (d) => ymd(d).slice(0, 7);
export const fmtDate = (d, withTime = false) => {
  const x = toDate(d);
  let s = `${x.getDate()} ${mName(x.getMonth())} ${x.getFullYear()}`;
  if (withTime) s += ` · ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
  return s;
};
export const fmtTime = (d) => {
  const x = toDate(d);
  return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`;
};
// Untuk <input type="datetime-local">
export const toLocalInput = (d) => {
  const x = toDate(d);
  return `${ymd(x)}T${fmtTime(x)}`;
};
export const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 864e5);
export const startOfDay = (d) => { const x = new Date(toDate(d)); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(toDate(d)); x.setDate(x.getDate() + n); return x; };
export const addMonths = (d, n) => {
  const x = new Date(toDate(d)); const day = x.getDate();
  x.setDate(1); x.setMonth(x.getMonth() + n);
  const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(day, last)); return x;
};

export const sum = (arr, f = (x) => x) => arr.reduce((a, b) => a + (Number(f(b)) || 0), 0);
export const groupBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); (m[k] ||= []).push(x); return m; }, {});
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// "25rb", "25 ribu", "1,5 jt", "1.5 juta", "25.000", "Rp 25.000,00", "dua puluh lima ribu" (dasar)
export function parseAmount(text) {
  if (text == null) return 0;
  let s = String(text).toLowerCase().replace(/rp\.?/g, '').trim();
  const words = { satu: 1, se: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, seratus: 100, setengah: 0.5 };
  const m = s.match(/(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|miliar|milyar)?\b/);
  if (m) {
    let n = m[1];
    const unit = m[2];
    if (unit) {
      n = n.replace(/\./g, '').replace(',', '.'); // 1,5 jt -> 1.5 ; 1.5 jt (EN) bisa ambigu
      if (/^\d+\.\d{3}$/.test(m[1])) n = m[1].replace('.', ''); // 1.500 rb
      else if (/^\d+\.\d{1,2}$/.test(m[1])) n = m[1];          // 1.5 jt
      let v = parseFloat(n);
      if (/rb|ribu|k/.test(unit)) v *= 1e3;
      else if (/jt|juta/.test(unit)) v *= 1e6;
      else if (/miliar|milyar/.test(unit)) v *= 1e9;
      return Math.round(v);
    }
    // 25.000 / 25,000 / 25.000,50
    if (/^\d{1,3}([.,]\d{3})+([.,]\d{1,2})?$/.test(n)) {
      const dec = n.match(/[.,](\d{1,2})$/);
      if (dec && !/[.,]\d{3}$/.test(n)) n = n.slice(0, -dec[0].length);
      return Math.round(parseFloat(n.replace(/[.,]/g, '')));
    }
    return Math.round(parseFloat(n.replace(',', '.')));
  }
  // kata bilangan sederhana: "lima puluh ribu", "dua juta"
  const toks = s.split(/\s+/); let total = 0, cur = 0;
  for (const w of toks) {
    if (words[w] != null) cur += words[w];
    else if (w === 'puluh') cur *= 10;
    else if (w === 'belas') cur += 10;
    else if (w === 'ratus') cur *= 100;
    else if (w === 'ribu') { total += (cur || 1) * 1e3; cur = 0; }
    else if (w === 'juta') { total += (cur || 1) * 1e6; cur = 0; }
  }
  return Math.round(total + cur);
}

export function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

// Kompres gambar ke JPEG (untuk struk): mengembalikan {dataUrl, base64, mime}
export async function compressImage(file, max = 1400, q = 0.82, type = 'image/jpeg') {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const dataUrl = c.toDataURL(type, q);
  return { dataUrl, base64: dataUrl.split(',')[1], mime: type };
}

export const blobToBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob);
});
