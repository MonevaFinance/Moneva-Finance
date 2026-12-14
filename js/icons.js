// Ikon garis (24×24, stroke) dan ilustrasi KPI bergaya "3D lembut" seperti referensi.
const P = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  plus: 'M12 5v14M5 12h14',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01',
  pocket: 'M4 4h16v6a8 8 0 0 1-16 0zM8 9l4 3 4-3',
  journal: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  file: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15.1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  spark: 'M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 17l-1.8-5.5L5 9.7l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  camera: 'M4 8h3l2-3h6l2 3h3v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  split: 'M6 3v6a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3M12 15v6M3 6l3-3 3 3M15 6l3-3 3 3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  chevronR: 'M9 6l6 6-6 6',
  chevronL: 'M15 6l-6 6 6 6',
  chevronD: 'M6 9l6 6 6-6',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  alert: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5',
  store: 'M3 9l2-5h14l2 5M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13v8h14v-8M10 21v-5h4v5',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  download: 'M12 4v11M7 10l5 5 5-5M4 20h16',
  upload: 'M12 20V9M7 14l5-5 5 5M4 4h16',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  heart: 'M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z',
  gift: 'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9S10 3 7 5s5 4 5 4 2-6 5-4-5 4-5 4',
  swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  cloud: 'M7 18a5 5 0 0 1-.6-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
  device: 'M7 2h10v20H7zM11 18h2',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  cart: 'M3 4h2l2.5 11h11L21 7H6.5M9 20h.01M18 20h.01',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  menu: 'M4 6h16M4 12h16M4 18h16',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  book: 'M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 2h14v-4',
  leaf: 'M5 21c0-9 5-15 15-16-1 10-7 15-15 16zM5 21l7-7',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',
  lock: 'M6 11h12v10H6zM9 11V7a3 3 0 0 1 6 0v4',
  stop: 'M7 7h10v10H7z',
  scale: 'M12 3v18M7 21h10M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z',
  receipt: 'M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21zM9 8h6M9 12h6M9 16h3',
};

export const icon = (name, size = 20, cls = '') =>
  `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || P.info}"/></svg>`;

// ---------- Ilustrasi KPI (bergaya 3D lembut, mirip ikon pada referensi) ----------
// Setiap ilustrasi digambar di kotak 64×64 di atas lingkaran latar lembut.
const G = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const ART = {
  coins: (u) => `<defs>${G(u + 'g', '#F6D77A', '#C8962E')}${G(u + 'h', '#FBE7A6', '#E0B24C')}</defs>
    ${[0, 1, 2, 3].map(i => `<ellipse cx="30" cy="${46 - i * 7}" rx="16" ry="6" fill="url(#${u}g)"/><rect x="14" y="${40 - i * 7}" width="32" height="6" fill="url(#${u}g)"/><ellipse cx="30" cy="${40 - i * 7}" rx="16" ry="6" fill="url(#${u}h)" stroke="#B8862A" stroke-width=".6"/>`).join('')}
    <ellipse cx="44" cy="44" rx="9" ry="3.6" fill="#C8962E"/><rect x="35" y="40" width="18" height="4" fill="#D9A73E"/><ellipse cx="44" cy="40" rx="9" ry="3.6" fill="#FBE7A6" stroke="#B8862A" stroke-width=".5"/>`,
  people: (u) => `<defs>${G(u + 'a', '#D98FC6', '#8A3A7C')}${G(u + 'b', '#F2C9A0', '#D9A177')}</defs>
    <path d="M10 52c0-10 7-16 14-16s14 6 14 16z" fill="url(#${u}a)"/><circle cx="24" cy="26" r="8" fill="url(#${u}b)"/>
    <path d="M28 54c0-11 8-18 16-18s16 7 16 18z" fill="#B8933A"/><circle cx="44" cy="27" r="9" fill="url(#${u}b)"/><path d="M35 25c1-7 17-8 18 0-4-3-13-3-18 0z" fill="#5A2A4F"/>`,
  bell: (u) => `<defs>${G(u + 'a', '#F8DD8C', '#C08A2A')}</defs>
    <rect x="10" y="46" width="44" height="5" rx="2.5" fill="#9E6E2C"/><path d="M14 46a18 18 0 0 1 36 0z" fill="url(#${u}a)"/><circle cx="32" cy="25" r="3.5" fill="#C08A2A"/><path d="M22 36c2-5 6-8 10-8" stroke="#FFF4CF" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/>`,
  register: (u) => `<defs>${G(u + 'a', '#7FC59A', '#2F7D57')}${G(u + 'b', '#E99AD3', '#B04D97')}</defs>
    <rect x="12" y="32" width="40" height="20" rx="4" fill="url(#${u}a)"/><rect x="18" y="14" width="22" height="18" rx="3" fill="url(#${u}b)"/><rect x="21" y="17" width="16" height="7" rx="1.5" fill="#FFE5F6"/><rect x="16" y="38" width="32" height="3" rx="1.5" fill="#BFE8CF"/><rect x="16" y="44" width="20" height="3" rx="1.5" fill="#BFE8CF"/>`,
  plant: (u) => `<defs>${G(u + 'a', '#F3E7B0', '#D4B65E')}</defs>
    <path d="M22 40h20l-3 14H25z" fill="url(#${u}a)"/><path d="M32 40c0-10-8-14-14-14 0 8 6 14 14 14zM32 40c0-12 9-18 16-18 0 10-8 18-16 18z" fill="#86B86A"/><path d="M32 40V22" stroke="#5E8F45" stroke-width="2"/><circle cx="32" cy="18" r="5" fill="#F4C64E"/><circle cx="24" cy="24" r="3" fill="#E89BC8"/>`,
  wallet: (u) => `<defs>${G(u + 'a', '#B4579F', '#6E2A64')}</defs>
    <rect x="12" y="20" width="36" height="8" rx="3" fill="#E9C46A" transform="rotate(-8 30 24)"/><rect x="10" y="24" width="44" height="28" rx="6" fill="url(#${u}a)"/><rect x="38" y="33" width="16" height="10" rx="4" fill="#F3D27A"/><circle cx="44" cy="38" r="2" fill="#8A5A1C"/>`,
  receipt: (u) => `<defs>${G(u + 'a', '#FFFFFF', '#EADFD6')}</defs>
    <path d="M18 10h28v44l-4-3-4 3-4-3-4 3-4-3-4 3-4-3z" fill="url(#${u}a)" stroke="#CDB8A8"/><rect x="23" y="18" width="18" height="3" rx="1.5" fill="#B8933A"/><rect x="23" y="26" width="14" height="2.5" rx="1.2" fill="#C9AFC0"/><rect x="23" y="32" width="18" height="2.5" rx="1.2" fill="#C9AFC0"/><rect x="23" y="40" width="18" height="4" rx="2" fill="#8A3A7C"/>`,
  basket: (u) => `<defs>${G(u + 'a', '#E5A57E', '#BA603E')}</defs>
    <path d="M14 30h36l-4 22H18z" fill="url(#${u}a)"/><path d="M22 30l6-14M42 30l-6-14" stroke="#7A3A22" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="28" r="6" fill="#9CC57E"/><circle cx="38" cy="27" r="6" fill="#F2C14E"/><rect x="12" y="28" width="40" height="5" rx="2.5" fill="#D68A62"/>`,
  piggy: (u) => `<defs>${G(u + 'a', '#F3B5D9', '#C46FA7')}</defs>
    <ellipse cx="32" cy="38" rx="20" ry="14" fill="url(#${u}a)"/><circle cx="48" cy="34" r="5" fill="#E08CC0"/><circle cx="24" cy="33" r="2" fill="#5A2A4F"/><rect x="20" y="48" width="6" height="8" rx="2" fill="#C46FA7"/><rect x="36" y="48" width="6" height="8" rx="2" fill="#C46FA7"/><rect x="26" y="22" width="12" height="3" rx="1.5" fill="#8A3A7C"/><circle cx="32" cy="14" r="6" fill="#F2C14E" stroke="#C08A2A"/>`,
  target: (u) => `<circle cx="30" cy="34" r="20" fill="#F3E2EC"/><circle cx="30" cy="34" r="14" fill="#C46FA7"/><circle cx="30" cy="34" r="8" fill="#F3E2EC"/><circle cx="30" cy="34" r="3.5" fill="#8A3A7C"/><path d="M30 34 50 14" stroke="#B8933A" stroke-width="3" stroke-linecap="round"/><path d="M46 12l6-2-2 6z" fill="#B8933A"/>`,
  trend: (u) => `<defs>${G(u + 'a', '#9DD0A7', '#3C8A5B')}</defs>
    <rect x="12" y="38" width="8" height="14" rx="2" fill="#E9C46A"/><rect x="24" y="30" width="8" height="22" rx="2" fill="#D48FC3"/><rect x="36" y="22" width="8" height="30" rx="2" fill="url(#${u}a)"/><path d="M12 30l12-8 10 4 16-14" stroke="#8A3A7C" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  box: (u) => `<path d="M32 12 52 22v22L32 54 12 44V22z" fill="#D9A777"/><path d="M32 32 52 22v22L32 54z" fill="#B97E4C"/><path d="M12 22l20 10 20-10-20-10z" fill="#EBC497"/><path d="M22 17l20 10v8" stroke="#F6E7C8" stroke-width="3" fill="none"/>`,
  calendar: (u) => `<rect x="12" y="16" width="40" height="36" rx="6" fill="#FFF7F1" stroke="#D8C3B5"/><rect x="12" y="16" width="40" height="11" rx="5" fill="#8A3A7C"/><circle cx="22" cy="14" r="2.5" fill="#B8933A"/><circle cx="42" cy="14" r="2.5" fill="#B8933A"/>${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<rect x="${17 + c * 8.5}" y="${31 + r * 7}" width="5" height="4" rx="1" fill="${r === 1 && c === 2 ? '#BA603E' : '#D9C6D3'}"/>`).join('')).join('')}`,
  scale: (u) => `<path d="M32 12v38M20 52h24" stroke="#8A5A1C" stroke-width="3" stroke-linecap="round"/><path d="M14 22h36" stroke="#B8933A" stroke-width="3" stroke-linecap="round"/><path d="M14 22 8 36h12zM50 22l-6 14h12z" fill="#E9C46A"/><ellipse cx="14" cy="36" rx="7" ry="2.5" fill="#C99A3A"/><ellipse cx="50" cy="36" rx="7" ry="2.5" fill="#C99A3A"/><circle cx="32" cy="12" r="3" fill="#8A3A7C"/>`,
  heart: (u) => `<path d="M32 52S12 40 12 26a10 10 0 0 1 20-3 10 10 0 0 1 20 3c0 14-20 26-20 26z" fill="#D48FC3"/><path d="M20 24a5 5 0 0 1 6-4" stroke="#FFE5F6" stroke-width="3" stroke-linecap="round" fill="none"/>`,
};
let artSeq = 0;
export function art(name, size = 52, bg = 'var(--art-bg)') {
  const u = 'a' + (++artSeq);
  const body = (ART[name] || ART.coins)(u);
  return `<span class="art" style="width:${size}px;height:${size}px;background:${bg}"><svg viewBox="0 0 64 64" width="${size * 0.82}" height="${size * 0.82}" aria-hidden="true">${body}</svg></span>`;
}
