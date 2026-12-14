// Fitur AI Moneva (Gemini).
//   • Mode cloud  → Edge Function Supabase "moneva-ai" (API key aman di server)
//   • Mode lokal  → langsung ke Gemini dengan API key pribadi yang disimpan di perangkat ini
//   • Tanpa AI    → pengurai lokal (suara→teks bawaan browser + aturan), input manual
import { state, callFunction } from './db.js';
import { CONFIG } from './config.js';
import { geminiBody, parseGemini } from './ai-prompts.js';
import { parseAmount, ymd } from './util.js';

export const localKey = () => localStorage.getItem('moneva.geminiKey') || '';
export const setLocalKey = (k) => localStorage.setItem('moneva.geminiKey', (k || '').trim());
export const aiAvailable = () => state.mode === 'cloud' || !!localKey();

export async function ai(task, payload) {
  if (state.mode === 'cloud') {
    const res = await callFunction(CONFIG.AI_FUNCTION, { task, payload });
    if (res?.error) throw new Error(res.error);
    return res.data;
  }
  const key = localKey();
  if (!key) throw new Error('NO_AI');
  let lastErr;
  for (const model of CONFIG.GEMINI_MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(geminiBody(task, payload)),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return parseGemini(task, j);
    lastErr = new Error(j?.error?.message || ('Gemini error ' + r.status));
    if (![404, 429, 500, 503].includes(r.status)) break; // coba model cadangan hanya untuk error ini
  }
  throw lastErr;
}

// ---------- Suara → teks (bawaan browser, gratis) ----------
export function speechSupported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
export function listen({ lang = 'id-ID', onText, onEnd, onError }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new SR(); rec.lang = lang; rec.interimResults = true; rec.continuous = true;
  let finalText = '';
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i]; if (r.isFinal) finalText += r[0].transcript + ' '; else interim += r[0].transcript;
    }
    onText?.((finalText + interim).trim());
  };
  rec.onerror = (e) => onError?.(e.error);
  rec.onend = () => onEnd?.(finalText.trim());
  rec.start();
  return rec;
}
// Rekam audio mentah (untuk dikirim ke Gemini bila browser tak punya speech recognition)
export async function recordAudio() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => window.MediaRecorder?.isTypeSupported?.(m)) || '';
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = []; mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  mr.start();
  return {
    stop: () => new Promise(res => { mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(chunks, { type: (mr.mimeType || 'audio/webm').split(';')[0] })); }; mr.stop(); }),
  };
}

// ---------- Pengurai lokal (tanpa AI) ----------
const SLANG = { goceng: 5000, ceban: 10000, gocap: 50000, cepek: 100000, gopek: 500, noban: 20000, goban: 50000, sejuta: 1000000, seratus: 100000 };
const KEYWORDS = [
  [/kopi|ngopi|boba|mixue|chatime|jajan|camilan|snack|martabak|es krim/, 'Jajan & Kopi'],
  [/makan|nasi|bakso|soto|warteg|padang|ayam|mie|sarapan|lunch|dinner|gofood|grabfood/, 'Makan & Minum'],
  [/gojek|grab|ojek|ojol|bensin|bbm|parkir|tol|krl|kereta|bus|transjakarta|busway|mrt|angkot|taksi/, 'Transportasi'],
  [/listrik|pln|token|air|pdam|internet|wifi|indihome|pulsa|kuota/, 'Tagihan & Utilitas'],
  [/kos|kost|sewa|kontrakan/, 'Kos/Sewa'],
  [/buku|fotokopi|print|kuliah|spp|ukt|kursus|les/, 'Pendidikan & Buku'],
  [/obat|dokter|apotek|klinik|rumah sakit/, 'Kesehatan'],
  [/indomaret|alfamart|sembako|pasar|sabun|deterjen|belanja bulanan/, 'Belanja Harian'],
  [/shopee|tokopedia|tiktok|lazada|checkout|online/, 'Belanja Online'],
  [/bioskop|nonton|netflix|spotify|game|konser|karaoke|liburan/, 'Hiburan'],
  [/baju|sepatu|celana|kaos|jaket|tas|fashion|hijab/, 'Fashion'],
  [/donasi|sedekah|infak|zakat|kondangan|sumbangan/, 'Donasi & Sosial'],
  [/gaji|salary|gajian/, 'Gaji'], [/uang saku|uang jajan dari|dikasih/, 'Uang Saku'], [/freelance|proyek|project|fee/, 'Freelance'], [/bonus|thr/, 'Bonus'],
];
export function localParse(text, ctx) {
  const parts = String(text).toLowerCase().split(/\s*(?:,|;|\bterus\b|\blalu\b|\bsama\b|\bdan juga\b|\bkemudian\b)\s*/).filter(Boolean);
  const out = [];
  for (const raw of parts) {
    let s = raw;
    for (const [w, v] of Object.entries(SLANG)) s = s.replace(new RegExp('\\b' + w + '\\b', 'g'), String(v));
    const amount = parseAmount(s);
    if (!amount) continue;
    const income = /\b(gaji|gajian|terima|dapat|dapet|dikasih|jual|laku|masuk|cair|transferan dari)\b/.test(s);
    const transfer = /\b(isi saldo|top ?up|pindah|tarik tunai)\b/.test(s);
    let category = '';
    for (const [re, c] of KEYWORDS) if (re.test(s)) { category = c; break; }
    const cats = income ? ctx.income : ctx.expense;
    if (!cats.includes(category)) category = (ctx.mode === 'umkm' && income) ? 'Penjualan' : (cats.find(c => s.includes(c.toLowerCase())) || cats[cats.length - 1] || '');
    const wallet = (ctx.wallets || []).find(w => s.includes(w.toLowerCase()) || (/tunai|cash|kes/.test(s) && /tunai|cash|kas/i.test(w)));
    let date = '';
    const now = new Date();
    if (/kemarin/.test(s)) { const d = new Date(now); d.setDate(d.getDate() - 1); date = ymd(d) + 'T12:00'; }
    out.push({ type: transfer ? 'transfer' : income ? 'income' : 'expense', amount, category, wallet: wallet || '', date, note: raw.trim().replace(/^\w/, c => c.toUpperCase()) });
  }
  return { transcript: text, transactions: out, question: out.length ? '' : 'Nominalnya berapa? Coba ucapkan misalnya "beli kopi 25 ribu pakai GoPay".' };
}
