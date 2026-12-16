// Daftar transaksi: cari, saring, kelompok per hari, ubah/hapus.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { empty, avatarColor } from '../ui.js';
import { esc, rp, fmtDate, fmtTime, toDate, sum, ymd, mLong, num } from '../util.js';
import { txs } from '../analytics.js';
import { openTxForm } from './input.js';

const F = { q: '', type: 'all', month: null, limit: 150 };
const SRC = { ocr: ['camera', 'Struk'], voice: ['mic', 'Suara'], split: ['split', 'Split'], pos: ['cart', 'Kasir'] };

export function render() {
  const b = db.book();
  const now = new Date();
  const month = F.month || ymd(now).slice(0, 7);
  let list = txs().filter(x => x.date.slice(0, 7) === month || F.month === 'all');
  if (F.type !== 'all') list = list.filter(x => x.type === F.type);
  if (F.q) {
    const q = F.q.toLowerCase();
    list = list.filter(x => [x.note, x.merchant, x.category, x.customer, x.ref_no, x.channel, ...(x.items || []).map(i => i.name)].some(s => String(s || '').toLowerCase().includes(q)) || String(x.amount).includes(q.replace(/\D/g, '') || '§'));
  }
  list.sort((a, c) => toDate(c.date) - toDate(a.date));
  const I = sum(list.filter(x => x.type === 'income'), x => x.amount), E = sum(list.filter(x => x.type === 'expense'), x => x.amount);
  const months = [...new Set(txs().map(x => x.date.slice(0, 7)))].sort().reverse();
  const shown = list.slice(0, F.limit);
  const groups = {};
  for (const x of shown) (groups[x.date.slice(0, 10)] ||= []).push(x);
  const wname = (id) => db.byId('wallets', id)?.name || '';
  const splits = db.rows('splits').sort((a, c) => toDate(c.date) - toDate(a.date)).slice(0, 5);
  return `<div class="page-h"><h1>${t('Transaksi')}</h1><div class="r"><button class="btn" data-import>${icon('file', 17)} ${t('Import mutasi')}</button><button class="btn primary" data-act="add">${icon('plus', 18)} ${t('Catat')}</button></div></div>
  <div class="card mb">
    <div class="row wrap">
      <label class="grow" style="position:relative;min-width:200px"><span style="position:absolute;left:12px;top:11px;color:var(--muted)">${icon('search', 18)}</span><input class="input" style="padding-left:38px" data-q value="${esc(F.q)}" placeholder="${t('Cari catatan, toko, kategori, item…')}"></label>
      <select class="input" data-month style="width:auto"><option value="all" ${F.month === 'all' ? 'selected' : ''}>${t('Semua bulan')}</option>${(months.includes(month) ? months : [month, ...months]).map(m => `<option value="${m}" ${m === month && F.month !== 'all' ? 'selected' : ''}>${mLong(Number(m.slice(5)) - 1)} ${m.slice(0, 4)}</option>`).join('')}</select>
    </div>
    <div class="chips mt">${[['all', t('Semua')], ['expense', t('Pengeluaran')], ['income', t('Pemasukan')], ['transfer', t('Transfer')]].map(([k, l]) => `<button class="chip soft ${F.type === k ? 'on' : ''}" data-type="${k}">${l}</button>`).join('')}</div>
    <div class="row mt" style="gap:18px;flex-wrap:wrap"><span class="note">${t('Masuk')} <b class="pos num">${rp(I)}</b></span><span class="note">${t('Keluar')} <b class="neg num">${rp(E)}</b></span><span class="note">${t('Selisih')} <b class="num">${rp(I - E)}</b></span><span class="note">${num(list.length)} ${t('transaksi')}</span></div>
  </div>
  <div class="card">${shown.length ? Object.entries(groups).map(([d, l]) => `<div class="day-h"><span>${fmtDate(d)}</span><span class="num">${rp(sum(l, x => x.type === 'income' ? x.amount : x.type === 'expense' ? -x.amount : 0))}</span></div>
    <div class="list">${l.map(x => {
      const label = x.type === 'transfer' ? `${wname(x.wallet_id)} → ${wname(x.to_wallet_id)}` : (x.note || x.merchant || t(x.category));
      const sub = [fmtTime(x.date), x.type === 'transfer' ? t('Transfer') : t(x.category), x.type !== 'transfer' ? wname(x.wallet_id) : '', x.ref_no, x.channel && b.mode === 'umkm' ? x.channel : '', x.items?.length ? x.items.length + ' ' + t('item') : ''].filter(Boolean).join(' · ');
      const src = SRC[x.source];
      const k = x.kind && b.mode === 'personal' && x.type === 'expense' ? `<span class="badge ${x.kind}">${t(x.kind === 'need' ? 'Kebutuhan' : x.kind === 'want' ? 'Keinginan' : 'Tabungan')}</span>` : '';
      return `<div class="li click" data-id="${x.id}"><span class="av" style="background:${x.type === 'income' ? 'var(--c4)' : x.type === 'transfer' ? 'var(--c5)' : avatarColor(x.category)}">${icon(x.type === 'income' ? 'download' : x.type === 'transfer' ? 'swap' : 'upload', 18)}</span>
        <span class="mid"><b>${esc(label)}</b><small>${esc(sub)}</small></span>
        <span class="amt num ${x.type === 'income' ? 'pos' : ''}">${x.type === 'income' ? '+' : x.type === 'expense' ? '−' : ''}${rp(x.amount)}<small>${k}${src ? ` <span class="badge ai">${icon(src[0], 11)} ${t(src[1])}</span>` : ''}</small></span></div>`;
    }).join('')}</div>`).join('') + (list.length > F.limit ? `<button class="btn block mt" data-more>${t('Tampilkan lebih banyak')} (${num(list.length - F.limit)})</button>` : '')
    : empty('receipt', t('Tidak ada transaksi'), F.q ? t('Coba kata kunci lain.') : t('Belum ada transaksi di bulan ini.'))}</div>
  ${splits.length ? `<div class="section-t"><h2>${t('Riwayat split bill')}</h2></div><div class="card"><div class="list">${splits.map(s => `<div class="li"><span class="av" style="background:var(--c4)">${icon('split', 18)}</span><span class="mid"><b>${esc(s.title)}</b><small>${fmtDate(s.date)} · ${(s.result || []).map(r => `${esc(r.name)} ${rp(r.total)}`).join(' · ')}</small></span><span class="amt num">${rp(sum(s.result || [], r => r.total))}</span></div>`).join('')}</div></div>` : ''}`;
}

export function mount(el) {
  const rer = async () => { const { mountCharts } = await import('../charts.js'); el.innerHTML = render(); mountCharts(el); mount(el); };
  el.querySelector('[data-import]')?.addEventListener('click', async () => (await import('./import.js')).openImport());
  const q = el.querySelector('[data-q]');
  let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { F.q = q.value; F.limit = 150; rer().then(() => { const n = el.querySelector('[data-q]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 250); };
  el.querySelector('[data-month]').onchange = (e) => { F.month = e.target.value; F.limit = 150; rer(); };
  el.querySelectorAll('[data-type]').forEach(x => x.onclick = () => { F.type = x.dataset.type; rer(); });
  el.querySelectorAll('[data-id]').forEach(x => x.onclick = () => { const tx = db.byId('transactions', x.dataset.id); if (tx) openTxForm({ ...tx }); });
  el.querySelector('[data-more]')?.addEventListener('click', () => { F.limit += 200; rer(); });
}
