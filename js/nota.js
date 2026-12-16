// Nota digital UMKM: gambar PNG bergaya struk dengan logo usaha, siap dikirim lewat WhatsApp.
import * as db from './db.js';
import { t } from './i18n.js';
import { rp, toDate, fmtDate, download } from './util.js';
import { toast, openSheet } from './ui.js';
import { waLink } from './biz.js';

const W = 720;
async function loadImg(src) { return new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur); return lines;
}

// tx: transaksi penjualan; opts.credit: data kasbon (jika ada)
export async function notaBlob(tx, { credit = null, kind = 'nota' } = {}) {
  await document.fonts?.ready;
  const b = db.book(), s = b.settings || {};
  const items = tx.items?.length ? tx.items : [{ name: tx.note || tx.category || t('Penjualan'), qty: 1, price: tx.amount }];
  const logo = await loadImg(s.logo);
  const pad = 48, lh = 34;
  // tinggi kira-kira
  const H = 520 + items.length * 64 + (credit ? 90 : 0) + (s.address ? 30 : 0) + (logo ? 110 : 0);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#FFFDF8'; x.fillRect(0, 0, W, H);
  // pinggiran sobek
  x.fillStyle = '#EDE3D6'; for (let i = 0; i < W; i += 24) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + 12, H - 12); x.lineTo(i + 24, H); x.fill(); }
  x.fillStyle = '#7A2E6E'; x.fillRect(0, 0, W, 12);
  let y = 52;
  x.textAlign = 'center';
  if (logo) { const s2 = 92, r = Math.min(s2 / logo.width, s2 / logo.height); const w = logo.width * r, h = logo.height * r; x.drawImage(logo, (W - w) / 2, y - 10, w, h); y += 104; }
  x.fillStyle = '#2A1A2A'; x.font = '800 34px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(b.name, W / 2, y); y += 32;
  x.fillStyle = '#7B6B78'; x.font = '500 19px "Plus Jakarta Sans", Arial, sans-serif';
  if (s.address) { for (const l of wrap(x, s.address, W - 2 * pad)) { x.fillText(l, W / 2, y); y += 26; } }
  if (s.biz_phone) { x.fillText('WA ' + s.biz_phone, W / 2, y); y += 26; }
  y += 14;
  x.fillStyle = '#7A2E6E'; x.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(kind === 'invoice' ? 'INVOICE' : t('NOTA PENJUALAN'), W / 2, y); y += 18;
  const dash = () => { x.strokeStyle = '#CDBFB2'; x.setLineDash([8, 7]); x.lineWidth = 2; x.beginPath(); x.moveTo(pad, y); x.lineTo(W - pad, y); x.stroke(); x.setLineDash([]); y += 30; };
  dash();
  x.textAlign = 'left'; x.fillStyle = '#4A3A48'; x.font = '500 20px "Plus Jakarta Sans", Arial, sans-serif';
  const d = toDate(tx.date);
  x.fillText(`${fmtDate(d)} · ${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`, pad, y);
  x.textAlign = 'right'; x.fillText(tx.ref_no || ('#' + String(tx.id).slice(0, 6).toUpperCase()), W - pad, y); y += lh;
  if (tx.customer || credit?.customer) { x.textAlign = 'left'; x.fillText(t('Pelanggan') + ': ' + (tx.customer || credit.customer), pad, y); y += lh; }
  y += 4; dash();
  for (const i of items) {
    x.textAlign = 'left'; x.fillStyle = '#2A1A2A'; x.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
    x.fillText(String(i.name).slice(0, 34), pad, y);
    x.textAlign = 'right'; x.fillText(rp((Number(i.qty) || 1) * (Number(i.price) || 0)), W - pad, y); y += 28;
    x.textAlign = 'left'; x.fillStyle = '#7B6B78'; x.font = '500 19px "Plus Jakarta Sans", Arial, sans-serif';
    x.fillText(`${i.qty || 1} × ${rp(i.price || 0)}`, pad, y); y += 36;
  }
  dash();
  x.textAlign = 'left'; x.fillStyle = '#2A1A2A'; x.font = '800 30px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText('TOTAL', pad, y + 6);
  x.textAlign = 'right'; x.fillStyle = '#7A2E6E'; x.fillText(rp(tx.amount), W - pad, y + 6); y += 46;
  x.font = '600 20px "Plus Jakarta Sans", Arial, sans-serif'; x.fillStyle = '#4A3A48';
  x.textAlign = 'left'; x.fillText(t('Pembayaran'), pad, y); x.textAlign = 'right'; x.fillText(tx.method || '-', W - pad, y); y += lh;
  if (credit) {
    const paid = credit.paid || 0, left = Math.max(0, credit.amount - paid);
    x.fillStyle = left > 0 ? '#C2410C' : '#15803D';
    x.textAlign = 'left'; x.fillText(left > 0 ? t('Sisa kasbon') : t('Status'), pad, y); x.textAlign = 'right'; x.fillText(left > 0 ? rp(left) : t('LUNAS'), W - pad, y); y += lh;
    if (left > 0 && credit.due_date) { x.fillStyle = '#4A3A48'; x.textAlign = 'left'; x.fillText(t('Jatuh tempo'), pad, y); x.textAlign = 'right'; x.fillText(fmtDate(credit.due_date), W - pad, y); y += lh; }
  } else { x.fillStyle = '#15803D'; x.textAlign = 'left'; x.fillText(t('Status'), pad, y); x.textAlign = 'right'; x.fillText(t('LUNAS'), W - pad, y); y += lh; }
  y += 10; dash();
  x.textAlign = 'center'; x.fillStyle = '#4A3A48'; x.font = 'italic 600 22px "Cormorant Garamond", Georgia, serif';
  for (const l of wrap(x, s.receipt_footer || t('Terima kasih sudah berbelanja!'), W - 2 * pad)) { x.fillText(l, W / 2, y); y += 28; }
  x.fillStyle = '#B9A9B6'; x.font = '500 15px "Plus Jakarta Sans", Arial, sans-serif'; x.fillText(t('dibuat dengan Moneva'), W / 2, y + 8); y += 40;
  // potong kanvas sesuai isi
  const out = document.createElement('canvas'); out.width = W; out.height = Math.min(H, y + 20);
  const o = out.getContext('2d'); o.drawImage(c, 0, 0);
  o.fillStyle = '#EDE3D6'; for (let i = 0; i < W; i += 24) { o.beginPath(); o.moveTo(i, out.height); o.lineTo(i + 12, out.height - 12); o.lineTo(i + 24, out.height); o.fill(); }
  return new Promise(res => out.toBlob(res, 'image/png'));
}

export function notaText(tx, credit) {
  const b = db.book();
  const lines = (tx.items || []).map(i => `• ${i.qty}× ${i.name} = ${rp(i.qty * i.price)}`).join('\n');
  let s = `*${b.name}*\n${t('Nota')} ${fmtDate(tx.date)}\n${lines}\n*${t('Total')}: ${rp(tx.amount)}*`;
  if (credit) s += `\n${t('Sisa kasbon')}: ${rp(Math.max(0, credit.amount - (credit.paid || 0)))}${credit.due_date ? ` · ${t('jatuh tempo')} ${fmtDate(credit.due_date)}` : ''}`;
  return s + `\n${b.settings?.receipt_footer || t('Terima kasih sudah berbelanja!')}`;
}

// Tampilkan pratinjau nota + tombol kirim WA / bagikan / unduh
export async function openNota(tx, { credit = null, phone = '' } = {}) {
  const blob = await notaBlob(tx, { credit });
  const url = URL.createObjectURL(blob);
  const file = new File([blob], `nota-${String(tx.id).slice(0, 6)}.png`, { type: 'image/png' });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  openSheet({
    title: t('Nota digital'),
    body: `<div class="nota-prev"><img src="${url}" alt="${t('Nota')}"></div>
      <label class="field mt"><span>${t('Nomor WhatsApp pelanggan')}</span><input class="input" data-ph inputmode="tel" placeholder="08…" value="${phone || ''}"></label>
      <div class="row mt" style="flex-wrap:wrap">
        ${canShare ? `<button class="btn primary grow" data-share>${t('Bagikan gambar nota')}</button>` : ''}
        <button class="btn ${canShare ? '' : 'primary'} grow" data-wa>${t('Kirim lewat WhatsApp')}</button>
        <button class="btn" data-dl>${t('Unduh')}</button></div>
      <p class="note">${canShare ? t('"Bagikan" mengirim gambar nota langsung (pilih WhatsApp).') : t('Di perangkat ini, gambar nota diunduh dulu. "Kirim lewat WhatsApp" membuka chat berisi rincian nota; lampirkan gambarnya bila perlu.')}</p>`,
    onClose: () => URL.revokeObjectURL(url),
    onMount: (el) => {
      el.querySelector('[data-share]')?.addEventListener('click', async () => { try { await navigator.share({ files: [file], text: notaText(tx, credit) }); } catch { /* dibatalkan */ } });
      el.querySelector('[data-wa]').onclick = () => window.open(waLink(el.querySelector('[data-ph]').value, notaText(tx, credit)), '_blank', 'noopener');
      el.querySelector('[data-dl]').onclick = () => { download(file.name, blob); toast(t('Nota diunduh')); };
    },
  });
}
