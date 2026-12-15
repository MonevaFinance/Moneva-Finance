// Pustaka grafik SVG ringan (tanpa dependensi), gaya mengikuti dashboard referensi:
// line/area, donut dengan angka di tengah, bar horizontal, kolom (berkelompok/bertumpuk),
// cincin progres, dan sparkline. Semua responsif & punya tooltip.
import { esc, rpShort } from './util.js';

const specs = new Map();
let seq = 0;

export function chart(type, spec) {
  const id = 'c' + (++seq);
  specs.set(id, { type, spec });
  const h = spec.height || (type === 'donut' ? 220 : type === 'hbar' ? Math.max(120, (spec.items?.length || 4) * 34 + 12) : 240);
  return `<div class="chart chart-${type}" data-cid="${id}" style="height:${h}px" role="img" aria-label="${esc(spec.aria || '')}"></div>`;
}

const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(entries => {
  for (const e of entries) {
    const el = e.target;
    const w = Math.round(e.contentRect.width);
    if (w && w !== Number(el.dataset.w)) draw(el);
  }
}) : null;

export function mountCharts(root = document) {
  root.querySelectorAll('.chart[data-cid]').forEach(el => {
    if (el.dataset.mounted) return;
    el.dataset.mounted = '1';
    draw(el);
    ro?.observe(el);
  });
}

function draw(el) {
  const s = specs.get(el.dataset.cid); if (!s) return;
  const w = el.clientWidth || 320, h = el.clientHeight || 220;
  el.dataset.w = w;
  const fn = { line: line, donut: donut, hbar: hbar, columns: columns, heatmap: heatmap, gauge: gauge, stack: stack }[s.type];
  el.innerHTML = fn ? fn(s.spec, w, h) : '';
}

// ---------- skala ----------
// perkiraan lebar teks (px) untuk font UI ukuran fs
const textW = (str, fs = 11) => String(str).length * fs * 0.58 + 2;
const fitText = (str, maxW, fs = 11) => { str = String(str); if (textW(str, fs) <= maxW) return str; const n = Math.max(1, Math.floor((maxW - 2) / (fs * 0.58)) - 1); return str.slice(0, n).trimEnd() + '…'; };

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  const n = f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10;
  return n * p;
}
const fmtDefault = (v) => rpShort(v);
const tip = (html) => `data-tip="${esc(html)}"`;

// ---------- LINE / AREA ----------
function line(sp, W, H) {
  const { labels = [], series = [], area = true, fmt = fmtDefault, yfmt } = sp;
  const padL = 52, padR = 14, padT = 14, padB = 26;
  const iw = W - padL - padR, ih = H - padT - padB;
  const maxV = niceMax(Math.max(1, ...series.flatMap(s => s.values.map(v => v || 0))));
  const n = labels.length;
  const x = i => padL + (n <= 1 ? iw / 2 : (i * iw) / (n - 1));
  const y = v => padT + ih - (v / maxV) * ih;
  const ticks = 5;
  let g = '';
  for (let i = 0; i <= ticks; i++) {
    const v = (maxV * i) / ticks, yy = y(v);
    g += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" class="grid"/>`;
    g += `<text x="${padL - 8}" y="${yy + 4}" class="axis" text-anchor="end">${esc((yfmt || (v2 => rpShort(v2, true)))(v))}</text>`;
  }
  const step = Math.ceil(n / Math.max(1, Math.floor(iw / 46)));
  labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 6}" class="axis" text-anchor="middle">${esc(l)}</text>`; });
  let body = '';
  series.forEach((s, si) => {
    const pts = s.values.map((v, i) => [x(i), y(v || 0)]);
    if (!pts.length) return;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const gid = 'lg' + Math.random().toString(36).slice(2, 8);
    if (area && si === 0) {
      body += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${s.color};stop-opacity:.32"/><stop offset="1" style="stop-color:${s.color};stop-opacity:.02"/></linearGradient></defs>`;
      body += `<path d="${d} L${pts[pts.length - 1][0]} ${padT + ih} L${pts[0][0]} ${padT + ih} Z" fill="url(#${gid})" class="area-in"/>`;
    }
    body += `<path d="${d}" class="line-in" fill="none" style="stroke:${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="5 5"' : ''} pathLength="1"/>`;
    pts.forEach((p, i) => {
      body += `<circle cx="${p[0]}" cy="${p[1]}" r="4.2" class="dot" style="stroke:${s.color}" ${tip(`<b>${labels[i]}</b><br>${s.name ? s.name + ': ' : ''}${fmt(s.values[i] || 0)}`)}/>`;
    });
  });
  // area hover per kolom (memudahkan di layar sentuh)
  let hit = '';
  if (n > 1) labels.forEach((l, i) => {
    const html = `<b>${esc(l)}</b>` + series.map(s => `<br><i style="background:${s.color}"></i>${esc(s.name || '')} ${esc(fmt(s.values[i] || 0))}`).join('');
    const x0 = i === 0 ? padL : (x(i - 1) + x(i)) / 2, x1 = i === n - 1 ? W - padR : (x(i) + x(i + 1)) / 2;
    hit += `<rect x="${x0}" y="${padT}" width="${x1 - x0}" height="${ih}" fill="transparent" data-tiphtml="${esc(html)}"/>`;
  });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}${body}${hit}</svg>`;
}

// ---------- DONUT ----------
function donut(sp, W, H) {
  const { items = [], center = {}, fmt = fmtDefault, legend = true, thickness } = sp;
  const total = items.reduce((a, b) => a + (b.value || 0), 0) || 1;
  const narrow = W < 260 || !legend;
  const size = Math.min(H - 8, narrow ? W - 8 : W * 0.46);
  const cx = narrow ? W / 2 : size / 2 + 6, cy = H / 2, r = size / 2 - 4, th = thickness || Math.max(16, r * 0.26);
  const R = r - th / 2;
  let a0 = -Math.PI / 2, arcs = '';
  const gap = items.filter(i => i.value > 0).length > 1 ? 0.018 : 0;
  items.forEach((it, idx) => {
    if (!(it.value > 0)) return;
    const frac = it.value / total;
    const a1 = a0 + frac * Math.PI * 2;
    const s = a0 + gap, e = Math.max(s + 0.001, a1 - gap);
    const large = e - s > Math.PI ? 1 : 0;
    const p = (a) => [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    const [x0, y0] = p(s), [x1, y1] = p(e);
    const d = frac >= 0.9999
      ? `M${cx} ${cy - R} A${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R}`
      : `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
    arcs += `<path d="${d}" fill="none" style="stroke:${it.color};--d:${idx * 70}ms" stroke-width="${th}" class="arc" ${tip(`<b>${it.label}</b><br>${fmt(it.value)} · ${(frac * 100).toFixed(1)}%`)}/>`;
    a0 = a1;
  });
  if (!items.some(i => i.value > 0)) arcs = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" class="arc-empty" stroke-width="${th}"/>`;
  const cv = String(center.value ?? ''), inner = (R - th / 2) * 2 * 0.86;
  const fs = Math.max(12, Math.min(r * 0.34, inner / Math.max(1, cv.length * 0.58)));
  const c = `<text x="${cx}" y="${cy + 2}" text-anchor="middle" class="donut-val" style="font-size:${fs.toFixed(1)}px">${esc(cv)}</text>
    <text x="${cx}" y="${cy + 6 + Math.max(12, r * 0.2)}" text-anchor="middle" class="donut-lbl">${esc(fitText(center.label ?? '', inner * 0.92, 11))}</text>`;
  let svg = `<svg width="${narrow ? W : size + 12}" height="${H}" viewBox="0 0 ${narrow ? W : size + 12} ${H}">${arcs}${c}</svg>`;
  if (!legend) return svg;
  const leg = items.map(it => `<li ${tip(`<b>${it.label}</b><br>${fmt(it.value)} · ${((it.value / total) * 100).toFixed(1)}%`)}><i style="background:${it.color}"></i><span>${esc(it.label)}</span><em>${((it.value / total) * 100).toFixed(0)}%</em></li>`).join('');
  return narrow
    ? `<div class="donut-wrap narrow">${svg}</div>`
    : `<div class="donut-wrap">${svg}<ul class="legend">${leg}</ul></div>`;
}

// ---------- BAR HORIZONTAL ----------
function hbar(sp, W, H) {
  const { items = [], fmt = fmtDefault, color = 'var(--c1)', max, labelW, suffix } = sp;
  const n = items.length || 1;
  const lw = Math.min(labelW || Math.max(70, Math.min(170, W * 0.32)), W * 0.42);
  const vw = Math.min(96, Math.max(54, ...items.map(it => textW(String(it.display ?? fmt(it.value)) + (suffix || ''), 10.5) + 10)));
  const rowH = (H - 6) / n, bh = Math.min(22, rowH * 0.62);
  const mx = max || Math.max(1, ...items.map(i => Math.max(i.value || 0, i.target || 0)));
  const iw = W - lw - vw - 12;
  let out = '';
  items.forEach((it, i) => {
    const y = 3 + i * rowH + (rowH - bh) / 2;
    const w = Math.max(2, (Math.max(0, it.value || 0) / mx) * iw);
    const col = it.color || (it.highlight ? 'var(--c3)' : (sp.mutedOthers && i > 0 ? 'var(--bar-muted)' : color));
    const label = String(it.label);
    const short = fitText(label, lw - 14, 11.5);
    out += `<text x="${lw - 10}" y="${y + bh / 2 + 4}" class="axis lbl" text-anchor="end">${esc(short)}</text>`;
    if (it.target) {
      const tw = (it.target / mx) * iw;
      out += `<rect x="${lw}" y="${y}" width="${tw}" height="${bh}" rx="3" class="bar-target"/>`;
    }
    out += `<rect x="${lw}" y="${y}" width="${w}" height="${bh}" rx="3" style="fill:${col};--d:${i * 50}ms" class="bar-h" ${tip(`<b>${label}</b><br>${fmt(it.value)}${it.note ? '<br>' + it.note : ''}`)}/>`;
    const vt = String(it.display ?? fmt(it.value)) + (suffix || '');
    const after = lw + Math.max(w, it.target ? (it.target / mx) * iw : 0) + 8;
    if (after + textW(vt, 10.5) <= W - 2) out += `<text x="${after}" y="${y + bh / 2 + 4}" class="axis val">${esc(vt)}</text>`;
    else out += `<text x="${W - 2}" y="${y + bh / 2 + 4}" class="axis val" text-anchor="end">${esc(vt)}</text>`;
  });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`;
}

// ---------- KOLOM ----------
function columns(sp, W, H) {
  const { labels = [], series = [], fmt = fmtDefault, stacked = false, yfmt, highlight = [] } = sp;
  const padL = 50, padR = 8, padT = 22, padB = 26;
  const iw = W - padL - padR, ih = H - padT - padB;
  const n = labels.length || 1;
  const totals = labels.map((_, i) => stacked ? series.reduce((a, s) => a + (s.values[i] || 0), 0) : Math.max(...series.map(s => s.values[i] || 0)));
  const maxV = niceMax(Math.max(1, ...totals));
  const y = v => padT + ih - (v / maxV) * ih;
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = (maxV * i) / 4, yy = y(v);
    g += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" class="grid"/>`;
    g += `<text x="${padL - 8}" y="${yy + 4}" class="axis" text-anchor="end">${esc((yfmt || (v2 => rpShort(v2, true)))(v))}</text>`;
  }
  const slot = iw / n;
  const groupW = Math.min(slot * 0.72, stacked ? 46 : 26 * series.length + 8);
  const bw = stacked ? groupW : (groupW - (series.length - 1) * 4) / series.length;
  const showVals = sp.values !== false && n <= 12 && (stacked || series.length === 1) && slot > 34;
  let body = '';
  labels.forEach((l, i) => {
    const gx = padL + i * slot + (slot - groupW) / 2;
    let acc = 0;
    series.forEach((s, si) => {
      const v = s.values[i] || 0;
      const bx = stacked ? gx : gx + si * (bw + 4);
      const top = stacked ? y(acc + v) : y(v);
      const bottom = stacked ? y(acc) : y(0);
      const col = highlight.includes(i) && s.hcolor ? s.hcolor : s.color;
      body += `<rect x="${bx}" y="${top}" width="${bw}" height="${Math.max(0, bottom - top)}" rx="${stacked ? 2 : 3}" style="fill:${col};--d:${i * 35}ms" class="bar-v" ${tip(`<b>${l}</b><br>${s.name ? s.name + ': ' : ''}${fmt(v)}`)}/>`;
      acc += v;
    });
    const vtxt = sp.vfmt ? sp.vfmt(totals[i]) : rpShort(totals[i], true);
    if (showVals && totals[i] > 0 && textW(vtxt, 10.5) <= slot - 2) body += `<text x="${gx + groupW / 2}" y="${Math.max(12, y(totals[i]) - 6)}" class="axis val" text-anchor="middle">${esc(vtxt)}</text>`;
    const step = Math.ceil(n / Math.max(1, Math.floor(iw / 40)));
    if (i % step === 0) body += `<text x="${padL + i * slot + slot / 2}" y="${H - 7}" class="axis" text-anchor="middle">${esc(l)}</text>`;
  });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}${body}</svg>`;
}

// ---------- HEATMAP (mis. hari × jam, atau kalender harian) ----------
function heatmap(sp, W, H) {
  const { rows = [], cols = [], values = [], fmt = fmtDefault, color = 'var(--c1)', colStep = 1 } = sp;
  const padL = sp.padL ?? 44, padT = 20, gap = 3;
  const cw = (W - padL) / Math.max(1, cols.length), ch = Math.min(30, (H - padT) / Math.max(1, rows.length));
  const mx = Math.max(1, ...values.flat().map(v => v || 0));
  let out = '';
  cols.forEach((c, j) => { if (j % colStep === 0) out += `<text x="${padL + j * cw + cw / 2}" y="12" class="axis" text-anchor="middle">${esc(c)}</text>`; });
  rows.forEach((r, i) => {
    out += `<text x="${padL - 8}" y="${padT + i * ch + ch / 2 + 4}" class="axis" text-anchor="end">${esc(r)}</text>`;
    cols.forEach((c, j) => {
      const v = values[i]?.[j];
      if (v == null) return;
      const k = v > 0 ? 0.14 + 0.86 * (v / mx) : 0;
      out += `<rect x="${padL + j * cw + gap / 2}" y="${padT + i * ch + gap / 2}" width="${Math.max(1, cw - gap)}" height="${Math.max(1, ch - gap)}" rx="${Math.min(6, ch / 4)}" style="fill:${v > 0 ? color : 'var(--bar-muted)'};fill-opacity:${v > 0 ? k.toFixed(3) : 0.35};--d:${(i * cols.length + j) * 4}ms" class="cell" ${tip(`<b>${r} · ${c}</b><br>${fmt(v)}`)}/>`;
    });
  });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`;
}

// ---------- GAUGE (setengah lingkaran) ----------
function gauge(sp, W, H) {
  const { value = 0, target, label = '', sub = '', color = 'var(--c1)', max = 1 } = sp;
  const r = Math.min(W / 2 - 12, H - 40), cx = W / 2, cy = r + 14, th = Math.max(14, r * 0.2);
  const p = (f) => { const a = Math.PI * (1 - Math.max(0, Math.min(1, f))); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const arc = (f0, f1) => { const [x0, y0] = p(f0), [x1, y1] = p(f1); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  const f = Math.min(1, value / max);
  let out = `<path d="${arc(0, 1)}" fill="none" class="arc-empty" stroke-width="${th}" stroke-linecap="round"/>`;
  if (f > 0) out += `<path d="${arc(0, Math.max(0.005, f))}" fill="none" style="stroke:${color}" stroke-width="${th}" stroke-linecap="round" class="gauge-fg" pathLength="1"/>`;
  if (target != null) { const [tx, ty] = p(Math.min(1, target / max)); const [ix, iy] = [cx + (tx - cx) * 0.72, cy + (ty - cy) * 0.72]; out += `<line x1="${ix}" y1="${iy}" x2="${cx + (tx - cx) * 1.13}" y2="${cy + (ty - cy) * 1.13}" style="stroke:var(--star)" stroke-width="3.5" stroke-linecap="round"/>`; }
  out += `<text x="${cx}" y="${cy - 6}" text-anchor="middle" class="donut-val" style="font-size:${Math.max(18, r * 0.36)}px">${esc(label)}</text>`;
  if (sub) out += `<text x="${cx}" y="${cy + 16}" text-anchor="middle" class="donut-lbl">${esc(sub)}</text>`;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`;
}

// ---------- BAR PROGRES BERTUMPUK (komposisi 100%) ----------
function stack(sp, W) {
  const { items = [], fmt = fmtDefault } = sp;
  const tot = items.reduce((a, b) => a + Math.max(0, b.value || 0), 0) || 1;
  let x = 0;
  const bars = items.map((it, i) => {
    const w = (Math.max(0, it.value || 0) / tot) * 100;
    const seg = `<span class="seg" style="left:${x}%;width:${w}%;background:${it.color};--d:${i * 80}ms" ${tip(`<b>${it.label}</b><br>${fmt(it.value)} · ${(w).toFixed(1)}%`)}></span>`;
    x += w; return seg;
  }).join('');
  const leg = items.map(it => `<li ${tip(`<b>${it.label}</b><br>${fmt(it.value)}`)}><i style="background:${it.color}"></i><span>${esc(it.label)}</span><em>${((Math.max(0, it.value || 0) / tot) * 100).toFixed(0)}% · ${esc(fmt(it.value))}</em></li>`).join('');
  return `<div class="stackbar">${bars}</div><ul class="legend stack-legend">${leg}</ul>`;
}

// ---------- kecil: cincin progres & sparkline (langsung jadi string) ----------
export function ring(p, { size = 64, stroke = 7, color = 'var(--c1)', label } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p || 0));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" class="ring-bg" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:${color};--c:${c};--o:${c * (1 - v)}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ring-fg"/>
    <text x="50%" y="50%" dy="4" text-anchor="middle" class="ring-txt">${esc(label ?? Math.round(v * 100) + '%')}</text></svg>`;
}

export function spark(values, { w = 90, h = 28, color = 'var(--c1)' } = {}) {
  if (!values.length) return '';
  const mx = Math.max(...values, 1), mn = Math.min(...values, 0);
  const x = i => (i * (w - 4)) / Math.max(1, values.length - 1) + 2;
  const y = v => h - 3 - ((v - mn) / (mx - mn || 1)) * (h - 6);
  const d = values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="spark"><path d="${d}" fill="none" style="stroke:${color}" stroke-width="2" stroke-linecap="round"/></svg>`;
}

// ---------- tooltip global ----------
let tipEl = null;
export function initTooltips() {
  tipEl = document.createElement('div'); tipEl.className = 'tooltip'; document.body.appendChild(tipEl);
  const show = (e) => {
    const t = e.target.closest?.('[data-tip],[data-tiphtml]'); if (!t) { tipEl.classList.remove('on'); return; }
    tipEl.innerHTML = t.getAttribute('data-tiphtml') || t.getAttribute('data-tip');
    tipEl.classList.add('on');
    const pt = e.touches?.[0] || e;
    const r = tipEl.getBoundingClientRect();
    let x = pt.clientX + 14, y = pt.clientY - r.height - 10;
    if (x + r.width > innerWidth - 8) x = pt.clientX - r.width - 14;
    if (y < 8) y = pt.clientY + 16;
    tipEl.style.transform = `translate(${x}px,${y}px)`;
  };
  document.addEventListener('pointermove', show, { passive: true });
  document.addEventListener('pointerdown', show, { passive: true });
  document.addEventListener('scroll', () => tipEl.classList.remove('on'), { passive: true, capture: true });
}
