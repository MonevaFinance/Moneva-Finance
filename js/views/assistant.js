// Asisten AI: evaluasi pola keuangan, peringatan impulsif, narasi LPJ, dan "next move" UMKM.
import * as db from '../db.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { toast } from '../ui.js';
import { esc } from '../util.js';
import { ai, aiAvailable } from '../ai.js';
import { aiContext, impulseWarnings, nextMoves } from '../analytics.js';

const KEY = () => 'moneva.chat.' + db.state.bookId;
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY()) || '[]'); } catch { return []; } };
const save = (m) => sessionStorage.setItem(KEY(), JSON.stringify(m.slice(-30)));
let busy = false;

function suggestions(mode) {
  if (mode === 'umkm') return [t('Apa next move terbaik untuk usahaku bulan depan?'), t('Produk mana yang perlu dinaikkan harganya?'), t('Kapan waktu terbaik untuk promo?'), t('Bagaimana mengurangi biaya operasional?')];
  if (mode === 'bendahara') return [t('Buatkan narasi ringkas laporan keuangan untuk LPJ'), t('Pos anggaran mana yang berisiko melebihi RAB?'), t('Apa saja yang perlu dilengkapi agar laporan transparan?')];
  return [t('Evaluasi keuanganku bulan ini'), t('Apakah aku cenderung belanja impulsif? Kapan?'), t('Berapa yang realistis kutabung tiap bulan?'), t('Bagaimana caraku berhenti FOMO belanja?')];
}

export function render() {
  const b = db.book();
  const msgs = load();
  const rules = b.mode === 'personal' ? impulseWarnings().map(w => `• ${w.title}: ${w.text}`) : b.mode === 'umkm' ? nextMoves().map(m => `• ${m.title}: ${m.text}`) : [];
  return `<div class="page-h"><h1>${t('Tanya Mobi')}</h1><div class="r">${msgs.length ? `<button class="btn sm ghost" data-clear>${t('Mulai ulang')}</button>` : ''}</div></div>
  <div class="grid g-wide">
    <section class="card" style="display:flex;flex-direction:column;min-height:60vh">
      <div class="chat grow" data-chat>
        ${!msgs.length ? `<div class="empty" style="padding-top:10px"><img class="mobi-hero" src="assets/brand/mobi.png" alt="Mobi"><b>${t('Halo! Aku Mobi, asisten keuangan Moneva.')}</b><div>${b.mode === 'umkm' ? t('Aku membaca pola penjualan, margin, dan biaya usahamu untuk menyarankan langkah bisnis berikutnya.') : b.mode === 'bendahara' ? t('Aku membantu merapikan laporan, memantau RAB, dan menyusun narasi LPJ.') : t('Aku membaca pola belanja & jurnalmu untuk membantu lebih sadar, bukan menghakimi.')}</div></div>` : ''}
        ${msgs.map(m => m.role === 'user' ? `<div class="msg me">${esc(m.text)}</div>` : `<div class="msg-row"><span class="avatar"><img src="assets/brand/mobi-head.png" alt="Mobi"></span><div class="msg ai">${esc(m.text)}</div></div>`).join('')}
        ${busy ? `<div class="msg-row"><span class="avatar"><img src="assets/brand/mobi-head.png" alt=""></span><div class="msg ai"><span class="spinner" style="width:16px;height:16px;display:inline-block;vertical-align:middle"></span> ${t('Mobi sedang berpikir…')}</div></div>` : ''}
      </div>
      <div class="suggest mt">${suggestions(b.mode).map(s => `<button class="chip soft" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <form class="row mt" data-f><input class="input grow" name="q" placeholder="${t('Tanya Mobi apa saja tentang keuanganmu…')}" autocomplete="off" ${busy ? 'disabled' : ''}><button class="btn primary" ${busy ? 'disabled' : ''}>${icon('send', 17)}</button></form>
      ${!aiAvailable() ? `<p class="note">${icon('info', 13)} ${t('AI belum aktif. Masuk akun cloud, atau isi API key Gemini pribadi di Pengaturan.')} <a href="#/settings">${t('Buka Pengaturan')}</a></p>` : `<p class="note">${t('Jawaban AI bisa keliru. Bukan nasihat investasi berlisensi.')}</p>`}
    </section>
    <section class="card" style="align-self:start"><div class="card-h"><div><div class="t">${b.mode === 'umkm' ? t('Next move otomatis') : b.mode === 'personal' ? t('Sinyal perilaku') : t('Catatan')}</div><div class="s">${t('Berbasis aturan, tanpa AI')}</div></div></div>
      ${rules.length ? `<div style="white-space:pre-wrap;color:var(--text-2);font-size:13px;display:grid;gap:8px">${rules.map(r => `<div>${esc(r)}</div>`).join('')}</div>` : `<p class="muted">${t('Belum ada sinyal penting. Terus catat transaksimu ya.')}</p>`}
    </section>
  </div>`;
}

export function mount(el) {
  const chat = el.querySelector('[data-chat]'); chat.scrollTop = chat.scrollHeight;
  const rer = () => { el.innerHTML = render(); mount(el); };
  const ask = async (q) => {
    if (busy || !q.trim()) return;
    if (!aiAvailable()) { toast(t('AI belum aktif'), 'err'); return; }
    const msgs = load(); msgs.push({ role: 'user', text: q.trim() }); save(msgs);
    busy = true; rer();
    try {
      const r = await ai('assistant', { context: aiContext(), messages: msgs });
      msgs.push({ role: 'ai', text: r.text }); save(msgs);
    } catch (e) { toast(e.message, 'err'); msgs.pop(); save(msgs); }
    busy = false;
    if (location.hash.startsWith('#/assistant')) rer();
  };
  el.querySelector('[data-f]').onsubmit = (e) => { e.preventDefault(); const q = e.target.elements.q.value; e.target.elements.q.value = ''; ask(q); };
  el.querySelectorAll('[data-s]').forEach(x => x.onclick = () => ask(x.dataset.s));
  el.querySelector('[data-clear]')?.addEventListener('click', () => { sessionStorage.removeItem(KEY()); rer(); });
  if (location.hash.includes('q=nextmove') && !busy) { history.replaceState(null, '', '#/assistant'); ask(t('Analisis usahaku dan berikan 5 next move bisnis yang paling berdampak untuk bulan depan, lengkap dengan alasan dari data.')); }
}
