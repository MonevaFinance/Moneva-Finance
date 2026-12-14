// Ilustrasi sampul per persona (SVG buatan sendiri), versi siang (light) & senja (dark).
// personal → rumah limasan · bendahara → pendopo joglo dengan umbul-umbul
// umkm/fnb → rumah makan joglo · umkm/retail → toko/ruko · umkm/jasa → studio jasa

const PAL = {
  light: {
    sky: ['#BFD8EA', '#E7EEF0', '#F6EBDD'], sun: '#FFF3C9', sunGlow: 'rgba(255,246,214,.75)',
    hill1: '#A9C2A4', hill2: '#8FB08A', ground: ['#9DBF73', '#7FA65A'], path: '#D9C29A',
    wall: '#F4E8D6', wall2: '#E7D5BC', wood: '#8A5A3A', wood2: '#6E4429', roof: '#B5563A', roof2: '#8E3F2A', roofTop: '#C96A48',
    window: '#4F3A2C', glow: 'rgba(0,0,0,0)', trunk: '#8B6A48', leaf: '#4F8A45', leaf2: '#6BA35A', accent: '#8A3A7C', gold: '#C9A04A',
    cloud: 'rgba(255,255,255,.85)', star: 'rgba(0,0,0,0)', lamp: '#F4D98A', fx: 0,
  },
  dark: {
    sky: ['#1B0B24', '#4A1B45', '#B4567A'], sun: '#FBE7C0', sunGlow: 'rgba(251,190,150,.35)',
    hill1: '#3A1838', hill2: '#2A1029', ground: ['#2A1226', '#1A0A17'], path: '#4A2A3C',
    wall: '#5A3446', wall2: '#4A2A3B', wood: '#3E2030', wood2: '#2C1523', roof: '#4C2234', roof2: '#341626', roofTop: '#5E2B40',
    window: '#F2C46A', glow: 'rgba(255,196,106,.45)', trunk: '#2A1220', leaf: '#1E0D1B', leaf2: '#2A1426', accent: '#E2C27A', gold: '#E2C27A',
    cloud: 'rgba(255,220,235,.10)', star: '#FFF4E0', lamp: '#FFD27A', fx: 1,
  },
};

function sky(p, W, H) {
  let s = `<defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset=".45" stop-color="${p.sky[1]}"/><stop offset=".74" stop-color="${p.sky[2]}"/></linearGradient>
    <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.ground[0]}"/><stop offset="1" stop-color="${p.ground[1]}"/></linearGradient>
    <radialGradient id="sunG"><stop offset="0" stop-color="${p.sunGlow}"/><stop offset="1" stop-color="${p.sunGlow}" stop-opacity="0"/></radialGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="${p.glow}"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  if (p.fx) {
    // bintang & bulan sabit
    let r = 7;
    for (let i = 0; i < 70; i++) {
      r = (r * 9301 + 49297) % 233280; const x = (r / 233280) * W;
      r = (r * 9301 + 49297) % 233280; const y = (r / 233280) * H * 0.5;
      r = (r * 9301 + 49297) % 233280; const z = 0.6 + (r / 233280) * 1.4;
      s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${z.toFixed(1)}" fill="${p.star}" opacity="${(0.4 + z / 3).toFixed(2)}"/>`;
    }
    s += `<circle cx="1180" cy="150" r="160" fill="url(#sunG)"/><circle cx="1180" cy="150" r="40" fill="${p.sun}"/><circle cx="1197" cy="138" r="38" fill="${p.sky[0]}"/>`;
  } else {
    s += `<circle cx="1190" cy="170" r="230" fill="url(#sunG)"/><circle cx="1190" cy="170" r="54" fill="${p.sun}"/>`;
    s += cloud(260, 150, 1, p) + cloud(760, 95, .75, p) + cloud(1420, 250, .9, p);
  }
  // burung kecil
  s += `<path d="M380 120q10-8 20 0q10-8 20 0M460 160q7-6 14 0q7-6 14 0" fill="none" stroke="${p.fx ? '#D9B7C8' : '#6E5A66'}" stroke-width="2" opacity=".55"/>`;
  return s;
}
const cloud = (x, y, k, p) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${p.cloud}"><ellipse cx="0" cy="0" rx="70" ry="22"/><ellipse cx="-30" cy="-12" rx="38" ry="24"/><ellipse cx="22" cy="-18" rx="44" ry="30"/></g>`;

function land(p, W, H) {
  return `<path d="M0 610 C 220 520 420 560 620 600 S 1050 520 1300 580 1600 560 1600 560 V900 H0Z" fill="${p.hill1}" opacity=".9"/>
  <path d="M0 660 C 260 610 520 640 760 670 S 1200 620 1600 650 V900 H0Z" fill="${p.hill2}"/>
  <rect y="700" width="${W}" height="${H - 700}" fill="url(#gr)"/>
  <path d="M760 900 C 900 820 980 780 1060 742 L1140 742 C 1130 790 1100 840 1080 900Z" fill="${p.path}" opacity=".85"/>`;
}

function palm(x, y, s, p) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M0 0 C -6 -80 4 -170 18 -250" stroke="${p.trunk}" stroke-width="12" fill="none" stroke-linecap="round"/>
    ${[-150, -110, -60, -20, 20, 60].map((a, i) => `<path d="M18 -250 q ${Math.cos(a * Math.PI / 180) * 70} ${Math.sin(a * Math.PI / 180) * 40 - 10} ${Math.cos(a * Math.PI / 180) * 130} ${Math.sin(a * Math.PI / 180) * 70 + 40}" stroke="${i % 2 ? p.leaf : p.leaf2}" stroke-width="16" fill="none" stroke-linecap="round"/>`).join('')}
  </g>`;
}
function banana(x, y, s, p) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M0 0 V -110" stroke="${p.trunk}" stroke-width="14"/>
    <path d="M0 -110 C -60 -150 -110 -120 -120 -80 C -70 -100 -30 -100 0 -110Z" fill="${p.leaf2}"/>
    <path d="M0 -110 C 60 -160 120 -130 128 -86 C 80 -104 40 -104 0 -110Z" fill="${p.leaf}"/>
    <path d="M0 -110 C -20 -180 10 -220 30 -230 C 26 -180 16 -140 0 -110Z" fill="${p.leaf2}"/>
  </g>`;
}
function bush(x, y, s, p, flowers = true) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="60" ry="26" fill="${p.leaf}"/><ellipse cx="-30" cy="-12" rx="34" ry="22" fill="${p.leaf2}"/><ellipse cx="30" cy="-10" rx="36" ry="24" fill="${p.leaf2}"/>
  ${flowers ? [[-40, -18, '#E58FB8'], [-10, -26, '#F2C14E'], [20, -20, '#E58FB8'], [44, -8, '#F7F0E6']].map(([a, b, c]) => `<circle cx="${a}" cy="${b}" r="5" fill="${c}"/>`).join('') : ''}</g>`;
}
function kite(x, y, p) {
  return `<g transform="translate(${x} ${y}) rotate(-8)">
    <path d="M0 -60 L46 0 L0 60 L-46 0Z" fill="${p.fx ? '#A8456F' : '#C0453B'}"/><path d="M0 -60 L46 0 L0 0Z" fill="${p.fx ? '#7E2E55' : '#2F6E5E'}"/><path d="M0 0 L-46 0 L0 60Z" fill="${p.fx ? '#D58A5A' : '#E9B44C'}"/>
    <path d="M0 60 q -20 40 10 70 q 26 30 -6 70" stroke="${p.gold}" stroke-width="2.5" fill="none"/><path d="M-46 0 H46 M0 -60 V60" stroke="#3a2030" stroke-width="2" opacity=".6"/></g>`;
}
function windowLit(x, y, w, h, p) {
  return `${p.fx ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w * 1.6}" ry="${h * 1.2}" fill="url(#glow)"/>` : ''}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${p.window}"/><path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="${p.wood2}" stroke-width="3"/>`;
}
function lamp(x, y, p) {
  return `${p.fx ? `<circle cx="${x}" cy="${y}" r="34" fill="url(#glow)"/>` : ''}<path d="M${x} ${y - 26} V${y - 12}" stroke="${p.wood2}" stroke-width="2"/><ellipse cx="${x}" cy="${y}" rx="9" ry="12" fill="${p.lamp}" stroke="${p.wood2}" stroke-width="2"/>`;
}

// ---- bangunan ----
function joglo(p, { sign, umbul = false, tables = false } = {}) {
  const cx = 1130;
  let s = '';
  // umpak & lantai
  s += `<rect x="${cx - 330}" y="690" width="660" height="40" rx="4" fill="${p.wall2}"/><rect x="${cx - 345}" y="722" width="690" height="14" rx="3" fill="${p.wood2}"/>`;
  // tiang
  for (let i = 0; i < 7; i++) s += `<rect x="${cx - 300 + i * 100 - 7}" y="470" width="14" height="222" fill="${p.wood}"/>`;
  // dinding belakang dengan pintu & jendela
  s += `<rect x="${cx - 210}" y="500" width="420" height="190" fill="${p.wall}"/>`;
  s += windowLit(cx - 180, 560, 70, 80, p) + windowLit(cx + 110, 560, 70, 80, p);
  s += `<rect x="${cx - 50}" y="540" width="100" height="150" rx="4" fill="${p.wood2}"/>${p.fx ? `<rect x="${cx - 40}" y="550" width="80" height="140" fill="${p.window}" opacity=".9"/>` : `<rect x="${cx - 40}" y="550" width="38" height="140" fill="${p.wood}"/><rect x="${cx + 2}" y="550" width="38" height="140" fill="${p.wood}"/>`}`;
  // atap penanggap (bawah, lebar)
  s += `<path d="M${cx - 420} 500 L${cx - 200} 380 H${cx + 200} L${cx + 420} 500 Z" fill="${p.roof}"/>`;
  s += `<path d="M${cx - 420} 500 H${cx + 420} V512 H${cx - 420}Z" fill="${p.roof2}"/>`;
  // atap brunjung (atas, curam)
  s += `<path d="M${cx - 200} 380 L${cx - 90} 230 H${cx + 90} L${cx + 200} 380 Z" fill="${p.roofTop}"/>`;
  s += `<path d="M${cx - 90} 230 H${cx + 90} L${cx + 70} 214 H${cx - 70}Z" fill="${p.roof2}"/>`;
  // garis genteng
  for (let i = 1; i < 9; i++) s += `<path d="M${cx - 420 + i * 22} ${500 - i * 12} H${cx + 420 - i * 22}" stroke="${p.roof2}" stroke-width="2" opacity=".45"/>`;
  for (let i = 1; i < 10; i++) s += `<path d="M${cx - 200 + i * 11} ${380 - i * 15} H${cx + 200 - i * 11}" stroke="${p.roof2}" stroke-width="2" opacity=".4"/>`;
  // mahkota
  s += `<path d="M${cx - 70} 214 l-14 -26 M${cx + 70} 214 l14 -26" stroke="${p.gold}" stroke-width="5" stroke-linecap="round"/><circle cx="${cx}" cy="205" r="7" fill="${p.gold}"/>`;
  // lisplang berukir
  s += `<path d="M${cx - 420} 512 ${Array.from({ length: 28 }, (_, i) => `q 15 14 30 0`).join(' ')}" fill="none" stroke="${p.gold}" stroke-width="3" opacity=".8"/>`;
  // lampu gantung
  s += lamp(cx - 250, 545, p) + lamp(cx + 250, 545, p);
  if (sign) {
    s += `<rect x="${cx - 130}" y="432" width="260" height="46" rx="8" fill="${p.accent}"/><rect x="${cx - 124}" y="438" width="248" height="34" rx="6" fill="none" stroke="${p.gold}" stroke-width="1.5"/>
      <text x="${cx}" y="463" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-size="24" font-weight="700" fill="${p.fx ? '#2A1226' : '#FFF6EC'}" letter-spacing="3">${sign}</text>`;
  }
  if (umbul) {
    [cx - 470, cx + 470].forEach((x, k) => {
      s += `<path d="M${x} 740 C ${x - 6} 600 ${x + 10} 460 ${x + 30} 330" stroke="${p.wood2}" stroke-width="5" fill="none"/>`;
      s += `<path d="M${x + 28} 336 C ${x + 4} 420 ${x + 30} 500 ${x - 6} 600 L ${x + 14} 600 C ${x + 40} 500 ${x + 20} 420 ${x + 42} 336Z" fill="${k ? '#C0453B' : p.accent}"/>`;
      s += `<path d="M${x + 30} 336 C ${x + 8} 420 ${x + 34} 500 ${x} 600" stroke="${p.gold}" stroke-width="3" fill="none"/>`;
    });
    // spanduk
    s += `<path d="M${cx - 260} 640 Q ${cx} 668 ${cx + 260} 640 V 676 Q ${cx} 704 ${cx - 260} 676Z" fill="${p.gold}"/>`;
  }
  if (tables) {
    [[cx - 520, 760], [cx + 520, 770]].forEach(([x, y]) => {
      s += `<path d="M${x - 70} ${y - 90} Q ${x} ${y - 130} ${x + 70} ${y - 90}Z" fill="${p.accent}"/><path d="M${x} ${y - 112} V${y}" stroke="${p.wood2}" stroke-width="4"/>
        <rect x="${x - 50}" y="${y - 30}" width="100" height="10" rx="3" fill="${p.wood}"/><path d="M${x - 40} ${y - 20} V${y} M${x + 40} ${y - 20} V${y}" stroke="${p.wood2}" stroke-width="5"/>`;
    });
  }
  return s;
}

function limasan(p) {
  const cx = 1120; let s = '';
  s += `<rect x="${cx - 260}" y="700" width="520" height="30" rx="4" fill="${p.wall2}"/>`;
  s += `<rect x="${cx - 230}" y="520" width="460" height="182" fill="${p.wall}"/>`;
  s += `<rect x="${cx - 230}" y="520" width="460" height="16" fill="${p.wall2}"/>`;
  s += windowLit(cx - 200, 575, 80, 70, p) + windowLit(cx + 120, 575, 80, 70, p);
  s += `<rect x="${cx - 46}" y="560" width="92" height="142" rx="4" fill="${p.wood}"/>${p.fx ? `<rect x="${cx - 36}" y="570" width="72" height="132" fill="${p.window}" opacity=".85"/>` : ''}<circle cx="${cx + 28}" cy="635" r="4" fill="${p.gold}"/>`;
  s += `<path d="M${cx - 320} 530 L${cx - 120} 370 H${cx + 120} L${cx + 320} 530Z" fill="${p.roof}"/><path d="M${cx - 320} 530 H${cx + 320} V544 H${cx - 320}Z" fill="${p.roof2}"/>`;
  for (let i = 1; i < 10; i++) s += `<path d="M${cx - 320 + i * 20} ${530 - i * 16} H${cx + 320 - i * 20}" stroke="${p.roof2}" stroke-width="2" opacity=".45"/>`;
  // teras & kursi, pot tanaman, sepeda
  s += `<rect x="${cx - 300}" y="690" width="600" height="12" fill="${p.wood2}"/>`;
  s += `<g transform="translate(${cx - 380} 720)"><circle cx="0" cy="0" r="24" fill="none" stroke="${p.wood2}" stroke-width="5"/><circle cx="70" cy="0" r="24" fill="none" stroke="${p.wood2}" stroke-width="5"/><path d="M0 0 L28 -36 H58 L70 0 M28 -36 L36 0 H0 M52 -46 h14" stroke="${p.accent}" stroke-width="5" fill="none" stroke-linejoin="round"/></g>`;
  s += `<path d="M${cx + 250} 700 h46 l-6 34 h-34z" fill="${p.roof}"/>` + bush(cx + 273, 694, .55, p);
  // celengan di jendela (sentuhan finansial)
  s += `<ellipse cx="${cx + 160}" cy="566" rx="20" ry="13" fill="#E39BC6"/><circle cx="${cx + 176}" cy="562" r="5" fill="#D483B5"/>`;
  s += lamp(cx - 150, 560, p) ;
  return s;
}

function shop(p) {
  const cx = 1120; let s = '';
  // dua lantai ruko
  s += `<rect x="${cx - 280}" y="360" width="560" height="345" fill="${p.wall}"/><rect x="${cx - 300}" y="340" width="600" height="28" rx="3" fill="${p.roof}"/>`;
  s += `<path d="M${cx - 300} 340 L${cx} 290 L${cx + 300} 340Z" fill="${p.roofTop}"/>`;
  // jendela atas
  for (let i = 0; i < 4; i++) s += windowLit(cx - 240 + i * 130, 395, 90, 90, p);
  s += `<rect x="${cx - 280}" y="505" width="560" height="16" fill="${p.wall2}"/>`;
  // awning bergaris
  const n = 12; for (let i = 0; i < n; i++) s += `<path d="M${cx - 290 + i * (580 / n)} 525 h${580 / n} l-4 52 q-${580 / n / 2 - 4} 16 -${580 / n - 8} 0z" fill="${i % 2 ? '#F4E8D6' : p.accent}"/>`;
  // etalase
  s += `<rect x="${cx - 260}" y="585" width="200" height="118" rx="4" fill="${p.fx ? p.window : '#CFE2EA'}" opacity="${p.fx ? .9 : 1}"/><rect x="${cx + 60}" y="585" width="200" height="118" rx="4" fill="${p.fx ? p.window : '#CFE2EA'}" opacity="${p.fx ? .9 : 1}"/>`;
  // manekin/baju di etalase
  [[cx - 200, 610, '#8A3A7C'], [cx - 120, 615, '#C0453B'], [cx + 120, 612, '#2F6E5E'], [cx + 200, 615, '#B8933A']].forEach(([x, y, c]) => {
    s += `<path d="M${x - 18} ${y} h36 l8 16 -10 4 v40 h-32 v-40 l-10 -4z" fill="${c}"/><path d="M${x - 14} ${y + 24} h28" stroke="${p.gold}" stroke-width="2" stroke-dasharray="4 3"/>`;
  });
  s += `<rect x="${cx - 44}" y="585" width="88" height="120" rx="4" fill="${p.wood}"/>`;
  // papan nama
  // tas belanja
  s += `<g transform="translate(${cx + 330} 700)"><path d="M0 0 h48 l-4 -56 h-40z" fill="${p.accent}"/><path d="M12 -56 q12 -20 24 0" stroke="${p.gold}" stroke-width="3" fill="none"/></g>`;
  s += `<g transform="translate(${cx + 384} 704)"><path d="M0 0 h38 l-3 -44 h-32z" fill="#E9B44C"/><path d="M10 -44 q9 -16 18 0" stroke="${p.wood2}" stroke-width="3" fill="none"/></g>`;
  s += lamp(cx - 300, 560, p) + lamp(cx + 300, 560, p);
  return s;
}

function studio(p) {
  const cx = 1120; let s = '';
  s += `<rect x="${cx - 270}" y="430" width="540" height="275" fill="${p.wall}"/>`;
  s += `<path d="M${cx - 310} 440 L${cx - 200} 330 H${cx + 200} L${cx + 310} 440Z" fill="${p.roof}"/><path d="M${cx - 310} 440 H${cx + 310} V454 H${cx - 310}Z" fill="${p.roof2}"/>`;
  // rolling door setengah terbuka
  s += `<rect x="${cx - 230}" y="520" width="260" height="185" fill="${p.fx ? p.window : '#3E3036'}" opacity="${p.fx ? .85 : 1}"/>`;
  for (let i = 0; i < 6; i++) s += `<rect x="${cx - 230}" y="${520 + i * 10}" width="260" height="8" fill="${p.wall2}"/>`;
  // alat di dalam: kursi salon & mesin cuci
  s += `<rect x="${cx - 200}" y="620" width="70" height="80" rx="10" fill="${p.accent}"/><rect x="${cx - 190}" y="600" width="50" height="30" rx="8" fill="${p.accent}"/>`;
  s += `<rect x="${cx - 100}" y="610" width="90" height="92" rx="8" fill="#F4EFEA"/><circle cx="${cx - 55}" cy="660" r="26" fill="#9CC5D9" stroke="#C9C2BB" stroke-width="5"/>`;
  // jendela & papan
  s += windowLit(cx + 70, 530, 160, 90, p);
  s += `<rect x="${cx - 170}" y="464" width="340" height="40" rx="8" fill="${p.accent}"/>`;
  // ikon gunting & kunci pas
  s += `<g transform="translate(${cx - 130} 484)" stroke="${p.gold}" stroke-width="3" fill="none"><circle cx="-8" cy="6" r="5"/><circle cx="8" cy="6" r="5"/><path d="M-5 2 9 -12 M5 2 -9 -12"/></g>`;
  s += `<g transform="translate(${cx + 130} 484)" stroke="${p.gold}" stroke-width="3" fill="none"><path d="M-12 10 6 -8"/><circle cx="9" cy="-11" r="6"/></g>`;
  s += `<rect x="${cx + 70}" y="640" width="160" height="62" rx="4" fill="${p.wood}"/>`;
  s += bush(cx + 330, 702, .6, p) + lamp(cx + 280, 560, p);
  return s;
}

let coverSeq = 0;
export function coverSVG(book, theme = 'light', { mobile = false } = {}) {
  const p = PAL[theme === 'dark' ? 'dark' : 'light'];
  const U = 'cv' + (++coverSeq);
  const W = 1600, H = 900;
  let b = '';
  const mode = book?.mode, sector = book?.sector;
  if (mode === 'personal') b = limasan(p);
  else if (mode === 'bendahara') b = joglo(p, { umbul: true });
  else if (sector === 'retail') b = shop(p);
  else if (sector === 'jasa') b = studio(p);
  else b = joglo(p, { sign: 'RUMAH MAKAN', tables: true });
  const trees = palm(1560, 720, 1.05, p) + palm(700, 715, .85, p) + banana(1490, 730, .9, p) + bush(780, 735, .9, p) + bush(1480, 742, .8, p);
  const vb = mobile ? '700 170 860 600' : `0 0 ${W} ${H}`;
  const svg = `${sky(p, W, H)}${land(p, W, H)}${palm(1480, 700, .7, p)}${b}${trees}${kite(mobile ? 880 : 1000, mobile ? 250 : 150, p)}`
    .replace(/id="(sky|gr|sunG|glow)"/g, `id="${U}$1"`).replace(/url\(#(sky|gr|sunG|glow)\)/g, `url(#${U}$1)`);
  return `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${svg}</svg>`;
}

// Ornamen kecil: tumpal (segitiga batik) & garis hias
export const tumpal = (n = 3, size = 14) => `<svg class="tumpal" width="${n * size}" height="${size}" viewBox="0 0 ${n * 12} 12" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<path d="M${i * 12 + 1} 11 L${i * 12 + 6} 2 L${i * 12 + 11} 11Z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M${i * 12 + 6} 6v4" stroke="currentColor" stroke-width="1"/>`).join('')}</svg>`;
export const logoMark = (size = 34) => `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><path d="M4 32 L20 8 L36 32Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M11 32 L20 18 L29 32" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M20 4v4M2 32h36" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="20" cy="26" r="2.4" fill="currentColor"/></svg>`;
