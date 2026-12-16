// Supabase Edge Function: moneva-ai
// Memanggil Google Gemini untuk: scan struk (receipt), perintah suara (voice),
// split bill, asisten keuangan (assistant), refleksi jurnal (reflect),
// baca mutasi bank/e-wallet (statement), dan pengelompokan mutasi (categorize).
// API key Gemini disimpan sebagai secret di server, tidak pernah dikirim ke browser.
//
// Secret yang dibutuhkan:
//   GEMINI_API_KEY   (wajib)  — dari https://aistudio.google.com/apikey
//   GEMINI_MODEL     (opsional) — daftar model dipisah koma, dicoba berurutan.
//                    Bawaan: gemini-3.6-flash,gemini-3.5-flash-lite
//
// JWT pengguna diverifikasi otomatis oleh Supabase (verify_jwt = true), jadi hanya
// pengguna yang sudah masuk ke aplikasi yang dapat memakai fungsi ini.
import { TASKS, geminiBody, parseGemini } from './prompts.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const MAX_BODY = 12 * 1024 * 1024; // 12 MB (foto struk, rekaman suara, PDF mutasi dalam base64)

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Gunakan metode POST' }, 405);
  try {
    const len = Number(req.headers.get('content-length') || 0);
    if (len > MAX_BODY) return json({ error: 'Berkas terlalu besar (maks. 12 MB)' }, 413);
    const { task, payload } = await req.json();
    if (!task || !(task in TASKS)) return json({ error: 'Task AI tidak dikenal' }, 400);

    const key = Deno.env.get('GEMINI_API_KEY');
    if (!key) return json({ error: 'GEMINI_API_KEY belum diatur di Supabase (Edge Functions → Secrets).' }, 500);
    const models = (Deno.env.get('GEMINI_MODEL') || 'gemini-3.6-flash,gemini-3.5-flash-lite').split(',').map((m) => m.trim()).filter(Boolean);

    const body = JSON.stringify(geminiBody(task, payload || {}));
    let lastError = 'Gagal memanggil Gemini';
    for (const model of models) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body,
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return json({ data: parseGemini(task, j), model });
      lastError = j?.error?.message || `Gemini error ${r.status}`;
      // coba model cadangan untuk model tidak ditemukan / kuota habis / gangguan server
      if (![404, 429, 500, 503].includes(r.status)) break;
    }
    return json({ error: lastError }, 502);
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
