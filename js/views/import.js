// Import mutasi bank / e-wallet: CSV dibaca di perangkat; PDF & foto dibaca AI (Mobi).
// Pratinjau → pilih kategori → cek duplikat → simpan sekaligus.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon, art } from '../icons.js';
import { openSheet, toast } from '../ui.js';
import { esc, rp, blobToBase64, compressImage, toDate, sum } from '../util.js';
import { categoriesFor } from '../personas.js';
import { ai, aiAvailable } from '../ai.js';

// ---------- CSV ----------
function splitCSV(text) {
  const first = text.split(/\r?\n/).slice(0, 15).join('\n');
  const delim = [';', ',', '\t', '|'].map(d => [d, (first.match(new RegExp(d === '|' ? '\\|' : d, 'g')) || []).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur.trim()); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur.trim()); if (row.some(Boolean)) rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  row.push(cur.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
const RX = { date: /tanggal|tgl|date|waktu|time/i, desc: /keterangan|deskripsi|description|uraian|remark|detail|transaksi|narasi|berita/i, debit: /debit|debet|keluar|withdraw|db\b|out/i, credit: /kredit|credit|masuk|deposit|cr\b|in\b/i, amount: /jumlah|nominal|amount|mutasi|nilai|total/i, dc: /^(d\/?k|db\/cr|dk|cr\/db|jenis|type|tipe)$/i };
function guessCols(header) {
  const find = (rx, not = []) => header.findIndex((h, i) => rx.test(h) && !not.includes(i));
  const date = find(RX.date), desc = find(RX.desc, [date]);
  const debit = find(RX.debit, [date, desc]), credit = find(RX.credit, [date, desc, debit]);
  const amount = find(RX.amount, [date, desc, debit, credit]), dc = header.findIndex(h => RX.dc.test(h.trim()));
  return { date, desc, debit, credit, amount, dc };
}
export function parseNum(s) {
  if (s == null) return 0; let v = String(s).trim(); if (!v) return 0;
  const neg = /^-|\(.*\)|-$|\bDB\b|\bD\b$/i.test(v) && !/\bCR\b/i.test(v);
  v = v.replace(/[^\d.,]/g, '');
  if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, '').replace(',', '.');      // 1.234.567,89
  else if (/\.\d{1,2}$/.test(v)) v = v.replace(/,/g, '');                    // 1,234,567.89
  else v = v.replace(/[.,]/g, '');                                            // 1.234.567
  const n = Math.round(Number(v) || 0); return neg ? -n : n;
}
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, agt: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };
export function parseDateID(s, yearHint = new Date().getFullYear()) {
  s = String(s || '').trim(); let m;
  if ((m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/))) return new Date(+m[1], +m[2] - 1, +m[3], 12);
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[2] - 1, +m[1], 12); }
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})$/))) return new Date(yearHint, +m[2] - 1, +m[1], 12);
  if ((m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-]?(\d{2,4})?/))) { const mo = MON[m[2].toLowerCase()]; if (mo != null) { let y = m[3] ? +m[3] : yearHint; if (y < 100) y += 2000; return new Date(y, mo, +m[1], 12); } }
  const d = new Date(s); return isNaN(d) ? null : d;
}
function csvRows(text) {
  const rows = splitCSV(text);
  const hi = rows.findIndex(r => r.filter(c => RX.date.test(c) || RX.desc.test(c) || RX.amount.test(c) || RX.debit.test(c) || RX.credit.test(c)).length >= 2);
  if (hi < 0) throw new Error(t('Kolom tanggal/keterangan/nominal tidak ditemukan di file CSV.'));
  const header = rows[hi], c = guessCols(header), out = [];
  for (const r of rows.slice(hi + 1)) {
    const d = parseDateID(r[c.date]); if (!d) continue;
    let amt = 0, type = 'expense';
    if (c.debit >= 0 || c.credit >= 0) { const db_ = Math.abs(parseNum(r[c.debit])), cr = Math.abs(parseNum(r[c.credit])); if (cr > 0) { amt = cr; type = 'income'; } else { amt = db_; type = 'expense'; } }
    if (!amt && c.amount >= 0) { const raw = r[c.amount] || ''; const v = parseNum(raw); amt = Math.abs(v); const flag = c.dc >= 0 ? r[c.dc] : raw; type = /\bCR\b|kredit|credit|masuk|^\+/i.test(flag) ? 'income' : /\bDB\b|debit|debet|keluar/i.test(flag) ? 'expense' : v < 0 ? 'expense' : 'income'; }
    if (!amt) continue;
    out.push({ date: d.toISOString(), description: (r[c.desc] || r.filter((x, i) => ![c.date, c.debit, c.credit, c.amount].includes(i)).join(' ')).replace(/\s+/g, ' ').trim(), amount: amt, type });
  }
  return out;
}
// kategori bawaan berbasis kata kunci (dipakai bila AI tidak aktif)
const KW = [
  [/gaji|salary|payroll/i, ['Gaji']], [/gofood|grabfood|shopeefood|resto|rm |warung|kopi|coffee|bakso|ayam|mie|makan|food|kfc|mcd|indomaret|alfamart/i, ['Makan & Minum', 'Makanan', 'Konsumsi', 'Bahan Baku']],
  [/gojek|goride|grab|maxim|krl|mrt|transjakarta|bensin|pertamina|shell|tol|parkir/i, ['Transportasi', 'Transport']], [/pln|token|listrik/i, ['Listrik & Air', 'Tagihan', 'Listrik']],
  [/pulsa|paket data|telkomsel|indosat|xl|smartfren|internet|indihome|biznet/i, ['Pulsa & Internet', 'Internet', 'Tagihan']], [/shopee|tokopedia|lazada|blibli|tiktok shop/i, ['Belanja Online', 'Belanja', 'Bahan Baku']],
  [/netflix|spotify|youtube|disney|vidio/i, ['Hiburan', 'Langganan']], [/bpjs|asuransi|insurance/i, ['Kesehatan', 'Asuransi']], [/biaya adm|admin fee|biaya transfer|bi-fast|fee/i, ['Biaya Admin', 'Lainnya']],
];
function guessCat(row, cats) {
  const list = row.type === 'income' ? cats.income : cats.expense;
  for (const [rx, names] of KW) if (rx.test(row.description)) { const hit = names.find(n => list.includes(n)); if (hit) return hit; }
  return list.includes('Lainnya') ? 'Lainnya' : list[list.length - 1];
}
const isDup = (r, walletId, existing) => existing.some(x => x.wallet_id === walletId && x.type === r.type && Math.round(x.amount) === r.amount && Math.abs(toDate(x.date) - new Date(r.date)) < 1.6 * 864e5);

export function openImport(initialFile = null) {
  const b = db.book();
  const cats = categoriesFor(b, db.rows('categories'));
  const C = { income: cats.income.map(c => c.name), expense: cats.expense.map(c => c.name) };
  const ws = db.cashWallets();
  let rows = [];
  openSheet({
    title: t('Import mutasi bank / e-wallet'), wide: true,
    body: `<div data-step1><label class="field"><span>${t('Mutasi dari dompet/rekening')}</span><select class="input" data-wallet>${ws.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></label>
      <label class="dropzone mt">${art('receipt', 64)}<b style="display:block;margin-top:8px">${t('Pilih file mutasi')}</b><span class="note">${t('CSV dari internet banking dibaca langsung di perangkat. PDF e-statement atau tangkapan layar riwayat e-wallet dibaca oleh Mobi (perlu masuk akun).')}</span>
      <input type="file" accept=".csv,text/csv,application/pdf,image/*" hidden data-file></label></div>
      <div data-state></div>`,
    onMount: (el, close) => {
      const state = el.querySelector('[data-state]');
      const walletId = () => el.querySelector('[data-wallet]').value;
      const draw = () => {
        const existing = db.rows('transactions');
        rows.forEach(r => { if (r.dup == null) { r.dup = isDup(r, walletId(), existing); r.on = !r.dup; } });
        const on = rows.filter(r => r.on);
        state.innerHTML = `<div class="row mt" style="flex-wrap:wrap;gap:8px"><b class="grow">${t('{n} baris ditemukan', { n: rows.length })}${rows.some(r => r.dup) ? ` · <span class="badge want">${t('{n} mungkin sudah tercatat', { n: rows.filter(r => r.dup).length })}</span>` : ''}</b>
          ${aiAvailable() ? `<button class="btn sm" data-aicat>${icon('spark', 14)} ${t('Kategorikan dengan Mobi')}</button>` : ''}<button class="btn sm ghost" data-all>${t('Pilih semua')}</button></div>
          <div class="table-wrap mt" style="max-height:46vh"><table class="tbl imp"><thead><tr><th></th><th>${t('Tanggal')}</th><th>${t('Keterangan')}</th><th>${t('Kategori')}</th><th class="n">${t('Nominal')}</th></tr></thead><tbody>
          ${rows.map((r, i) => `<tr class="${r.on ? '' : 'off'}"><td><input type="checkbox" data-on="${i}" ${r.on ? 'checked' : ''}></td><td>${new Date(r.date).toLocaleDateString()}</td><td>${esc(r.description)}${r.dup ? ` <span class="badge want">${t('duplikat?')}</span>` : ''}</td>
            <td><select class="input sm" data-cat="${i}">${C[r.type].map(c => `<option ${c === r.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></td><td class="n ${r.type === 'income' ? 'pos' : 'neg'}">${r.type === 'income' ? '+' : '−'}${rp(r.amount)}</td></tr>`).join('')}</tbody></table></div>
          <div class="row mt"><span class="grow note">${t('Masuk {a} · Keluar {b}', { a: rp(sum(on.filter(r => r.type === 'income'), r => r.amount)), b: rp(sum(on.filter(r => r.type === 'expense'), r => r.amount)) })}</span><button class="btn primary" data-save ${on.length ? '' : 'disabled'}>${t('Import {n} transaksi', { n: on.length })}</button></div>`;
        state.querySelectorAll('[data-on]').forEach(x => x.onchange = () => { rows[+x.dataset.on].on = x.checked; draw(); });
        state.querySelectorAll('[data-cat]').forEach(x => x.onchange = () => { rows[+x.dataset.cat].category = x.value; });
        state.querySelector('[data-all]').onclick = () => { rows.forEach(r => { r.on = true; }); draw(); };
        state.querySelector('[data-aicat]')?.addEventListener('click', async (e) => {
          const btn = e.currentTarget; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> ${t('Mobi sedang memilah…')}`;
          try {
            for (let k = 0; k < rows.length; k += 120) {
              const part = rows.slice(k, k + 120).map((r, j) => ({ i: k + j, type: r.type, description: r.description, amount: r.amount }));
              const res = await ai('categorize', { rows: part, income: C.income, expense: C.expense });
              for (const c of res?.cats || []) if (rows[c.i] && C[rows[c.i].type].includes(c.category)) rows[c.i].category = c.category;
            }
            toast(t('Kategori diperbarui oleh Mobi'));
          } catch (err) { toast(err.message, 'err'); }
          draw();
        });
        state.querySelector('[data-save]')?.addEventListener('click', async () => {
          const list = rows.filter(r => r.on).map(r => ({ type: r.type, amount: r.amount, wallet_id: walletId(), category: r.category, date: r.date, source: 'import', note: r.description.slice(0, 140) }));
          await db.addMany('transactions', list);
          toast(t('{n} transaksi diimport', { n: list.length })); close();
        });
      };
      const handle = async (file) => {
        el.querySelector('[data-step1] .dropzone').style.display = 'none';
        state.innerHTML = `<div class="loading mt"><span class="spinner"></span> ${t('Membaca {f}…', { f: esc(file.name || t('file')) })}</div>`;
        try {
          const isCSV = /\.csv$/i.test(file.name || '') || /csv|text\/plain/.test(file.type);
          if (isCSV) rows = csvRows(await file.text());
          else {
            if (!aiAvailable()) throw new Error(t('PDF dan foto mutasi dibaca oleh Mobi. Masuk akun dulu, atau gunakan file CSV dari internet banking.'));
            let data, mime = file.type || 'application/pdf';
            if (mime.startsWith('image/')) { const im = await compressImage(file, 1800, 0.85); data = im.base64; mime = im.mime; }
            else { if (file.size > 8 * 1024 * 1024) throw new Error(t('File terlalu besar (maks. 8 MB).')); data = await blobToBase64(file); }
            const res = await ai('statement', { file: data, mime, income: C.income, expense: C.expense });
            if (res?.warning && !res.rows?.length) throw new Error(res.warning);
            rows = (res?.rows || []).map(r => ({ date: (parseDateID(r.date) || new Date()).toISOString(), description: String(r.description || '').trim(), amount: Math.abs(Math.round(Number(r.amount) || 0)), type: r.type === 'income' ? 'income' : 'expense', category: r.category })).filter(r => r.amount);
          }
          if (!rows.length) throw new Error(t('Tidak ada transaksi yang terbaca dari file ini.'));
          rows.forEach(r => { if (!C[r.type].includes(r.category)) r.category = guessCat(r, C); });
          rows.sort((a, b) => a.date.localeCompare(b.date));
          draw();
        } catch (err) {
          state.innerHTML = `<div class="alert mt">${icon('alert', 20)}<div><b>${t('File belum bisa dibaca')}</b><p>${esc(err.message)}</p></div></div>`;
          el.querySelector('[data-step1] .dropzone').style.display = '';
        }
      };
      el.querySelector('[data-file]').onchange = (e) => { const f = e.target.files[0]; if (f) handle(f); };
      el.querySelector('[data-wallet]').onchange = () => { rows.forEach(r => { r.dup = null; }); if (rows.length) draw(); };
      if (initialFile) handle(initialFile);
    },
  });
}
