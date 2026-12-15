// Sampul persona (muncul setelah mode dipilih / saat aplikasi dibuka).
import * as db from '../db.js';
import { t, getLang } from '../i18n.js';
import { icon } from '../icons.js';
import { coverSVG, star } from '../covers.js';
import { esc, rpShort, pct, num, sum, toDate } from '../util.js';
import { txs, isSale, cogsOf, totalBalance, goalSaved } from '../analytics.js';
import { UMKM } from '../personas.js';

export function show() {
  const b = db.book(); if (!b) return;
  document.querySelector('.cover')?.remove();
  const th = document.documentElement.dataset.theme || 'light';
  const y = new Date().getFullYear();
  const list = txs().filter(x => toDate(x.date).getFullYear() === y);
  let eyebrow, tagline, sub, k;
  if (b.mode === 'personal') {
    eyebrow = t('Catatan Keuangan Pribadi'); tagline = t('Pelan-pelan, asal sadar ke mana uang pergi.');
    sub = t('Arus kas, pos alokasi, jurnal mindful & target tabungan · {y}', { y });
    const m = new Date().getMonth();
    k = [[t('Saldo total'), rpShort(totalBalance())], [t('Tabungan terkumpul'), rpShort(sum(db.rows('goals'), goalSaved))],
      [t('Keluar bulan ini'), rpShort(sum(list.filter(x => x.type === 'expense' && !x.goal_id && toDate(x.date).getMonth() === m), x => x.amount))]];
  } else if (b.mode === 'bendahara') {
    eyebrow = t('Laporan Keuangan Organisasi'); tagline = b.settings?.event || t('Amanah, rapi, dan transparan.');
    sub = [b.settings?.org_name, t('Buku kas, anggaran & draf LPJ')].filter(Boolean).join(' · ');
    const all = txs();
    const inc = sum(all.filter(x => x.type === 'income'), x => x.amount), exp = sum(all.filter(x => x.type === 'expense'), x => x.amount);
    k = [[t('Pemasukan'), rpShort(inc)], [t('Pengeluaran'), rpShort(exp)], [t('Saldo kas'), rpShort(totalBalance())]];
  } else {
    const S = UMKM[b.sector] || UMKM.fnb;
    eyebrow = t('Laporan Kinerja Usaha') + ' · ' + y;
    tagline = { fnb: t('Masakan rumahan, rasa yang dirindukan.'), retail: t('Karya lokal, dipakai dengan bangga.'), jasa: t('Layanan sepenuh hati, pelanggan kembali lagi.') }[b.sector] || '';
    sub = t('{s} · Penjualan, produk & operasional, Januari–Desember {y}', { s: t(S.label), y });
    const sales = list.filter(isSale); const rev = sum(sales, x => x.amount), cg = sum(sales, cogsOf);
    k = [[t('Penjualan bersih'), rpShort(rev)], [t('Transaksi'), num(sales.length)], [t('Margin kotor'), pct(rev ? (rev - cg) / rev : 0, 1)]];
  }
  const words = String(b.name).trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : '';
  const mobile = innerWidth < 760 || innerWidth < innerHeight;
  const el = document.createElement('div');
  el.className = 'cover';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', t('Sampul'));
  el.innerHTML = `<div class="scene">${coverSVG(b, th, { mobile })}</div>
    <div class="top">
      <div class="pill"><button class="${getLang() === 'id' ? 'on' : ''}" data-lang="id">ID</button><button class="${getLang() === 'en' ? 'on' : ''}" data-lang="en">EN</button></div>
      <div class="pill"><button class="${th === 'light' ? 'on' : ''}" data-th="light">${icon('sun', 15)}<span class="lbl">${t('Terang')}</span></button><button class="${th === 'dark' ? 'on' : ''}" data-th="dark">${icon('moon', 15)}<span class="lbl">${t('Gelap')}</span></button></div>
    </div>
    <div class="content">
      <div class="eyebrow">${esc(eyebrow)}</div>
      <h1>${esc(words.join(' '))}${last ? `<em>${esc(last)}</em>` : ''}</h1>
      <div class="orn">··· ${star(15)} ···</div>
      <p class="tag">${esc(tagline)}<small>${esc(sub)}</small></p>
      <div class="kpis">${k.map(([l, v]) => `<div><small>${star(10)} ${esc(l)}</small><b class="num">${esc(v)}</b></div>`).join('')}</div>
      <button class="btn ${th === 'dark' ? 'gold' : 'primary'} cta" data-open>${t('Buka Dashboard')} ${icon('chevronR', 18)}</button>
      <div class="foot">${db.state.mode === 'cloud' ? t('Tersinkron dengan akun {e}', { e: esc(db.state.user?.email || '') }) : t('Mode lokal · data tersimpan di perangkat ini')}</div>
    </div>`;
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  const close = () => { el.remove(); document.body.style.overflow = ''; sessionStorage.setItem('moneva.cover', '0'); };
  el.querySelector('[data-open]').onclick = close;
  el.querySelector('[data-open]').focus();
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
