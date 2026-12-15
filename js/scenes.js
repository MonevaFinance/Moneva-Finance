// Ilustrasi sampul Moneva, digambar sebagai vektor (bukan potongan gambar).
// Lima adegan: personal (meja jurnal), bendahara (gedung organisasi), fnb (warung makan),
// retail (toko kelontong), jasa (laundry). Siang: matahari & awan. Malam: bulan, bintang, lampu menyala.
// Kanvas 1600×900; sisi kiri sengaja lapang untuk teks sampul.
import { esc } from './util.js';

export const SCENE_W = 1600, SCENE_H = 900;
// area fokus untuk layar potret (viewBox)
export const SCENE_FOCUS = {
  personal: '880 190 720 640', bendahara: '820 210 780 600', fnb: '860 240 740 600', retail: '880 190 720 640', jasa: '860 230 740 600',
};

const INK = '#6A4B3A';
const o = (w = 3, c = INK) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const P = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ') + ' Z';

// ---------------- langit, bukit, tumbuhan ----------------
function sky(id, night) {
  return night
    ? `<linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140F33"/><stop offset=".5" stop-color="#2C2260"/><stop offset=".78" stop-color="#5B3E7E"/><stop offset="1" stop-color="#8A5A88"/></linearGradient>`
    : `<linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9D4EF"/><stop offset=".45" stop-color="#CFE6F2"/><stop offset=".75" stop-color="#EEF2EC"/><stop offset="1" stop-color="#F8EEDD"/></linearGradient>`;
}
function sun(id, x, y) {
  return `<radialGradient id="${id}sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF6C9" stop-opacity=".95"/><stop offset=".35" stop-color="#FFE99A" stop-opacity=".55"/><stop offset="1" stop-color="#FFE99A" stop-opacity="0"/></radialGradient>
    <circle cx="${x}" cy="${y}" r="170" fill="url(#${id}sun)"/><circle cx="${x}" cy="${y}" r="52" fill="#FFE07A"/><circle cx="${x}" cy="${y}" r="44" fill="#FFEA9E"/>`;
}
function moon(id, x, y) {
  return `<radialGradient id="${id}moon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF4D6" stop-opacity=".55"/><stop offset=".4" stop-color="#E9D9FF" stop-opacity=".18"/><stop offset="1" stop-color="#E9D9FF" stop-opacity="0"/></radialGradient>
    <circle cx="${x}" cy="${y}" r="190" fill="url(#${id}moon)"/>
    <mask id="${id}cres"><circle cx="${x}" cy="${y}" r="46" fill="#fff"/><circle cx="${x + 22}" cy="${y - 14}" r="40" fill="#000"/></mask>
    <circle cx="${x}" cy="${y}" r="46" fill="#FFF1C4" mask="url(#${id}cres)"/>
    <g mask="url(#${id}cres)" fill="#EBD9A6" opacity=".7"><circle cx="${x - 24}" cy="${y + 10}" r="6"/><circle cx="${x - 12}" cy="${y + 28}" r="4"/></g>`;
}
function stars(seed) {
  const r = rnd(seed); let s = '';
  for (let i = 0; i < 70; i++) {
    const x = r() * 1600, y = r() * 430, big = r() > 0.86, d = (r() * 4).toFixed(2);
    s += big
      ? `<path class="tw" style="animation-delay:-${d}s" d="M${x} ${y - 7}L${x + 1.8} ${y - 1.8}L${x + 7} ${y}L${x + 1.8} ${y + 1.8}L${x} ${y + 7}L${x - 1.8} ${y + 1.8}L${x - 7} ${y}L${x - 1.8} ${y - 1.8}Z" fill="#FFF3C8"/>`
      : `<circle class="tw" style="animation-delay:-${d}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + r() * 1.6).toFixed(1)}" fill="#FFFFFF" opacity="${(0.45 + r() * 0.5).toFixed(2)}"/>`;
  }
  return `<g>${s}</g>`;
}
function cloud(x, y, s = 1, night = false) {
  const f = night ? '#4A3E7A' : '#FFFFFF', sh = night ? '#3A2F66' : '#E4EEF4';
  return `<g class="cloud" transform="translate(${x} ${y}) scale(${s})" opacity="${night ? 0.55 : 0.95}">
    <path d="M-80 18 Q-84 -6 -58 -8 Q-52 -34 -22 -30 Q-6 -52 22 -40 Q48 -46 54 -20 Q84 -20 82 6 Q84 20 66 20 Z" fill="${sh}" transform="translate(4 6)"/>
    <path d="M-80 18 Q-84 -6 -58 -8 Q-52 -34 -22 -30 Q-6 -52 22 -40 Q48 -46 54 -20 Q84 -20 82 6 Q84 20 66 20 Z" fill="${f}"/></g>`;
}
const birds = () => `<g fill="none" ${o(2.2, '#6C7A86')}><path d="M1080 120 q8 -8 16 0 q8 -8 16 0"/><path d="M1120 96 q6 -6 12 0 q6 -6 12 0"/><path d="M1046 150 q5 -5 10 0 q5 -5 10 0"/></g>`;

function hills() {
  return `<path d="M0 560 C 160 470 330 470 520 525 C 690 575 820 500 1000 470 C 1200 440 1390 500 1600 470 L1600 900 L0 900 Z" fill="#C9E0A8"/>
    <path d="M0 600 C 200 545 380 560 560 600 C 760 645 930 560 1150 555 C 1330 552 1470 590 1600 570 L1600 900 L0 900 Z" fill="#AFD38B"/>
    <path d="M0 655 C 220 625 420 640 640 668 C 860 696 1100 650 1600 640 L1600 900 L0 900 Z" fill="#9CCB74"/>`;
}
function path() {
  return `<path d="M120 900 C 190 820 330 790 420 760 C 520 728 640 722 760 716 L 900 712 L 900 740 C 760 748 640 756 560 784 C 470 816 400 856 380 900 Z" fill="#EBDDBA"/>
    <path d="M120 900 C 190 820 330 790 420 760 C 520 728 640 722 760 716 L 900 712" fill="none" stroke="#D8C79C" stroke-width="3"/>`;
}
function palm(x, y, s = 1, flip = false) {
  const k = flip ? -1 : 1;
  const leaf = (a, l) => `<path transform="rotate(${a})" d="M0 0 C ${l * 0.35} -${l * 0.28} ${l * 0.75} -${l * 0.22} ${l} ${l * 0.12} C ${l * 0.7} -${l * 0.02} ${l * 0.35} ${l * 0.02} 0 0 Z" fill="#5FA347" ${o(2, '#3F7A33')}/>`;
  return `<g transform="translate(${x} ${y}) scale(${s * k} ${s})">
    <path d="M-6 0 C -2 -80 10 -160 26 -230 L 38 -228 C 24 -160 14 -80 8 0 Z" fill="#A8774D" ${o(2.5, '#7A5232')}/>
    ${[-200, -170, -140, -110, -80, -50, -20].map(yy => `<path d="M${-4 + (yy + 200) * -0.06} ${yy} l ${14} -4" ${o(1.6, '#7A5232')}/>`).join('')}
    <g transform="translate(32 -230)">${leaf(-170, 120)}${leaf(-140, 130)}${leaf(-100, 105)}${leaf(-60, 125)}${leaf(-25, 135)}${leaf(10, 115)}${leaf(160, 110)}
      <circle cx="-4" cy="6" r="9" fill="#8A5A2E"/><circle cx="8" cy="8" r="8" fill="#7A4E28"/></g></g>`;
}
function tree(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-8 0 L-6 -70 L6 -70 L8 0 Z" fill="#9A6A43" ${o(2.5, '#6E4A2E')}/>
    <circle cx="-34" cy="-92" r="38" fill="#5E9E45"/><circle cx="30" cy="-96" r="40" fill="#5E9E45"/><circle cx="0" cy="-128" r="44" fill="#6FAF52"/>
    <circle cx="-14" cy="-140" r="16" fill="#86C068" opacity=".8"/><circle cx="22" cy="-110" r="12" fill="#86C068" opacity=".7"/></g>`;
}
function bush(x, y, s = 1, seed = 1, flowers = true) {
  const r = rnd(seed + 7); let fl = '';
  if (flowers) for (let i = 0; i < 7; i++) { const c = ['#F7A8B8', '#FFE07A', '#FFFFFF', '#F59BC0'][i % 4]; fl += `<circle cx="${(r() * 120 - 60).toFixed(1)}" cy="${(-r() * 46 - 6).toFixed(1)}" r="${(3 + r() * 2).toFixed(1)}" fill="${c}"/>`; }
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-70 0 Q-76 -36 -44 -40 Q-36 -66 -6 -58 Q16 -76 40 -54 Q72 -56 70 -20 Q80 -4 70 0 Z" fill="#6FAE4E"/>
    <path d="M-50 -8 Q-40 -34 -14 -30 Q10 -46 30 -26 Q50 -28 52 -8 Z" fill="#82BF5E"/>${fl}</g>`;
}
function grassTufts(seed, y0 = 790, n = 26) {
  const r = rnd(seed); let g = '';
  for (let i = 0; i < n; i++) { const x = r() * 1600, y = y0 + r() * 100; g += `<path d="M${x} ${y} l-6 -16 M${x} ${y} l2 -20 M${x} ${y} l8 -14" ${o(2.4, '#6CA64B')} fill="none"/>`; }
  return g;
}
function pot(x, y, s = 1, kind = 0) {
  const leaves = kind === 0
    ? `<path d="M0 -30 C -30 -60 -36 -90 -10 -96 C -4 -70 0 -50 0 -30Z M0 -30 C 30 -58 40 -86 14 -94 C 6 -68 2 -50 0 -30Z M0 -30 C -6 -70 4 -100 4 -110 C 12 -90 8 -60 0 -30Z" fill="#5E9E45" ${o(2, '#3F7A33')}/>`
    : `<circle cx="-14" cy="-42" r="18" fill="#6FAE4E"/><circle cx="14" cy="-44" r="18" fill="#6FAE4E"/><circle cx="0" cy="-58" r="20" fill="#82BF5E"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${leaves}<path d="M-22 -32 L22 -32 L16 0 L-16 0 Z" fill="#D9774F" ${o(2.5)}/><rect x="-25" y="-36" width="50" height="9" rx="3" fill="#E58A60" ${o(2.5)}/></g>`;
}
function roofTiles(x0, x1, y0, y1, inset, color = '#D9653F', dark = '#B44B2C') {
  // atap genteng trapesium dengan garis genteng
  const rows = Math.max(3, Math.round((y1 - y0) / 16));
  let lines = '';
  for (let i = 1; i < rows; i++) { const yy = y0 + ((y1 - y0) * i) / rows, ins = inset * (1 - i / rows); lines += `<path d="M${x0 + ins} ${yy} L${x1 - ins} ${yy}" stroke="${dark}" stroke-width="2" opacity=".55"/>`; }
  const cols = Math.round((x1 - x0) / 26); let v = '';
  for (let i = 1; i < cols; i++) { const xb = x0 + ((x1 - x0) * i) / cols, xt = x0 + inset + ((x1 - x0 - 2 * inset) * i) / cols; v += `<path d="M${xt} ${y0} L${xb} ${y1}" stroke="${dark}" stroke-width="1.4" opacity=".35"/>`; }
  return `<path d="${P([[x0 + inset, y0], [x1 - inset, y0], [x1, y1], [x0, y1]])}" fill="${color}" ${o(3)}/>${lines}${v}
    <path d="M${x0 - 4} ${y1} L${x1 + 4} ${y1}" ${o(6, dark)}/>`;
}
function win(x, y, w, h, L, opts = {}) {
  const { frame = '#FFFDF6', glass = '#A9CBE0', bars = 2 } = opts;
  L.push({ x: x + 5, y: y + 5, w: w - 10, h: h - 10, bars, frame });
  let m = ''; for (let i = 1; i < bars; i++) m += `<path d="M${x + (w * i) / bars} ${y + 4} L${x + (w * i) / bars} ${y + h - 4}" ${o(2.5, frame)}/>`;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${frame}" ${o(2.5)}/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="${glass}"/>
    <path d="M${x + 8} ${y + h - 10} L${x + w * 0.45} ${y + 8}" stroke="#FFFFFF" stroke-width="3" opacity=".45"/>${m}<path d="M${x + 5} ${y + h / 2} L${x + w - 5} ${y + h / 2}" ${o(2.5, frame)}/>`;
}
function sign(cx, cy, w, h, text, { bg = '#FFF8E8', ink = '#6B3A1F', border = '#8A5A36', rope = true } = {}) {
  const t = String(text || '').trim() || ' ';
  let rows = [t];
  if (t.length > 16 && t.includes(' ')) { const mid = t.length / 2; let best = -1; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i; rows = [t.slice(0, best), t.slice(best + 1)]; }
  const longest = Math.max(...rows.map(r => r.length));
  const fs = Math.min((h * (rows.length > 1 ? 0.36 : 0.56)), (w * 0.8) / Math.max(3, longest * 0.64));
  return `<g>${rope ? `<path d="M${cx - w * 0.3} ${cy - h / 2} L${cx - w * 0.3} ${cy - h / 2 - 14} M${cx + w * 0.3} ${cy - h / 2} L${cx + w * 0.3} ${cy - h / 2 - 14}" ${o(3)}/>` : ''}
    <rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="7" fill="${border}" ${o(3)}/><rect x="${cx - w / 2 + 6}" y="${cy - h / 2 + 6}" width="${w - 12}" height="${h - 12}" rx="4" fill="${bg}"/>
    ${rows.map((r, i) => `<text x="${cx}" y="${cy + (i - (rows.length - 1) / 2) * fs * 1.15}" dy="0.36em" text-anchor="middle" font-family="Plus Jakarta Sans, Poppins, Arial, sans-serif" font-weight="800" font-size="${fs.toFixed(1)}" fill="${ink}" letter-spacing="${(fs * 0.03).toFixed(1)}">${esc(r.toUpperCase())}</text>`).join('')}</g>`;
}

// ---------------- adegan ----------------
function sceneFnb(L, label, T) {
  // warung makan terbuka: tiang kayu, atap genteng, papan nama, etalase, meja kursi
  const x0 = 930, x1 = 1520, gy = 742;
  const lamp = (x) => { L.push({ lamp: [x, 528] }); return `<path d="M${x} 470 L${x} 508" ${o(2)}/><path d="M${x - 16} 524 Q${x} 500 ${x + 16} 524 Z" fill="#F2B84B" ${o(2.5)}/>`; };
  const table = (x) => `<rect x="${x - 54}" y="660" width="108" height="12" rx="3" fill="#B98552" ${o(2.5)}/><path d="M${x - 44} 672 L${x - 44} 724 M${x + 44} 672 L${x + 44} 724" ${o(4)}/>
    ${[-62, 62].map(d => `<rect x="${x + d - 16}" y="694" width="32" height="8" rx="2" fill="#C99561" ${o(2.5)}/><path d="M${x + d - 10} 702 L${x + d - 10} 724 M${x + d + 10} 702 L${x + d + 10} 724" ${o(3)}/>`).join('')}
    <ellipse cx="${x - 18}" cy="656" rx="14" ry="5" fill="#FFFFFF" ${o(2)}/><path d="M${x + 14} 640 L${x + 24} 640 L${x + 22} 658 L${x + 16} 658 Z" fill="#F7C873" ${o(2)}/>`;
  const food = ['#F2B84B', '#D9653F', '#86C068', '#F0E2C0', '#C75B3A', '#F2B84B'];
  return `
    <rect x="${x0 - 30}" y="${gy}" width="${x1 - x0 + 60}" height="22" rx="4" fill="#E2D6C0" ${o(3)}/>
    <rect x="${x0 + 10}" y="470" width="${x1 - x0 - 20}" height="${gy - 470}" fill="#F3E3C6" ${o(3)}/>
    <rect x="${x0 + 10}" y="470" width="${x1 - x0 - 20}" height="36" fill="#E8D2AC"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => `<path d="M${x0 + 10 + i * 48} 506 L${x0 + 10 + i * 48} ${gy}" stroke="#E5CFA9" stroke-width="2"/>`).join('')}
    <!-- papan menu -->
    <rect x="1095" y="530" width="230" height="86" rx="6" fill="#3E2E26" ${o(3)}/>
    ${[0, 1, 2, 3].map(i => `<path d="M1112 ${552 + i * 17} L1190 ${552 + i * 17} M1236 ${552 + i * 17} L1306 ${552 + i * 17}" stroke="#F6EBD2" stroke-width="3" stroke-dasharray="${i % 2 ? '10 6' : '14 5'}" opacity=".85"/>`).join('')}
    <text x="1210" y="546" text-anchor="middle" font-family="Plus Jakarta Sans, Arial" font-weight="800" font-size="13" fill="#FFE07A" letter-spacing="2">${esc(T('MENU'))}</text>
    <!-- etalase -->
    <rect x="955" y="590" width="150" height="120" rx="6" fill="#C99561" ${o(3)}/><rect x="963" y="598" width="134" height="62" rx="4" fill="#DDF0F7" opacity=".85"/>
    ${food.map((c, i) => `<ellipse cx="${982 + (i % 3) * 46}" cy="${618 + Math.floor(i / 3) * 26}" rx="17" ry="8" fill="${c}" ${o(2)}/>`).join('')}
    <path d="M963 640 L1097 640" ${o(2)}/><rect x="963" y="666" width="134" height="36" rx="3" fill="#B98552"/>
    ${table(1210)}${table(1400)}
    ${[1150, 1300, 1450].map(lamp).join('')}
    <!-- tiang -->
    ${[x0 + 10, x1 - 10].map(x => `<rect x="${x - 8}" y="470" width="16" height="${gy - 470}" fill="#9A6A43" ${o(3)}/>`).join('')}
    ${roofTiles(x0 - 50, x1 + 50, 360, 478, 110)}
    <path d="M${x0 + 60} 360 L${x1 - 60} 360" ${o(6, '#B44B2C')}/>
    ${sign(1225, 430, 300, 58, label, { bg: '#FFF8E8', ink: '#6B3A1F' })}
    <!-- papan berdiri -->
    <g transform="translate(870 744)"><path d="M-30 0 L-18 -120 L18 -120 L30 0" fill="none" ${o(4)}/><rect x="-32" y="-128" width="64" height="96" rx="5" fill="#F7EBD3" ${o(3)}/>
      ${[0, 1, 2, 3].map(i => `<circle cx="-16" cy="${-108 + i * 22}" r="7" fill="${['#F2B84B', '#D9653F', '#86C068', '#C75B3A'][i]}"/><path d="M-4 ${-108 + i * 22} L20 ${-108 + i * 22}" stroke="#8A5A36" stroke-width="3"/>`).join('')}</g>
    ${pot(1548, 744, 1, 0)}${pot(905, 744, 0.8, 1)}`;
}
function sceneRetail(L, label, T) {
  const x0 = 960, x1 = 1500, gy = 742;
  let shelf = '';
  const cols = ['#F2643D', '#F5B323', '#2EC27E', '#5B8DEF', '#F062A8', '#17B3C9', '#FFCE3D', '#8E5CCB'];
  const r = rnd(21);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) { const c = cols[Math.floor(r() * cols.length)], hh = 16 + r() * 12; shelf += `<rect x="${1040 + i * 30}" y="${642 - row * 46 - hh}" width="24" height="${hh}" rx="3" fill="${c}" ${o(1.6)}/>`; }
  const awning = Array.from({ length: 12 }, (_, i) => `<path d="M${x0 - 20 + i * 48.3} 560 L${x0 - 20 + (i + 1) * 48.3} 560 L${x0 - 20 + (i + 1) * 48.3} 588 Q${x0 - 20 + (i + 0.5) * 48.3} 606 ${x0 - 20 + i * 48.3} 588 Z" fill="${i % 2 ? '#FFFFFF' : '#E5533A'}" ${o(2.5)}/>`).join('');
  const gas = (x) => `<g transform="translate(${x} ${gy})"><rect x="-17" y="-50" width="34" height="50" rx="12" fill="#5DBB4E" ${o(2.5)}/><rect x="-8" y="-60" width="16" height="12" rx="3" fill="#E5533A" ${o(2)}/><path d="M-17 -26 L17 -26" stroke="#3F7A33" stroke-width="2"/></g>`;
  const gallon = (x) => `<g transform="translate(${x} ${gy})"><path d="M-18 0 L-18 -46 Q-18 -56 -8 -58 L-6 -68 L6 -68 L8 -58 Q18 -56 18 -46 L18 0 Z" fill="#9FD3EE" opacity=".95" ${o(2.5)}/><rect x="-7" y="-76" width="14" height="9" rx="2" fill="#2F7FD1" ${o(2)}/><path d="M-18 -30 L18 -30" stroke="#6BAFD6" stroke-width="2"/></g>`;
  return `
    <rect x="${x0 - 40}" y="${gy}" width="${x1 - x0 + 80}" height="22" rx="4" fill="#E2D6C0" ${o(3)}/>
    <!-- lantai 2 -->
    <rect x="${x0 + 20}" y="350" width="${x1 - x0 - 40}" height="210" fill="#F4E6CE" ${o(3)}/>
    ${win(1030, 392, 120, 120, L)}${win(1310, 392, 120, 120, L)}
    <rect x="1190" y="400" width="80" height="112" rx="3" fill="#C99561" ${o(3)}/><path d="M1180 470 L1280 470" ${o(4)}/>${[1192, 1212, 1232, 1252, 1272].map(x => `<path d="M${x} 470 L${x} 510" ${o(3)}/>`).join('')}<path d="M1180 510 L1280 510" ${o(4)}/>
    ${roofTiles(x0 - 10, x1 + 10, 268, 356, 70)}
    <!-- toko bawah -->
    <rect x="${x0}" y="556" width="${x1 - x0}" height="${gy - 556}" fill="#F7EBD3" ${o(3)}/>
    <rect x="1020" y="600" width="430" height="${gy - 600}" fill="#E9D3AE" ${o(3)}/>
    ${[0, 1, 2].map(i => `<rect x="1030" y="${648 - i * 46}" width="410" height="7" fill="#B98552" ${o(2)}/>`).join('')}${shelf}
    <rect x="1080" y="690" width="300" height="52" rx="4" fill="#C99561" ${o(3)}/><rect x="1096" y="702" width="268" height="26" rx="3" fill="#DDF0F7" opacity=".8"/>
    ${[0, 1, 2, 3, 4, 5].map(i => `<circle cx="${1116 + i * 46}" cy="715" r="8" fill="${cols[i]}"/>`).join('')}
    ${awning}
    ${sign(1230, 528, 320, 54, label, { bg: '#FFF8E8', ink: '#5E3B22', rope: false })}
    <rect x="${x0 - 8}" y="556" width="16" height="${gy - 556}" fill="#B98552" ${o(3)}/><rect x="${x1 - 8}" y="556" width="16" height="${gy - 556}" fill="#B98552" ${o(3)}/>
    ${gas(1470)}${gas(1505)}${gallon(950)}${gallon(990)}
    <rect x="1405" y="704" width="44" height="38" rx="3" fill="#F2B84B" ${o(2.5)}/><path d="M1405 716 L1449 716" ${o(2)}/>
    ${pot(1555, 744, 0.9, 0)}`;
}
function sceneJasa(L, label, T) {
  const x0 = 960, x1 = 1500, gy = 742;
  const washer = (x, y) => `<g transform="translate(${x} ${y})"><rect x="0" y="0" width="70" height="78" rx="6" fill="#FFFFFF" ${o(2.5)}/><rect x="6" y="6" width="58" height="12" rx="2" fill="#E6EEF3"/><circle cx="14" cy="12" r="3" fill="#5B8DEF"/><circle cx="35" cy="47" r="23" fill="#CFE6F2" ${o(2.5)}/><circle cx="35" cy="47" r="15" fill="#9FC8E4"/><path d="M24 42 Q35 34 46 42" stroke="#FFFFFF" stroke-width="3" fill="none" opacity=".7"/></g>`;
  const stack = (x, y) => [['#F062A8', '#FFCE3D', '#5B8DEF'], ['#2EC27E', '#F2643D', '#8E5CCB'], ['#17B3C9', '#F5B323', '#F062A8']].map((cs, i) => cs.map((c, j) => `<rect x="${x + i * 46}" y="${y - j * 13}" width="40" height="12" rx="3" fill="${c}" ${o(1.6)}/>`).join('')).join('');
  return `
    <rect x="${x0 - 40}" y="${gy}" width="${x1 - x0 + 80}" height="22" rx="4" fill="#E2D6C0" ${o(3)}/>
    <rect x="${x0}" y="420" width="${x1 - x0}" height="${gy - 420}" fill="#EEF3F6" ${o(3)}/>
    <rect x="${x0 - 14}" y="404" width="${x1 - x0 + 28}" height="26" rx="4" fill="#3E7FB8" ${o(3)}/>
    <rect x="${x0 - 6}" y="380" width="${x1 - x0 + 12}" height="26" rx="4" fill="#DCE7EE" ${o(3)}/>
    <!-- jendela kaca besar -->
    <rect x="1000" y="520" width="300" height="${gy - 520}" fill="#D6EAF4" ${o(3)}/>
    ${washer(1014, 588)}${washer(1092, 588)}${washer(1170, 588)}${washer(1014, 508 + 0)}
    <rect x="1240" y="600" width="50" height="66" rx="4" fill="#FFFFFF" ${o(2.5)}/><path d="M1252 616 L1278 616 M1252 630 L1278 630 M1252 644 L1270 644" stroke="#9FB3C2" stroke-width="3"/>
    <rect x="1000" y="520" width="300" height="${gy - 520}" fill="none" ${o(3)}/><path d="M1150 520 L1150 ${gy}" ${o(3)}/>
    <path d="M1010 ${gy - 6} L1140 530" stroke="#FFFFFF" stroke-width="5" opacity=".35"/>
    <!-- pintu & rak -->
    <rect x="1320" y="540" width="150" height="${gy - 540}" fill="#F7F1E6" ${o(3)}/>
    <rect x="1330" y="560" width="130" height="8" fill="#9FB3C2"/>${stack(1336, 600)}<rect x="1330" y="616" width="130" height="8" fill="#9FB3C2"/>${stack(1336, 660)}
    <rect x="1330" y="676" width="130" height="66" rx="4" fill="#3E7FB8" ${o(2.5)}/><path d="M1350 700 L1440 700" stroke="#FFFFFF" stroke-width="3" opacity=".6"/>
    ${(L.push({ x: 1003, y: 523, w: 294, h: 216, soft: true }), L.push({ x: 1323, y: 543, w: 144, h: 196, soft: true }), '')}
    ${sign(1230, 476 - 2, 300, 50, label, { bg: '#FFFFFF', ink: '#2E5C86', border: '#3E7FB8', rope: false })}
    <!-- jemuran kecil -->
    <path d="M${x1 + 10} 640 L${x1 + 100} 620" ${o(2)}/><path d="M${x1 + 30} 636 l0 34 l18 0 l0 -38 Z" fill="#F062A8" ${o(2)}/><path d="M${x1 + 62} 629 l-6 30 l22 2 l2 -36 Z" fill="#FFCE3D" ${o(2)}/>
    <path d="M${x1 + 10} 640 L${x1 + 10} ${gy} M${x1 + 100} 620 L${x1 + 100} ${gy}" ${o(4)}/>
    <!-- sepeda -->
    <g transform="translate(905 ${gy})" fill="none" ${o(3, '#3E5A6E')}><circle cx="-30" cy="-22" r="22"/><circle cx="36" cy="-22" r="22"/><path d="M-30 -22 L-6 -58 L28 -58 L36 -22 M-6 -58 L4 -22 L28 -58 M-12 -66 L0 -66 M28 -58 L26 -70 L38 -72"/></g>
    ${pot(1555, 744, 0.85, 1)}`;
}
function sceneOrg(L, label, T) {
  const gy = 742;
  const wing = (x0, x1) => `${[0, 1].map(fl => {
    const y = fl ? 462 : 590;
    return Array.from({ length: Math.round((x1 - x0 - 40) / 64) }, (_, i) => win(x0 + 24 + i * 64, y, 44, 66, L)).join('');
  }).join('')}`;
  return `
    <rect x="860" y="${gy}" width="700" height="22" rx="4" fill="#E2D6C0" ${o(3)}/>
    <!-- tiang bendera -->
    <path d="M880 ${gy} L880 330" ${o(5, '#7C8A96')}/><circle cx="880" cy="326" r="6" fill="#F2B84B" ${o(2)}/>
    <g class="flag"><path d="M884 336 Q920 326 956 338 Q980 344 1002 336 L1002 364 Q980 372 956 366 Q920 354 884 364 Z" fill="#E5533A" ${o(2.5)}/><path d="M884 364 Q920 354 956 366 Q980 372 1002 364 L1002 392 Q980 400 956 394 Q920 382 884 392 Z" fill="#FFFFFF" ${o(2.5)}/></g>
    <rect x="864" y="${gy - 14}" width="32" height="14" rx="2" fill="#CFC3AE" ${o(2.5)}/>
    <!-- sayap kiri & kanan -->
    <rect x="940" y="444" width="230" height="${gy - 444}" fill="#F6EAD5" ${o(3)}/><rect x="1330" y="444" width="230" height="${gy - 444}" fill="#F6EAD5" ${o(3)}/>
    <path d="M940 560 L1170 560 M1330 560 L1560 560" ${o(5, '#C46A45')}/>
    ${wing(940, 1170)}${wing(1330, 1560)}
    ${roofTiles(918, 1192, 360, 448, 60)}${roofTiles(1308, 1582, 360, 448, 60)}
    <!-- bagian tengah -->
    <rect x="1150" y="400" width="200" height="${gy - 400}" fill="#FBF3E4" ${o(3)}/>
    ${roofTiles(1130, 1370, 330, 404, 36)}
    <path d="M1150 330 L1250 236 L1350 330 Z" fill="#FBF3E4" ${o(3)}/><path d="M1172 322 L1250 252 L1328 322 Z" fill="none" ${o(2.5, '#C9B38E')}/>
    <circle cx="1250" cy="292" r="24" fill="#FFFFFF" ${o(3)}/><path d="M1250 292 L1250 278 M1250 292 L1260 298" ${o(3)}/>
    ${win(1170, 420, 70, 74, L)}${win(1260, 420, 70, 74, L)}
    ${sign(1250, 526, 230, 54, label, { bg: '#FFF8E8', ink: '#5A3B26', rope: false })}
    ${[1166, 1210, 1290, 1334].map(x => `<rect x="${x - 7}" y="552" width="14" height="${gy - 552 - 20}" fill="#FFFFFF" ${o(2.5)}/>`).join('')}
    <rect x="1222" y="600" width="56" height="${gy - 620}" fill="#8DB7CF" ${o(3)}/><path d="M1250 600 L1250 ${gy - 20}" ${o(2.5)}/>
    ${[0, 1, 2].map(i => `<rect x="${1140 - i * 12}" y="${gy - 20 + i * 7}" width="${220 + i * 24}" height="7" fill="#E6DCCB" ${o(2)}/>`).join('')}
    <!-- bangku & pot -->
    <g transform="translate(1440 ${gy + 4})"><rect x="-44" y="-30" width="88" height="10" rx="2" fill="#B98552" ${o(2.5)}/><rect x="-44" y="-48" width="88" height="8" rx="2" fill="#B98552" ${o(2.5)}/><path d="M-36 -20 L-36 0 M36 -20 L36 0" ${o(4)}/></g>
    ${pot(1110, 744, 0.75, 1)}${pot(1390, 744, 0.75, 1)}`;
}
function scenePersonal(L, label, T, night) {
  // meja kayu dengan buku catatan keuangan terbuka
  const lines = (x, y, n, w, gap = 22) => Array.from({ length: n }, (_, i) => `<path d="M${x} ${y + i * gap} L${x + w * (i % 3 === 2 ? 0.7 : 1)} ${y + i * gap}" stroke="#C9B9A3" stroke-width="3" stroke-linecap="round"/>`).join('');
  const checks = (x, y, n) => Array.from({ length: n }, (_, i) => `<rect x="${x}" y="${y + i * 26 - 8}" width="14" height="14" rx="3" fill="#FFFFFF" ${o(2, '#8E5CCB')}/>${i < 2 ? `<path d="M${x + 3} ${y + i * 26} l4 4 l7 -9" ${o(2.5, '#2EC27E')} fill="none"/>` : ''}<path d="M${x + 24} ${y + i * 26} L${x + 120 - i * 14} ${y + i * 26}" stroke="#C9B9A3" stroke-width="3" stroke-linecap="round"/>`).join('');
  const lampGlow = night ? `` : '';
  return `
    <!-- meja -->
    <path d="M940 700 L1580 700 L1600 742 L920 742 Z" fill="#C99561" ${o(3)}/><rect x="920" y="742" width="680" height="26" fill="#B07C4A" ${o(3)}/>
    <path d="M950 768 L950 900 M1570 768 L1570 900" ${o(14, '#9A6A43')}/>
    <!-- tanaman kiri & kanan -->
    ${pot(985, 700, 1.05, 0)}${pot(1535, 700, 1.1, 1)}
    <!-- toples koin & celengan -->
    <g transform="translate(1030 470)"><rect x="-34" y="-58" width="68" height="84" rx="12" fill="#DDF0F7" opacity=".9" ${o(2.5)}/><rect x="-38" y="-70" width="76" height="16" rx="4" fill="#C99561" ${o(2.5)}/>
      ${[[-14, 12], [10, 10], [-2, -6], [-18, -18], [14, -16]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="6" fill="#F5B323" ${o(2)}/>`).join('')}
      <rect x="-26" y="-44" width="52" height="16" rx="3" fill="#FFF8E8" ${o(1.6)}/><text x="0" y="-32" text-anchor="middle" font-family="Plus Jakarta Sans, Arial" font-weight="800" font-size="11" fill="#6B3A1F">Rp</text></g>
    <g transform="translate(1110 400)"><ellipse cx="0" cy="0" rx="46" ry="34" fill="#F7A8B8" ${o(2.5)}/><circle cx="38" cy="-8" r="16" fill="#F7A8B8" ${o(2.5)}/><ellipse cx="50" cy="-6" rx="6" ry="8" fill="#F28CA2" ${o(2)}/><circle cx="34" cy="-14" r="2.6" fill="${INK}"/>
      <path d="M-10 -32 L0 -50 L8 -32" fill="#F28CA2" ${o(2)}/><path d="M-26 28 L-26 40 M20 28 L20 40" ${o(6)}/><rect x="-14" y="-36" width="22" height="5" rx="2" fill="${INK}"/>
      <circle cx="-2" cy="-58" r="12" fill="#F5B323" ${o(2)}/><text x="-2" y="-54" text-anchor="middle" font-family="Arial" font-weight="800" font-size="12" fill="#8A5A1F">$</text></g>
    <!-- buku catatan terbuka -->
    <path d="M1060 440 L1250 452 L1250 700 L1048 690 Z" fill="#C75B6A" ${o(3)}/><path d="M1440 440 L1250 452 L1250 700 L1452 690 Z" fill="#C75B6A" ${o(3)}/>
    <path d="M1070 432 Q1160 424 1250 446 L1250 690 Q1160 670 1062 680 Z" fill="#FFFBF2" ${o(3)}/>
    <path d="M1430 432 Q1340 424 1250 446 L1250 690 Q1340 670 1438 680 Z" fill="#FFFBF2" ${o(3)}/>
    <path d="M1250 446 L1250 690" ${o(3, '#C9B9A3')}/>
    <text x="1158" y="470" text-anchor="middle" font-family="Plus Jakarta Sans, Arial" font-weight="800" font-size="15" fill="#5A3B26">${esc(T('CATATAN KEUANGAN'))}</text>
    <path d="M1100 480 L1216 480" stroke="#F062A8" stroke-width="3"/>
    <text x="1090" y="504" font-family="Plus Jakarta Sans, Arial" font-weight="800" font-size="10" fill="#8E5CCB">${esc(T('PEMASUKAN'))}</text>${lines(1090, 520, 3, 120, 18)}
    <text x="1090" y="584" font-family="Plus Jakarta Sans, Arial" font-weight="800" font-size="10" fill="#8E5CCB">${esc(T('PENGELUARAN'))}</text>
    <path d="M1092 662 L1092 600 M1092 662 L1226 662" ${o(2, '#9C8A78')}/>${[0, 1, 2, 3].map(i => `<rect x="${1104 + i * 28}" y="${662 - [24, 40, 30, 52][i]}" width="18" height="${[24, 40, 30, 52][i]}" rx="2" fill="${['#F5B323', '#8E5CCB', '#F2643D', '#2EC27E'][i]}"/>`).join('')}
    <path d="M1100 620 L1150 606 L1176 614 L1222 592" fill="none" ${o(2.5, '#F062A8')}/>
    <text x="1342" y="470" text-anchor="middle" font-family="Plus Jakarta Sans, Arial" font-weight="800" font-size="15" fill="#5A3B26">${esc(T('TABUNGAN'))}</text>
    <path d="M1286 480 L1400 480" stroke="#F5B323" stroke-width="3"/>
    ${checks(1280, 508, 4)}
    <g transform="translate(1352 640)"><circle r="30" fill="#F1E6FA" ${o(2, '#8E5CCB')}/><path d="M0 0 L0 -30 A30 30 0 0 1 26 15 Z" fill="#8E5CCB"/><path d="M0 0 L26 15 A30 30 0 0 1 -18 24 Z" fill="#F5B323"/></g>
    <path d="M1410 606 l8 -6 l8 6 l-8 14 Z" fill="#F062A8"/>
    <!-- pita pembatas -->
    <path d="M1400 432 L1400 470 L1410 462 L1420 470 L1420 432" fill="#F5B323" ${o(2)}/>
    <!-- cangkir kopi, kalender, pensil -->
    <g transform="translate(1495 610)"><path d="M-26 -30 L26 -30 L22 18 L-22 18 Z" fill="#FFFFFF" ${o(2.5)}/><path d="M26 -20 Q44 -18 40 0 Q36 10 24 8" fill="none" ${o(4)}/><ellipse cx="0" cy="-30" rx="26" ry="7" fill="#7A4E28" ${o(2.5)}/><ellipse cx="0" cy="22" rx="36" ry="8" fill="#FFFFFF" ${o(2.5)}/>
      <g class="steam" fill="none" ${o(2.5, '#C9B9A3')}><path d="M-10 -44 q-8 -12 0 -24 q8 -12 0 -24"/><path d="M8 -46 q-8 -12 0 -24 q8 -12 0 -24"/></g></g>
    <g transform="translate(1500 470)"><rect x="-44" y="-44" width="88" height="80" rx="6" fill="#FFFFFF" ${o(2.5)}/><rect x="-44" y="-44" width="88" height="20" rx="6" fill="#E5533A" ${o(2.5)}/>
      ${Array.from({ length: 15 }, (_, i) => `<rect x="${-34 + (i % 5) * 15}" y="${-16 + Math.floor(i / 5) * 15}" width="9" height="9" rx="2" fill="${i === 7 ? '#8E5CCB' : '#E6DCCB'}"/>`).join('')}
      <path d="M-24 -50 L-24 -38 M24 -50 L24 -38" ${o(4)}/></g>
    <g transform="translate(1440 560) rotate(18)"><rect x="-6" y="-80" width="12" height="96" rx="3" fill="#F5B323" ${o(2)}/><path d="M-6 16 L0 30 L6 16" fill="#F3D8B0" ${o(2)}/></g>
    <!-- kacamata & laptop di meja -->
    <g transform="translate(1150 724)" fill="none" ${o(3)}><circle cx="-20" cy="0" r="14"/><circle cx="20" cy="0" r="14"/><path d="M-6 0 Q0 -6 6 0 M-34 -2 L-52 -8 M34 -2 L52 -8"/></g>
    <path d="M1260 712 L1410 712 L1426 730 L1244 730 Z" fill="#C8CDD3" ${o(3)}/><path d="M1312 721 L1360 721" stroke="#9AA3AC" stroke-width="3"/>
    <g transform="translate(1012 724)"><rect x="-24" y="-8" width="48" height="16" rx="8" fill="#F5B323" ${o(2)}/><circle cx="-10" cy="0" r="5" fill="#FFE07A"/></g>
    ${lampGlow}`;
}

const SCENES = { fnb: sceneFnb, retail: sceneRetail, jasa: sceneJasa, bendahara: sceneOrg, personal: scenePersonal };

// Gambar adegan lengkap (isi <svg>, tanpa elemen svg pembungkus)
export function drawScene(kind, { night = false, label = '', T = (s) => s, id = 'sc' } = {}) {
  const L = [];
  const build = (SCENES[kind] || sceneFnb)(L, label, T, night);
  // sisi kiri dibiarkan lapang untuk teks sampul; pepohonan hanya di dekat bangunan
  const leftDeco = kind === 'personal'
    ? `${tree(860, 700, 0.75)}`
    : kind === 'bendahara' ? `${palm(900, 720, 0.8, true)}` : `${palm(905, 720, 0.85, true)}`;
  const big = kind === 'personal' ? 'transform="translate(1600 900) scale(1.16) translate(-1600 -900)"' : '';
  const land = `${hills()}${path()}${leftDeco}${grassTufts(9)}<g ${big}>${build}</g>
    ${bush(1580, 800, 0.9, 11)}${bush(820, 880, 1.1, 19)}${bush(1240, 890, 1.2, 13)}`;
  // cahaya malam: jendela & lampu menyala
  const lights = night ? L.map(w => w.lamp
    ? `<circle cx="${w.lamp[0]}" cy="${w.lamp[1]}" r="60" fill="url(#${id}glow)"/><circle cx="${w.lamp[0]}" cy="${w.lamp[1] - 4}" r="9" fill="#FFE9A8"/>`
    : `<rect x="${w.x - 14}" y="${w.y - 14}" width="${w.w + 28}" height="${w.h + 28}" fill="url(#${id}glow)" opacity=".45"/><rect x="${w.x}" y="${w.y}" width="${w.w}" height="${w.h}" fill="#FFD27A" opacity="${w.soft ? 0.38 : 0.88}"/>${w.soft ? '' : Array.from({ length: (w.bars || 2) - 1 }, (_, i) => `<path d="M${w.x + (w.w * (i + 1)) / (w.bars || 2)} ${w.y} L${w.x + (w.w * (i + 1)) / (w.bars || 2)} ${w.y + w.h}" stroke="#7A5A6E" stroke-width="3"/>`).join('') + `<path d="M${w.x} ${w.y + w.h / 2} L${w.x + w.w} ${w.y + w.h / 2}" stroke="#7A5A6E" stroke-width="3"/>`}`).join('') : '';
  const deskLamp = night && kind === 'personal'
    ? `<path d="M1000 620 L1240 700 L1000 700 Z" fill="url(#${id}glow)" opacity=".0"/><circle cx="1196" cy="505" r="290" fill="url(#${id}glow)" opacity=".55"/>` : '';
  const nightShops = night && kind !== 'personal' && kind !== 'bendahara'
    ? `<ellipse cx="1230" cy="640" rx="320" ry="150" fill="url(#${id}glow)" opacity=".55"/>` : '';
  return `<defs>${sky(id, night)}
      <radialGradient id="${id}glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFD98A" stop-opacity=".85"/><stop offset="1" stop-color="#FFB45E" stop-opacity="0"/></radialGradient>
      <filter id="${id}night" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.47 0.04 0.06 0 0.03  0.02 0.44 0.08 0 0.04  0.05 0.08 0.62 0 0.12  0 0 0 1 0"/></filter></defs>
    <rect width="${SCENE_W}" height="${SCENE_H}" fill="url(#${id}sky)"/>
    ${night ? `${stars(5)}${moon(id, 1210, 130)}${cloud(380, 150, 1.1, true)}${cloud(1450, 230, 0.8, true)}` : `${sun(id, 1200, 140)}${cloud(330, 130, 1.1)}${cloud(720, 90, 0.8)}${cloud(1460, 210, 0.9)}${cloud(980, 250, 0.6)}${birds()}`}
    <g ${night ? `filter="url(#${id}night)"` : ''}>${land}</g>
    ${nightShops}${deskLamp}${lights}`;
}
