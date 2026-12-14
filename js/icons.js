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

// ---------- Ikon KPI bergaya pita terlipat (senada logo Moneva) ----------
// Ungu & kuning mengikuti logo; bagian "tinta" mengikuti tema (gelap ↔ krem).
const PU = '#6B33A8', PU2 = '#8E5CCB', PU3 = '#4A1F7A', YE = '#F7D448', YE2 = '#E3B42A';
const K = 'style="fill:var(--art-ink)"';
const ART = {
  coins: () => `<rect x="10" y="41" width="36" height="9" rx="2" fill="${YE}"/><path d="M10 41h11v9H12a2 2 0 0 1-2-2z" fill="${YE2}"/>
    <rect x="15" y="31" width="36" height="9" rx="2" fill="${PU}"/><path d="M15 31h11v9H17a2 2 0 0 1-2-2z" fill="${PU3}"/>
    <rect x="10" y="21" width="36" height="9" rx="2" ${K}/>
    <circle cx="47" cy="15" r="9" fill="${YE}"/><path d="M47 6a9 9 0 0 1 0 18z" fill="${YE2}"/><path d="M44 15h6M47 11v8" stroke="${PU}" stroke-width="2.2" stroke-linecap="round"/>`,
  people: () => `<circle cx="22" cy="20" r="7" fill="${PU}"/><path d="M9 50c0-9 6-15 13-15s13 6 13 15z" fill="${PU}"/><path d="M22 35c7 0 13 6 13 15H22z" fill="${PU3}"/>
    <circle cx="43" cy="22" r="7" fill="${YE}"/><path d="M30 52c0-9 6-15 13-15s13 6 13 15z" fill="${YE}"/><path d="M43 37c7 0 13 6 13 15H43z" fill="${YE2}"/>`,
  bell: () => `<rect x="8" y="44" width="48" height="6" rx="3" ${K}/><path d="M12 44a20 20 0 0 1 40 0z" fill="${YE}"/><path d="M32 24a20 20 0 0 1 20 20H32z" fill="${YE2}"/>
    <rect x="29" y="17" width="6" height="7" rx="2" fill="${PU}"/><path d="M19 38c2-5 6-8 11-9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`,
  register: () => `<path d="M8 30 30 8h24v24L32 54z" fill="${PU}"/><path d="M30 8h24v24z" fill="${PU2}"/><path d="M8 30l24 24 9-9z" fill="${PU3}"/>
    <circle cx="44" cy="18" r="4.5" fill="${YE}"/><path d="M20 32l10 10M25 27l10 10" stroke="${YE}" stroke-width="3" stroke-linecap="round"/>`,
  plant: () => `<rect x="10" y="36" width="9" height="16" rx="1.5" fill="${YE}"/><rect x="23" y="28" width="9" height="24" rx="1.5" fill="${PU2}"/><rect x="36" y="20" width="9" height="32" rx="1.5" fill="${PU}"/>
    <path d="M8 30 26 16l10 7L54 8" stroke="${YE2}" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M45 7h10v10z" fill="${YE2}"/>`,
  wallet: () => `<path d="M12 18 44 10l3 10z" fill="${YE}"/><rect x="8" y="20" width="48" height="32" rx="5" fill="${PU}"/><path d="M8 20h48v9H8z" fill="${PU3}"/>
    <rect x="38" y="32" width="18" height="11" rx="3" ${K}/><circle cx="45" cy="37.5" r="2.5" fill="${YE}"/>`,
  receipt: () => `<path d="M16 8h32v46l-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3z" fill="#FFFDF7" stroke="#E5D8C8"/><path d="M38 8h10v10z" fill="${YE}"/>
    <rect x="21" y="17" width="14" height="3.5" rx="1.7" fill="${PU}"/><rect x="21" y="25" width="22" height="2.6" rx="1.3" fill="${PU2}" opacity=".6"/><rect x="21" y="31" width="18" height="2.6" rx="1.3" fill="${PU2}" opacity=".6"/>
    <rect x="21" y="40" width="22" height="5" rx="2" ${K}/>`,
  basket: () => `<path d="M14 24h36l-4 28H18z" fill="${PU}"/><path d="M32 24h18l-4 28H32z" fill="${PU3}"/><path d="M22 24c0-12 20-12 20 0" stroke="var(--art-ink)" stroke-width="3.5" fill="none"/>
    <path d="M14 24h36l-2 7H16z" fill="${YE}"/>`,
  piggy: () => `<rect x="12" y="22" width="40" height="30" rx="8" fill="${PU}"/><path d="M32 22h12a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H32z" fill="${PU3}"/>
    <rect x="24" y="22" width="16" height="4" rx="2" ${K}/><circle cx="32" cy="12" r="7" fill="${YE}"/><path d="M32 5a7 7 0 0 1 0 14z" fill="${YE2}"/><path d="M22 38h20" stroke="${YE}" stroke-width="3" stroke-linecap="round"/>`,
  target: () => `<circle cx="30" cy="34" r="21" fill="${PU}"/><circle cx="30" cy="34" r="14" fill="#FFFDF7"/><circle cx="30" cy="34" r="8" fill="${YE}"/><circle cx="30" cy="34" r="3" ${K}/>
    <path d="M30 34 52 12" stroke="var(--art-ink)" stroke-width="3.2" stroke-linecap="round"/><path d="M48 8l9-1-1 9z" fill="${YE2}"/>`,
  trend: () => `<rect x="10" y="38" width="10" height="14" rx="1.5" fill="${YE}"/><rect x="24" y="30" width="10" height="22" rx="1.5" fill="${PU2}"/><rect x="38" y="22" width="10" height="30" rx="1.5" fill="${PU}"/>
    <path d="M8 28 22 20l10 5L52 10" stroke="var(--art-ink)" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  box: () => `<path d="M32 10 54 21v24L32 56 10 45V21z" fill="${PU}"/><path d="M32 33 54 21v24L32 56z" fill="${YE}"/><path d="M32 33 54 21l-22-11-22 11z" fill="${PU2}"/><path d="M32 33v23L10 45V21z" fill="${PU3}"/>`,
  calendar: () => `<rect x="10" y="14" width="44" height="40" rx="6" fill="#FFFDF7" stroke="#E5D8C8"/><path d="M10 20a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v6H10z" fill="${PU}"/>
    <rect x="18" y="9" width="5" height="10" rx="2.5" ${K}/><rect x="41" y="9" width="5" height="10" rx="2.5" ${K}/>
    <rect x="17" y="32" width="8" height="7" rx="1.5" fill="${PU2}" opacity=".45"/><rect x="28" y="32" width="8" height="7" rx="1.5" fill="${YE}"/><rect x="39" y="32" width="8" height="7" rx="1.5" fill="${PU2}" opacity=".45"/><rect x="17" y="42" width="8" height="7" rx="1.5" fill="${PU2}" opacity=".45"/>`,
  scale: () => `<rect x="30" y="12" width="4" height="38" ${K}/><rect x="20" y="49" width="24" height="5" rx="2.5" ${K}/><path d="M10 18h44" stroke="${YE2}" stroke-width="4" stroke-linecap="round"/>
    <path d="M12 20 5 36h14z" fill="${PU2}"/><path d="M52 20l-7 16h14z" fill="${PU}"/><path d="M4 36h16a8 5 0 0 1-16 0zM44 36h16a8 5 0 0 1-16 0z" fill="${YE}"/>`,
  heart: () => `<path d="M32 54 10 30a12 12 0 0 1 22-14z" fill="${PU}"/><path d="M32 54l22-24a12 12 0 0 0-22-14z" fill="${PU2}"/><path d="M16 25a6 6 0 0 1 7-5" stroke="${YE}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`,
  journal: () => `<path d="M12 12h18a4 4 0 0 1 4 4v38a4 4 0 0 0-4-4H12z" fill="${PU}"/><path d="M52 12H38a4 4 0 0 0-4 4v38a4 4 0 0 1 4-4h14z" fill="${PU2}"/>
    <path d="M42 12h7v16l-3.5-3-3.5 3z" fill="${YE}"/><path d="M17 22h11M17 28h11M17 34h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`,
  mobi: () => '',
};
export function art(name, size = 52, bg = 'var(--art-bg)') {
  if (name === 'mobi') return `<span class="art art-mobi" style="width:${size}px;height:${size}px;background:${bg}"><img src="assets/brand/mobi-head.png" alt="Mobi" width="${size * 0.86}"></span>`;
  const alias = { pocket: 'piggy' };
  const body = (ART[alias[name] || name] || ART.coins)();
  return `<span class="art" style="width:${size}px;height:${size}px;background:${bg}"><svg viewBox="0 0 64 64" width="${size * 0.72}" height="${size * 0.72}" aria-hidden="true">${body}</svg></span>`;
}
