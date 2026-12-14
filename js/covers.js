// Sampul persona memakai ilustrasi Moneva (assets/covers):
//   personal → jurnal keuangan di meja · bendahara → kampus (papan = nama organisasi)
//   umkm → satu toko sesuai bidang (papan = nama usaha pengguna)
// Mode gelap: nuansa senja dibuat otomatis lewat lapisan warna.
import { esc } from './util.js';

// Koordinat papan nama pada gambar asli 2576×1449 (lihat assets/covers/signs.json)
const SIGNS = {
  fnb: { box: [1676, 721, 1993, 781], ink: '#6B3A1F' },
  jasa: { box: [1627, 644, 2008, 717], ink: '#3E5A6E' },
  retail: { box: [1668, 726, 2000, 787], ink: '#5E3B22' },
  org: { box: [1688, 952, 2065, 991], ink: '#5A3B26' },
};
const W = 2576, H = 1449;
// area fokus untuk layar sempit (potret)
const FOCUS = {
  personal: '1150 110 1420 1240',
  bendahara: '1120 470 1456 1000',
  fnb: '1300 420 1100 950', jasa: '1300 420 1100 950', retail: '1300 300 1100 1060',
};

export function coverImage(book) {
  if (book?.mode === 'personal') return { src: 'assets/covers/persona.jpg', key: 'personal' };
  if (book?.mode === 'bendahara') return { src: 'assets/covers/organisasi.jpg', key: 'bendahara', sign: SIGNS.org, label: book.settings?.org_name || book.name };
  const s = ['fnb', 'jasa', 'retail'].includes(book?.sector) ? book.sector : 'fnb';
  return { src: `assets/covers/umkm-${s}.jpg`, key: s, sign: SIGNS[s], label: book?.name || '' };
}

let seq = 0;
export function coverSVG(book, theme = 'light', { mobile = false } = {}) {
  const c = coverImage(book);
  const id = 'cv' + (++seq);
  const vb = mobile ? FOCUS[c.key] : `0 0 ${W} ${H}`;
  let sign = '';
  if (c.sign && c.label) {
    const [x0, y0, x1, y1] = c.sign.box;
    const bw = x1 - x0, bh = y1 - y0, text = String(c.label).trim();
    const fs = Math.min(bh * 0.62, (bw * 0.9) / Math.max(4, text.length * 0.6));
    sign = `<text x="${(x0 + x1) / 2}" y="${(y0 + y1) / 2}" dy="0.36em" text-anchor="middle" font-family="Plus Jakarta Sans, Poppins, Arial, sans-serif" font-weight="800" font-size="${fs.toFixed(1)}" fill="${c.sign.ink}" letter-spacing="${(fs * 0.04).toFixed(1)}">${esc(text)}</text>`;
  }
  const dusk = theme === 'dark' ? `
    <defs>
      <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#2A0E3A"/><stop offset=".55" stop-color="#7A2E6E"/><stop offset="1" stop-color="#3A1530"/>
      </linearGradient>
      <radialGradient id="${id}g" cx=".72" cy=".18" r=".35"><stop offset="0" stop-color="#FFC27A" stop-opacity=".55"/><stop offset="1" stop-color="#FFC27A" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#${id}d)" style="mix-blend-mode:multiply" opacity=".78"/>
    <rect width="${W}" height="${H}" fill="url(#${id}g)" style="mix-blend-mode:screen"/>` : '';
  return `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="presentation">
    <image href="${c.src}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>${sign}${dusk}</svg>`;
}

// Logo Moneva (gambar); versi gelap otomatis mengikuti tema
export const logoMark = (size = 34) =>
  `<img class="mark logo-light" src="assets/brand/logo-mark.png" width="${size}" alt="" aria-hidden="true"><img class="mark logo-dark" src="assets/brand/logo-mark-dark.png" width="${size}" alt="" aria-hidden="true">`;
export const logoFull = (cls = 'logo-full') =>
  `<img class="${cls} logo-light" src="assets/brand/logo-full.png" alt="Moneva"><img class="${cls} logo-dark" src="assets/brand/logo-full-dark.png" alt="Moneva">`;
export const star = (size = 14) => `<svg class="star" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.8l2.9 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.3 5.7 21l1.6-7.1L1.9 9.1l7.2-.7z"/></svg>`;
