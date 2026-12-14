// Mengumpulkan semua teks t('...') di kode + label dinamis dari personas, lalu
// menampilkan kunci yang belum punya terjemahan EN.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const files = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js') && !p.endsWith('lang-en.js')) files.push(p); } };
walk(path.join(root, 'js'));
const keys = new Set();
const re = /\bt\(\s*'((?:[^'\\]|\\.)*)'/g;
for (const f of files) { const s = fs.readFileSync(f, 'utf8'); let m; while ((m = re.exec(s))) keys.add(m[1].replace(/\\'/g, "'")); }
const P = await import(path.join(root, 'js/personas.js'));
const add = (v) => v && keys.add(v);
P.PERSONAL.income.forEach(add); P.PERSONAL.expense.forEach(([n]) => add(n)); P.PERSONAL.wallets.forEach(([n]) => add(n)); P.PERSONAL.pockets.forEach(([n]) => add(n));
P.BENDAHARA.income.forEach(add); P.BENDAHARA.expense.forEach(add); P.BENDAHARA.divisions.forEach(add); P.BENDAHARA.wallets.forEach(([n]) => add(n));
for (const s of Object.values(P.UMKM)) { add(s.label); s.sessions.forEach(add); add(s.sessionLabel); add(s.productLabel); s.productCats.forEach(add); s.expense.forEach(add); }
Object.values(P.MODES).forEach(m => add(m.label));
['Penjualan', 'Pendapatan Lain', 'Transfer', 'Kas Laci', 'Rekening Usaha', 'QRIS & E-Wallet', 'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Pemula', 'Penabung', 'Konsisten', 'Disiplin', 'Juragan', 'Sultan', 'Legenda', 'Struk', 'Suara', 'Split', 'Kasir', 'Tagihan', 'Cicilan', 'Utang', 'Piutang', 'Berat', 'Cemas', 'Biasa', 'Baik', 'Lega', 'Tunai', 'Rekening Bank', 'E-Wallet', 'Dana Darurat', 'Lainnya', 'mingguan', 'bulanan', 'tahunan', 'Kebutuhan', 'Keinginan', 'Tabungan', 'Pemasukan', 'Pengeluaran'].forEach(add);
const { EN } = await import(path.join(root, 'js/lang-en.js'));
const missing = [...keys].filter(k => !(k in EN));
if (process.argv[2] === '--json') console.log(JSON.stringify(missing, null, 0));
else { console.log(`${keys.size} kunci, ${missing.length} belum diterjemahkan`); if (missing.length) console.log(missing.slice(0, 50).join('\n')); }
process.exit(missing.length && process.argv.includes('--strict') ? 1 : 0);
