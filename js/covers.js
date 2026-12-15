// Sampul persona: ilustrasi vektor buatan Moneva (js/scenes.js)
//   personal → meja jurnal keuangan · bendahara → gedung organisasi (papan = nama organisasi)
//   umkm → satu toko sesuai bidang (papan = nama usaha pengguna)
// Mode gelap: matahari diganti bulan & bintang, jendela dan lampu menyala.
import { drawScene, SCENE_W, SCENE_H, SCENE_FOCUS } from './scenes.js';
import { t } from './i18n.js';

export function coverKind(book) {
  if (book?.mode === 'personal') return { key: 'personal', label: '' };
  if (book?.mode === 'bendahara') return { key: 'bendahara', label: book.settings?.org_name || book.name || '' };
  const s = ['fnb', 'jasa', 'retail'].includes(book?.sector) ? book.sector : 'fnb';
  return { key: s, label: book?.name || '' };
}

let seq = 0;
export function coverSVG(book, theme = 'light', { mobile = false } = {}) {
  const c = coverKind(book);
  const id = 'cv' + (++seq) + '_';
  const vb = mobile ? SCENE_FOCUS[c.key] : `0 0 ${SCENE_W} ${SCENE_H}`;
  return `<svg viewBox="${vb}" preserveAspectRatio="${mobile ? 'xMidYMid slice' : 'xMaxYMid slice'}" xmlns="http://www.w3.org/2000/svg" role="presentation">
    ${drawScene(c.key, { night: theme === 'dark', label: c.label, T: t, id })}</svg>`;
}

// Logo Moneva (gambar); versi gelap otomatis mengikuti tema
export const logoMark = (size = 34) =>
  `<img class="mark logo-light" src="assets/brand/logo-mark.png" width="${size}" alt="" aria-hidden="true"><img class="mark logo-dark" src="assets/brand/logo-mark-dark.png" width="${size}" alt="" aria-hidden="true">`;
export const logoFull = (cls = 'logo-full') =>
  `<img class="${cls} logo-light" src="assets/brand/logo-full.png" alt="Moneva"><img class="${cls} logo-dark" src="assets/brand/logo-full-dark.png" alt="Moneva">`;
export const star = (size = 14) => `<svg class="star" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.8l2.9 6.6 7.2.7-5.4 4.8 1.6 7.1L12 17.3 5.7 21l1.6-7.1L1.9 9.1l7.2-.7z"/></svg>`;
