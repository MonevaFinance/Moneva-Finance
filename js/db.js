// Lapisan data Moneva.
// Semua tampilan membaca dari cache di memori (cepat & sinkron). Penulisan
// langsung memperbarui cache (optimistic), lalu disimpan ke:
//   • MODE LOKAL  → IndexedDB di perangkat
//   • MODE CLOUD  → Supabase (Postgres + RLS), cache lokal sebagai salinan offline
import { TABLES, BOOK_TABLES } from './schema.js';
import { CONFIG } from './config.js';
import { uid } from './util.js';
import { t } from './i18n.js';

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (what) => listeners.forEach(fn => { try { fn(what); } catch (e) { console.error(e); } });

export const state = {
  mode: 'local',          // local | cloud
  user: null,             // {id, email} di mode cloud
  books: [],
  bookId: null,
  rows: Object.fromEntries(BOOK_TABLES.map(t => [t, []])),
  ready: false,
};

// ---------- IndexedDB kecil ----------
const IDB_NAME = 'moneva', IDB_STORE = 'kv';
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(IDB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(IDB_STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function kvGet(key) {
  try {
    const d = await idb();
    return await new Promise((res, rej) => {
      const q = d.transaction(IDB_STORE).objectStore(IDB_STORE).get(key);
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    });
  } catch { try { return JSON.parse(localStorage.getItem('moneva.' + key)); } catch { return null; } }
}
async function kvSet(key, val) {
  try {
    const d = await idb();
    await new Promise((res, rej) => {
      const tx = d.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  } catch { try { localStorage.setItem('moneva.' + key, JSON.stringify(val)); } catch { /* penuh */ } }
}

let saveTimer = null;
function persistSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const key = state.mode === 'cloud' ? 'cache.' + (state.user?.id || 'anon') : 'local';
    kvSet(key, { books: state.books, bookId: state.bookId, rows: state.rows, savedAt: Date.now() });
  }, 250);
}

// ---------- Konfigurasi cloud ----------
export function cloudConfig() {
  let o = {};
  try { o = JSON.parse(localStorage.getItem('moneva.cloud') || '{}'); } catch { /* */ }
  return { url: o.url || CONFIG.SUPABASE_URL, key: o.key || CONFIG.SUPABASE_ANON_KEY };
}
export function setCloudConfig(url, key) {
  localStorage.setItem('moneva.cloud', JSON.stringify({ url: (url || '').trim(), key: (key || '').trim() }));
}
export const cloudConfigured = () => { const c = cloudConfig(); return !!(c.url && c.key); };

let sb = null;
export async function supabase() {
  if (sb) return sb;
  const c = cloudConfig();
  if (!c.url || !c.key) return null;
  const mod = await import(/* @vite-ignore */ CONFIG.SUPABASE_JS);
  sb = mod.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true } });
  return sb;
}

// ---------- Inisialisasi ----------
export async function init() {
  const wantCloud = localStorage.getItem('moneva.useCloud') === '1' && cloudConfigured();
  if (wantCloud) {
    try {
      const client = await supabase();
      const { data } = await client.auth.getSession();
      if (data?.session?.user) {
        state.mode = 'cloud';
        state.user = { id: data.session.user.id, email: data.session.user.email };
        const cached = await kvGet('cache.' + state.user.id);
        if (cached) loadSnapshot(cached);
        state.ready = true; emit('init');
        pullCloud().catch(e => console.warn('Sinkron gagal, memakai cache:', e));
        return;
      }
    } catch (e) { console.warn('Supabase tidak dapat dimuat, beralih ke mode lokal', e); }
  }
  state.mode = 'local';
  const snap = await kvGet('local');
  if (snap) loadSnapshot(snap);
  state.ready = true; emit('init');
}

function loadSnapshot(s) {
  state.books = s.books || [];
  state.bookId = s.bookId || state.books[0]?.id || null;
  for (const t of BOOK_TABLES) state.rows[t] = s.rows?.[t] || [];
}

// ---------- Auth (cloud) ----------
export async function signUp(email, password) {
  const c = await supabase(); if (!c) throw new Error('Supabase belum dikonfigurasi');
  const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
  if (error) throw error; return data;
}
export async function signIn(email, password) {
  const c = await supabase(); if (!c) throw new Error('Supabase belum dikonfigurasi');
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  localStorage.setItem('moneva.useCloud', '1');
  state.mode = 'cloud';
  state.user = { id: data.user.id, email: data.user.email };
  const cached = await kvGet('cache.' + state.user.id);
  if (cached) loadSnapshot(cached); else loadSnapshot({});
  await pullCloud();
  return data;
}
export async function resetPassword(email) {
  const c = await supabase(); if (!c) throw new Error('Supabase belum dikonfigurasi');
  const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw error;
}
export async function signOut() {
  const c = await supabase(); if (c) await c.auth.signOut();
  localStorage.setItem('moneva.useCloud', '0');
  state.user = null; state.mode = 'local';
  const snap = await kvGet('local'); loadSnapshot(snap || {});
  emit('auth');
}
export function useLocal() {
  localStorage.setItem('moneva.useCloud', '0');
}

export async function pullCloud() {
  const c = await supabase(); if (!c || !state.user) return;
  const { data: books, error } = await c.from('books').select('*').order('created_at');
  if (error) throw error;
  state.books = books || [];
  if (!state.books.find(b => b.id === state.bookId)) state.bookId = state.books[0]?.id || null;
  const ids = state.books.map(b => b.id);
  if (ids.length) {
    await Promise.all(BOOK_TABLES.map(async (t) => {
      const all = []; let from = 0; const page = 1000;
      // ambil bertahap (Supabase membatasi 1000 baris per permintaan)
      for (;;) {
        const { data, error: e } = await c.from(t).select('*').in('book_id', ids).range(from, from + page - 1);
        if (e) throw e;
        all.push(...data); if (data.length < page) break; from += page;
      }
      state.rows[t] = all.map(normalizeRow);
    }));
  } else {
    for (const t of BOOK_TABLES) state.rows[t] = [];
  }
  persistSoon(); emit('sync');
}

function normalizeRow(r) {
  const o = { ...r };
  for (const k of ['amount', 'opening', 'budget', 'price', 'cost', 'target', 'tax_pct', 'service_pct', 'discount', 'stock', 'min_stock', 'dues'])
    if (o[k] != null) o[k] = Number(o[k]);
  return o;
}

// ---------- Baca ----------
export const book = () => state.books.find(b => b.id === state.bookId) || null;
export const rows = (table) => state.rows[table].filter(r => r.book_id === state.bookId);
export const byId = (table, id) => state.rows[table].find(r => r.id === id);
// dompet uang sungguhan (tanpa dompet piutang kasbon)
export const cashWallets = () => rows('wallets').filter(w => !w.archived && w.kind !== 'receivable');

// ---------- Tulis ----------
function pick(table, obj) {
  const cols = TABLES[table]; const o = { id: obj.id };
  for (const k of Object.keys(cols)) if (obj[k] !== undefined) o[k] = obj[k];
  return o;
}

async function cloudWrite(fn, rollback) {
  if (state.mode !== 'cloud') return;
  try {
    const c = await supabase();
    const { error } = await fn(c);
    if (error) throw error;
  } catch (e) {
    console.error(e); rollback?.(); emit('error');
    throw e;
  }
}

export async function addBook(b) {
  const row = { id: uid(), currency: 'IDR', settings: {}, ...b, owner_id: state.user?.id || null, created_at: new Date().toISOString() };
  state.books.push(row); state.bookId = row.id; persistSoon(); emit('books');
  await cloudWrite(c => c.from('books').insert(pick('books', row)), () => { state.books = state.books.filter(x => x.id !== row.id); });
  return row;
}
export async function updateBook(id, patch) {
  const b = state.books.find(x => x.id === id); if (!b) return;
  const before = { ...b }; Object.assign(b, patch); persistSoon(); emit('books');
  await cloudWrite(c => c.from('books').update(pick('books', { ...patch, id })).eq('id', id), () => Object.assign(b, before));
}
export async function removeBook(id) {
  const before = { books: [...state.books], rows: { ...state.rows } };
  state.books = state.books.filter(b => b.id !== id);
  for (const t of BOOK_TABLES) state.rows[t] = state.rows[t].filter(r => r.book_id !== id);
  if (state.bookId === id) state.bookId = state.books[0]?.id || null;
  persistSoon(); emit('books');
  await cloudWrite(c => c.from('books').delete().eq('id', id), () => { state.books = before.books; state.rows = before.rows; });
}
export async function clearBook(id) {
  const before = { ...state.rows };
  for (const t of BOOK_TABLES) state.rows[t] = state.rows[t].filter(r => r.book_id !== id);
  persistSoon(); emit('restore');
  for (const t of BOOK_TABLES) await cloudWrite(c => c.from(t).delete().eq('book_id', id), () => { state.rows = before; });
}
export function switchBook(id) { state.bookId = id; persistSoon(); emit('books'); }

export async function add(table, obj) {
  const row = { id: obj.id || uid(), book_id: obj.book_id || state.bookId, created_at: new Date().toISOString(), ...obj };
  if (table === 'transactions' && state.user) row.created_by = state.user.id;
  state.rows[table].push(row); persistSoon(); emit(table);
  await cloudWrite(c => c.from(table).insert(pick(table, { ...row, book_id: row.book_id })),
    () => { state.rows[table] = state.rows[table].filter(x => x.id !== row.id); });
  return row;
}
export async function addMany(table, list) {
  const out = list.map(o => ({ id: o.id || uid(), book_id: o.book_id || state.bookId, created_at: new Date().toISOString(), ...o }));
  state.rows[table].push(...out); persistSoon(); emit(table);
  const ids = new Set(out.map(o => o.id));
  for (let i = 0; i < out.length; i += 500) {
    const chunk = out.slice(i, i + 500);
    await cloudWrite(c => c.from(table).insert(chunk.map(r => pick(table, { ...r, book_id: r.book_id }))),
      () => { state.rows[table] = state.rows[table].filter(x => !ids.has(x.id)); });
  }
  return out;
}
export async function update(table, id, patch) {
  const r = state.rows[table].find(x => x.id === id); if (!r) return;
  const before = { ...r }; Object.assign(r, patch); persistSoon(); emit(table);
  await cloudWrite(c => c.from(table).update(pick(table, { ...patch, id })).eq('id', id), () => Object.assign(r, before));
  return r;
}
export async function remove(table, id) {
  const before = state.rows[table];
  state.rows[table] = state.rows[table].filter(x => x.id !== id); persistSoon(); emit(table);
  await cloudWrite(c => c.from(table).delete().eq('id', id), () => { state.rows[table] = before; });
}

// ---------- Struk (foto) ----------
export async function saveReceipt(txId, img) {
  if (state.mode === 'cloud') {
    const c = await supabase();
    const path = `${state.bookId}/${txId}.jpg`;
    const blob = await (await fetch(img.dataUrl)).blob();
    const { error } = await c.storage.from('receipts').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
    if (error) throw error;
    return 'sb:' + path;
  }
  // Lokal: simpan versi kecil saja agar penyimpanan perangkat tidak cepat penuh
  return await shrinkDataUrl(img.dataUrl, 520, 0.6);
}
export async function receiptUrl(ref) {
  if (!ref) return null;
  if (ref.startsWith('sb:') || ref.startsWith('rb:')) {
    const c = await supabase(); if (!c) return null;
    const { data } = await c.storage.from(ref.startsWith('rb:') ? 'reimburse' : 'receipts').createSignedUrl(ref.slice(3), 3600);
    return data?.signedUrl || null;
  }
  return ref;
}
async function shrinkDataUrl(dataUrl, max, q) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

// ---------- Anggota buku (bendahara/tim) ----------
export async function listMembers(bookId) {
  if (state.mode !== 'cloud') return [];
  const c = await supabase();
  const { data, error } = await c.rpc('book_members_list', { p_book: bookId });
  if (error) throw error; return data || [];
}
export async function inviteMember(bookId, email, role = 'editor') {
  const c = await supabase();
  const { data, error } = await c.rpc('invite_member', { p_book: bookId, p_email: email, p_role: role });
  if (error) throw error; return data;
}
export async function removeMember(bookId, userId) {
  const c = await supabase();
  const { error } = await c.from('book_members').delete().eq('book_id', bookId).eq('user_id', userId);
  if (error) throw error;
}

// ---------- AI lewat Edge Function ----------
export async function callFunction(name, body) {
  const c = await supabase();
  const { data, error } = await c.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* */ }
    throw new Error(msg);
  }
  return data;
}

// ---------- Cadangan & pindah data ----------
export function snapshot() {
  return { app: 'moneva', version: 1, exportedAt: new Date().toISOString(), books: state.books, rows: state.rows };
}
export async function restore(snap, { merge = false } = {}) {
  if (!snap || snap.app !== 'moneva') throw new Error('File cadangan tidak dikenali');
  if (!merge) { state.books = []; for (const t of BOOK_TABLES) state.rows[t] = []; }
  const known = new Set(state.books.map(b => b.id));
  for (const b of snap.books || []) if (!known.has(b.id)) state.books.push(b);
  for (const t of BOOK_TABLES) {
    const ids = new Set(state.rows[t].map(r => r.id));
    for (const r of snap.rows?.[t] || []) if (!ids.has(r.id)) state.rows[t].push(r);
  }
  state.bookId = state.bookId || state.books[0]?.id || null;
  persistSoon(); emit('restore');
}
// Unggah semua data lokal ke akun cloud yang sedang masuk
export async function uploadLocalToCloud() {
  const local = await kvGet('local');
  if (!local?.books?.length) return 0;
  const c = await supabase();
  let n = 0;
  for (const b of local.books) {
    const { error } = await c.from('books').upsert(pick('books', { ...b, owner_id: state.user.id }));
    if (error) throw error;
    n++;
  }
  for (const t of BOOK_TABLES) {
    const list = (local.rows?.[t] || []).map(r => pick(t, r));
    for (let i = 0; i < list.length; i += 500) {
      const { error } = await c.from(t).upsert(list.slice(i, i + 500));
      if (error) throw error;
    }
  }
  await pullCloud();
  return n;
}
export async function wipeLocal() {
  state.books = []; state.bookId = null;
  for (const t of BOOK_TABLES) state.rows[t] = [];
  await kvSet('local', null); emit('restore');
}
export function flush() { clearTimeout(saveTimer); persistSoon(); }

// ---------- Link publik (transparansi kas & formulir reimburse) ----------
const randToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
export const publicLink = (kind) => rows('public_links').find(l => l.kind === kind && l.active) || null;
export async function createPublicLink(kind) {
  if (state.mode !== 'cloud') throw new Error(t('Masuk akun dulu untuk membuat link.'));
  for (const l of rows('public_links').filter(l => l.kind === kind && l.active)) await update('public_links', l.id, { active: false });
  return add('public_links', { kind, token: randToken(), active: true });
}
export async function disablePublicLink(kind) { for (const l of rows('public_links').filter(l => l.kind === kind && l.active)) await update('public_links', l.id, { active: false }); }
export const appBase = () => location.href.replace(/[#?].*$/, '').replace(/index\.html$/, '');
export const publicUrl = (kind, token) => `${appBase()}share.html#${kind === 'reimburse' ? 'r' : 't'}=${token}`;
