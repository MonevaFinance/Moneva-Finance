// Konfigurasi publik Moneva.
// Isi SUPABASE_URL dan SUPABASE_ANON_KEY setelah proyek Supabase dibuat
// (Project Settings → API). Anon key memang aman berada di frontend karena
// semua tabel dilindungi Row Level Security.
// Jika dikosongkan, aplikasi berjalan dalam MODE LOKAL (data di perangkat).
export const CONFIG = {
  SUPABASE_URL: 'https://ngajkfhxpocnafcxwyzs.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5nYWprZmh4cG9jbmFmY3h3eXpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyMDU0NjQsImV4cCI6MjExMjc4MTQ2NH0.6vmYQarPiYbL5bny7ssVtH7qyNjYQqkLC16AT0f0DuM',
  // Nama Edge Function untuk fitur AI (lihat supabase/functions/moneva-ai)
  AI_FUNCTION: 'moneva-ai',
  // Model Gemini untuk mode lokal (API key pribadi di perangkat). Di mode cloud,
  // model diatur lewat secret GEMINI_MODEL di Supabase.
  GEMINI_MODELS: ['gemini-3.6-flash', 'gemini-3.5-flash-lite'],
  SUPABASE_JS: 'https://esm.sh/@supabase/supabase-js@2',
};
