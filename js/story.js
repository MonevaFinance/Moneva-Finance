// Rekap mingguan bergaya "story" (1080×1920) bersama Mobi, bisa dibagikan atau diunduh.
import * as db from './db.js';
import { t, getLang } from './i18n.js';
import { rp, rpShort, sum, toDate, addDays, startOfDay, pct, dName, download } from './util.js';
import { txs, isSale, cogsOf, totalBalance, rank } from './analytics.js';
import { kindOf, UMKM } from './personas.js';
import { openSheet, toast } from './ui.js';
import { duesPaidFor, duesAmount } from './biz.js';

const W = 1080, H = 1920;
const img = (src) => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const fmtD = (d) => d.toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short' });

function stats() {
  const b = db.book(), end = new Date(), start = startOfDay(addDays(end, -6)), pStart = addDays(start, -7);
  const all = txs();
  const cur = all.filter(x => toDate(x.date) >= start), prev = all.filter(x => toDate(x.date) >= pStart && toDate(x.date) < start);
  const byDay = Array(7).fill(0);
  const S = { b, start, end, cards: [], bars: [], days: byDay, dayLabel: '' };
  const dayIdx = (x) => Math.min(6, Math.floor((toDate(x.date) - start) / 864e5));
  const change = (a, c) => (c ? (a - c) / c : null);
  if (b.mode === 'personal') {
    const exp = cur.filter(x => x.type === 'expense' && !x.goal_id), pexp = prev.filter(x => x.type === 'expense' && !x.goal_id);
    const E = sum(exp, x => x.amount), PE = sum(pexp, x => x.amount);
    for (const x of exp) byDay[dayIdx(x)] += x.amount;
    const wants = sum(exp.filter(x => (x.kind || kindOf(b, x.category, db.rows('categories'))) === 'want'), x => x.amount);
    const saved = sum(cur.filter(x => x.goal_id), x => x.amount);
    const moods = db.rows('journals').filter(j => toDate(j.date) >= start);
    S.big = { label: t('Total pengeluaran'), value: rp(E), delta: change(E, PE), goodDown: true };
    S.cards = [[t('Pemasukan'), rpShort(sum(cur.filter(x => x.type === 'income'), x => x.amount))], [t('Ditabung'), rpShort(saved)], [t('Porsi keinginan'), pct(E ? wants / E : 0)], [t('Catatan jurnal'), String(moods.length)]];
    S.bars = rank(exp, x => x.category).slice(0, 4).map(r => [t(r.label), r.value]);
    S.barTitle = t('Kategori teratas');
    S.dayTitle = t('Pengeluaran per hari');
    const d = change(E, PE);
    S.tip = d == null ? t('Minggu pertama tercatat. Terus catat supaya Mobi bisa membaca polamu!') : d <= 0 ? t('Kamu {p} lebih hemat dari minggu lalu. Keren, pertahankan!', { p: pct(-d) }) : t('Pengeluaran naik {p}. Coba jeda 24 jam sebelum belanja keinginan, ya.', { p: pct(d) });
  } else if (b.mode === 'bendahara') {
    const inc = cur.filter(x => x.type === 'income'), exp = cur.filter(x => x.type === 'expense');
    for (const x of exp) byDay[dayIdx(x)] += x.amount;
    const ms = db.rows('members').filter(m => m.active !== false);
    const iuran = sum(inc.filter(x => String(x.link || '').startsWith('member:')), x => x.amount);
    S.big = { label: t('Saldo kas'), value: rp(totalBalance()), delta: null };
    S.cards = [[t('Pemasukan'), rpShort(sum(inc, x => x.amount))], [t('Pengeluaran'), rpShort(sum(exp, x => x.amount))], [t('Iuran masuk'), rpShort(iuran)], [t('Transaksi'), String(cur.length)]];
    S.bars = rank(exp, x => x.division || t('Umum')).slice(0, 4).map(r => [r.label, r.value]);
    S.barTitle = t('Pengeluaran per bidang');
    S.dayTitle = t('Pengeluaran per hari');
    const now = new Date(), key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const paid = ms.filter(m => duesAmount(m) && duesPaidFor(m, key) >= duesAmount(m)).length;
    S.tip = ms.length ? t('{p} anggota sudah bayar iuran bulan ini. Laporan rapi = kepercayaan anggota naik!', { p: `${paid}/${ms.length}` }) : t('Semua transaksi minggu ini sudah tercatat rapi. Mantap, Bendahara!');
  } else {
    const sales = cur.filter(isSale), ps = prev.filter(isSale);
    const R = sum(sales, x => x.amount), PR = sum(ps, x => x.amount);
    for (const x of sales) byDay[dayIdx(x)] += x.amount;
    const items = sales.flatMap(x => x.items || []);
    S.big = { label: t('Penjualan minggu ini'), value: rp(R), delta: change(R, PR) };
    S.cards = [[t('Transaksi'), String(sales.length)], [t('Rata-rata/transaksi'), rpShort(R / (sales.length || 1))], [t('Margin kotor'), pct(R ? (R - sum(sales, cogsOf)) / R : 0)], [t((UMKM[b.sector] || UMKM.fnb).productLabel), String(sum(items, i => i.qty))]];
    S.bars = rank(items, i => i.name, i => i.qty * i.price).slice(0, 4).map(r => [r.label, r.value]);
    S.barTitle = t('Paling laris');
    S.dayTitle = t('Penjualan per hari');
    const best = byDay.indexOf(Math.max(...byDay));
    S.tip = R ? t('Hari paling ramai: {d}. Siapkan stok lebih banyak di hari itu minggu depan!', { d: dName(addDays(start, best).getDay()) }) : t('Belum ada penjualan minggu ini. Yuk catat lewat Kasir Cepat!');
  }
  return S;
}

function rr(x, X, Y, w, h, r) { x.beginPath(); x.roundRect(X, Y, w, h, r); }
function fit(x, text, maxW, size, weight = 800, fam = '"Plus Jakarta Sans", Arial, sans-serif') { let s = size; do { x.font = `${weight} ${s}px ${fam}`; s -= 2; } while (x.measureText(text).width > maxW && s > 12); }

export async function storyBlob() {
  await document.fonts?.ready;
  const S = stats();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  // latar
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2A1450'); g.addColorStop(0.55, '#5B2370'); g.addColorStop(1, '#7A2E6E'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,240,200,.85)'; let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { x.globalAlpha = 0.25 + r() * 0.6; x.beginPath(); x.arc(r() * W, r() * 720, 1 + r() * 2.4, 0, 7); x.fill(); }
  x.globalAlpha = 1;
  const glow = x.createRadialGradient(880, 210, 10, 880, 210, 320); glow.addColorStop(0, 'rgba(255,214,120,.45)'); glow.addColorStop(1, 'rgba(255,214,120,0)'); x.fillStyle = glow; x.fillRect(500, 0, 580, 560);
  const [logo, mobi] = await Promise.all([img('assets/brand/logo-mark-dark.png'), img('assets/brand/mobi.png')]);
  if (logo) x.drawImage(logo, 80, 86, 74, 74 * logo.height / logo.width);
  x.fillStyle = '#FFF4E6'; x.font = '700 44px "Cormorant Garamond", Georgia, serif'; x.fillText('Moneva', 170, 136);
  x.fillStyle = '#F7D448'; x.font = '800 28px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(t('REKAP MINGGU INI').toUpperCase(), 80, 270);
  x.fillStyle = '#FFFFFF'; fit(x, S.b.name, W - 160, 84, 700, '"Cormorant Garamond", Georgia, serif'); x.fillText(S.b.name, 80, 360);
  x.fillStyle = 'rgba(255,244,230,.75)'; x.font = '500 32px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(`${fmtD(S.start)} – ${fmtD(S.end)}`, 80, 414);
  // angka besar
  rr(x, 60, 470, W - 120, 250, 36); x.fillStyle = 'rgba(255,255,255,.1)'; x.fill();
  x.fillStyle = 'rgba(255,244,230,.8)'; x.font = '700 30px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(S.big.label, 100, 535);
  x.fillStyle = '#FFFFFF'; fit(x, S.big.value, W - 200, 96); x.fillText(S.big.value, 100, 640);
  if (S.big.delta != null) {
    const up = S.big.delta >= 0, good = S.big.goodDown ? !up : up;
    const txt = `${up ? '▲' : '▼'} ${pct(Math.abs(S.big.delta))} ${t('vs minggu lalu')}`;
    x.font = '800 28px "Plus Jakarta Sans", Arial, sans-serif'; const tw = x.measureText(txt).width;
    rr(x, 100, 666, tw + 36, 44, 22); x.fillStyle = good ? 'rgba(61,219,143,.22)' : 'rgba(255,122,84,.25)'; x.fill();
    x.fillStyle = good ? '#7CF0B8' : '#FFB199'; x.fillText(txt, 118, 698);
  }
  // kartu kecil
  S.cards.forEach(([l, v], i) => { const X = 60 + (i % 2) * 490, Y = 760 + Math.floor(i / 2) * 170; rr(x, X, Y, 470, 150, 28); x.fillStyle = 'rgba(255,255,255,.08)'; x.fill();
    x.fillStyle = 'rgba(255,244,230,.7)'; x.font = '700 26px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(l, X + 30, Y + 50); x.fillStyle = '#FFFFFF'; fit(x, v, 410, 54); x.fillText(v, X + 30, Y + 118); });
  // grafik per hari
  let y0 = 1130; x.fillStyle = '#F7D448'; x.font = '800 26px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(S.dayTitle.toUpperCase(), 80, y0);
  const mx = Math.max(1, ...S.days); S.days.forEach((v, i) => { const bw = 104, X = 80 + i * 132, h = Math.max(6, (v / mx) * 200); rr(x, X, y0 + 230 - h, bw, h, 16); x.fillStyle = v === mx && v > 0 ? '#F7D448' : 'rgba(255,255,255,.35)'; x.fill();
    x.fillStyle = 'rgba(255,244,230,.75)'; x.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif'; x.textAlign = 'center'; x.fillText(dName(addDays(S.start, i).getDay()), X + bw / 2, y0 + 270); x.textAlign = 'left'; });
  // daftar teratas
  y0 = 1440; x.fillStyle = '#F7D448'; x.font = '800 26px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(S.barTitle.toUpperCase(), 80, y0);
  const bm = Math.max(1, ...S.bars.map(b => b[1]));
  S.bars.forEach(([l, v], i) => { const Y = y0 + 30 + i * 56; x.fillStyle = 'rgba(255,255,255,.12)'; rr(x, 80, Y, 560, 40, 20); x.fill(); x.fillStyle = ['#F7D448', '#FF9BC8', '#7FD8E6', '#B79CFF'][i]; rr(x, 80, Y, Math.max(40, 560 * v / bm), 40, 20); x.fill();
    x.fillStyle = '#2A1450'; fit(x, String(l), 520, 22); x.fillText(String(l).slice(0, 34), 98, Y + 28); });
  if (!S.bars.length) { x.fillStyle = 'rgba(255,244,230,.7)'; x.font = '500 28px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(t('Belum ada data minggu ini.'), 80, y0 + 60); }
  // Mobi + gelembung
  if (mobi) x.drawImage(mobi, 720, 1440, 300, 300 * mobi.height / mobi.width);
  const bx = 80, by = 1740; rr(x, bx, by - 20, 680, 140, 30); x.fillStyle = '#FFF8EC'; x.fill();
  x.beginPath(); x.moveTo(bx + 640, by - 20); x.lineTo(bx + 720, by - 70); x.lineTo(bx + 600, by - 20); x.fill();
  x.fillStyle = '#3A1E48'; x.font = '600 27px "Plus Jakarta Sans", Arial, sans-serif';
  const words = S.tip.split(' '); let line = '', ly = by + 22; const lines = [];
  for (const w of words) { const test = line ? line + ' ' + w : w; if (x.measureText(test).width > 620 && line) { lines.push(line); line = w; } else line = test; } lines.push(line);
  lines.slice(0, 3).forEach((l, i) => x.fillText(l, bx + 30, ly + i * 36));
  x.fillStyle = 'rgba(255,244,230,.6)'; x.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif'; x.textAlign = 'right'; x.fillText(t('dibuat dengan Moneva'), W - 60, H - 34); x.textAlign = 'left';
  return new Promise(res => c.toBlob(res, 'image/png'));
}

export async function openStory() {
  const blob = await storyBlob();
  const url = URL.createObjectURL(blob);
  const file = new File([blob], `moneva-rekap-${new Date().toISOString().slice(0, 10)}.png`, { type: 'image/png' });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  openSheet({
    title: t('Rekap minggu ini'),
    body: `<div class="story-prev"><img src="${url}" alt="${t('Rekap minggu ini')}"></div>
      <div class="row mt">${canShare ? `<button class="btn primary grow" data-share>${t('Bagikan')}</button>` : ''}<button class="btn ${canShare ? '' : 'primary'} grow" data-dl>${t('Unduh gambar')}</button></div>
      <p class="note">${t('Gambar ini berisi angka keuanganmu. Pastikan kamu nyaman sebelum membagikannya.')}</p>`,
    onClose: () => URL.revokeObjectURL(url),
    onMount: (el) => {
      el.querySelector('[data-share]')?.addEventListener('click', async () => { try { await navigator.share({ files: [file], title: t('Rekap minggu ini') }); } catch { /* batal */ } });
      el.querySelector('[data-dl]').onclick = () => { download(file.name, blob); toast(t('Gambar diunduh')); };
    },
  });
}
