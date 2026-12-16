// Data contoh per persona (12 bulan terakhir) agar dashboard langsung "hidup".
// Pengguna bisa menghapusnya kapan saja dari Pengaturan.
import { PERSONAL, BENDAHARA, UMKM, PALETTE } from './personas.js';
import { uid, addDays, addMonths, ymd } from './util.js';

function rng(seed = 42) {
  let s = seed >>> 0;
  const r = () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (a, b) => Math.floor(a + r() * (b - a + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.wpick = (arr, w) => { const tot = w.reduce((a, b) => a + b, 0); let x = r() * tot; for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; };
  r.round = (v, to = 500) => Math.round(v / to) * to;
  return r;
}
const at = (d, h, m = 0) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x.toISOString(); };

export function seedBook(book) {
  if (book.mode === 'personal') return seedPersonal(book);
  if (book.mode === 'bendahara') return seedBendahara(book);
  return seedUmkm(book);
}

// ---------------- PERSONAL ----------------
function seedPersonal(book) {
  const r = rng(7), B = book.id, now = new Date();
  const start = addMonths(new Date(now.getFullYear(), now.getMonth(), 1), -11);
  const wallets = PERSONAL.wallets.map(([name, kind], i) => ({ id: uid(), book_id: B, name, kind, opening: [350000, 2500000, 150000, 3000000][i], color: PALETTE[i], archived: false }));
  const [cash, bank, gopay, emer] = wallets;
  const pockets = PERSONAL.pockets.map(([name, budget, color]) => ({ id: uid(), book_id: B, name, budget, color, icon: 'pocket', archived: false }));
  const P = Object.fromEntries(pockets.map(p => [p.name, p.id]));
  const goals = [
    { id: uid(), book_id: B, name: 'Dana Darurat', target: 15000000, deadline: ymd(addMonths(now, 8)), icon: 'piggy', color: '#B8933A', remind: 'monthly', remind_day: 26, done: false },
    { id: uid(), book_id: B, name: 'Laptop untuk Kuliah', target: 12000000, deadline: ymd(addMonths(now, 5)), icon: 'target', color: '#7A2E6E', remind: 'weekly', remind_day: 5, done: false },
    { id: uid(), book_id: B, name: 'Liburan ke Labuan Bajo', target: 6500000, deadline: ymd(addMonths(now, 10)), icon: 'heart', color: '#BA603E', remind: 'monthly', remind_day: 1, done: false },
  ];
  const tx = [];
  const add = (o) => tx.push({ id: uid(), book_id: B, source: 'manual', ...o });
  for (let d = new Date(start); d <= now; d = addDays(d, 1)) {
    const dom = d.getDate(), dow = d.getDay();
    if (dom === 25) add({ date: at(d, 9), type: 'income', amount: 7200000, wallet_id: bank.id, category: 'Gaji', note: 'Gaji bulanan' });
    if (dom === 12 && r() < 0.5) add({ date: at(d, 15), type: 'income', amount: r.round(r.int(600, 1800) * 1000, 50000), wallet_id: bank.id, category: 'Freelance', note: 'Proyek desain' });
    if (dom === 26) {
      add({ date: at(d, 10), type: 'transfer', amount: 2300000, wallet_id: bank.id, to_wallet_id: gopay.id, category: 'Transfer', note: 'Isi saldo GoPay' });
      add({ date: at(d, 10, 5), type: 'transfer', amount: 1300000, wallet_id: bank.id, to_wallet_id: cash.id, category: 'Transfer', note: 'Tarik tunai' });
      add({ date: at(d, 11), type: 'expense', amount: 700000, wallet_id: bank.id, category: 'Tabungan & Target', kind: 'saving', goal_id: goals[0].id, note: 'Setor Dana Darurat' });
      add({ date: at(d, 11, 10), type: 'expense', amount: r.wpick([500000, 750000, 1000000], [3, 3, 2]), wallet_id: bank.id, category: 'Tabungan & Target', kind: 'saving', goal_id: goals[1].id, note: 'Nabung laptop' });
      if (r() < 0.7) add({ date: at(d, 11, 20), type: 'expense', amount: 300000, wallet_id: bank.id, category: 'Tabungan & Target', kind: 'saving', goal_id: goals[2].id, note: 'Nabung liburan' });
    }
    if (dom === 1) add({ date: at(d, 8), type: 'expense', amount: 1400000, wallet_id: bank.id, category: 'Kos/Sewa', kind: 'need', note: 'Bayar kos' });
    if (dom === 5) add({ date: at(d, 19), type: 'expense', amount: 330000, wallet_id: bank.id, category: 'Tagihan & Utilitas', kind: 'need', note: 'Internet + listrik token' });
    if (dom === 8) add({ date: at(d, 20), type: 'expense', amount: 54990, wallet_id: gopay.id, category: 'Langganan Digital', kind: 'want', note: 'Streaming musik & video' });
    // makan harian
    const meals = r.int(1, 3);
    for (let i = 0; i < meals; i++) add({ date: at(d, [7, 12, 19][i] , r.int(0, 50)), type: 'expense', amount: r.round(r.int(12, 38) * 1000, 1000), wallet_id: r() < 0.55 ? gopay.id : cash.id, pocket_id: P['Makan Harian'], category: 'Makan & Minum', kind: 'need', merchant: r.pick(['Warteg Bahari', 'Nasi Padang Sederhana', 'Bakso Pak Kumis', 'Ayam Geprek Bensu', 'Kantin Kampus', 'Soto Lamongan']) });
    if (dow >= 1 && dow <= 5) add({ date: at(d, 7, 30), type: 'expense', amount: r.wpick([8000, 12000, 15000, 22000], [3, 3, 2, 1]), wallet_id: gopay.id, pocket_id: P.Transport, category: 'Transportasi', kind: 'need', merchant: r.pick(['Gojek', 'Grab', 'KRL', 'TransJakarta']) });
    if (r() < 0.42) add({ date: at(d, r.int(14, 17), r.int(0, 59)), type: 'expense', amount: r.round(r.int(18, 48) * 1000, 1000), wallet_id: gopay.id, pocket_id: P['Uang Jajan'], category: 'Jajan & Kopi', kind: 'want', merchant: r.pick(['Kopi Kenangan', 'Janji Jiwa', 'Fore Coffee', 'Mixue', 'Chatime']) });
    if (r() < 0.09) add({ date: at(d, r() < 0.35 ? 23 : r.int(19, 21), r.int(0, 59)), type: 'expense', amount: r.round(r.int(60, 380) * 1000, 1000), wallet_id: r() < 0.5 ? gopay.id : bank.id, category: r.pick(['Belanja Online', 'Fashion']), kind: 'want', merchant: r.pick(['Shopee', 'Tokopedia', 'TikTok Shop', 'Zalora']) });
    if (dow === 6 && r() < 0.55) add({ date: at(d, 20), type: 'expense', amount: r.round(r.int(50, 160) * 1000, 1000), wallet_id: cash.id, pocket_id: P.Hiburan, category: 'Hiburan', kind: 'want', merchant: r.pick(['Bioskop XXI', 'Karaoke', 'Nonton konser', 'Main ke Kota Tua']) });
    if (r() < 0.05) add({ date: at(d, 16), type: 'expense', amount: r.round(r.int(45, 140) * 1000, 1000), wallet_id: cash.id, pocket_id: P['Beli Buku'], category: 'Pendidikan & Buku', kind: 'need', merchant: r.pick(['Gramedia', 'Toko buku bekas', 'Fotokopi kampus']) });
    if (dow === 0 && r() < 0.6) add({ date: at(d, 10), type: 'expense', amount: r.round(r.int(60, 180) * 1000, 1000), wallet_id: bank.id, category: 'Belanja Harian', kind: 'need', merchant: r.pick(['Indomaret', 'Alfamart', 'Pasar']) });
    if (dom === 15 && r() < 0.6) add({ date: at(d, 18), type: 'expense', amount: 50000, wallet_id: gopay.id, category: 'Donasi & Sosial', kind: 'need', note: 'Donasi' });
  }
  // pola impulsif baru-baru ini (agar fitur peringatan bisa dicoba)
  const yday = addDays(now, -1), d2 = addDays(now, -2);
  const journals = [];
  const jr = (d, mood, content, tags = []) => journals.push({ id: uid(), book_id: B, date: d, mood, content, tags, ai_reflection: '' });
  jr(at(d2, 21, 40), 2, 'Hari ini capek banget, revisi tugas numpuk dan rasanya stres. Lihat teman-teman udah pada liburan, jadi FOMO. Ada flash sale tengah malam, pengen checkout sepatu.', ['kuliah', 'fomo']);
  add({ date: at(d2, 23, 18), type: 'expense', amount: 389000, wallet_id: bank.id, category: 'Fashion', kind: 'want', merchant: 'Shopee', note: 'Sepatu flash sale 12.12' });
  add({ date: at(yday, 0, 42), type: 'expense', amount: 145000, wallet_id: gopay.id, category: 'Belanja Online', kind: 'want', merchant: 'TikTok Shop', note: 'Skincare live' });
  add({ date: at(yday, 22, 55), type: 'expense', amount: 98000, wallet_id: gopay.id, pocket_id: P['Uang Jajan'], category: 'Jajan & Kopi', kind: 'want', merchant: 'GoFood', note: 'Martabak tengah malam' });
  const moods = [4, 3, 5, 3, 2, 4, 4, 5, 3, 4, 2, 4];
  const notes = [
    'Gajian! Langsung sisihkan untuk dana darurat dulu sebelum jajan.', 'Minggu ini cukup hemat, masak sendiri 3 kali.', 'Senang, proyek freelance cair. Sebagian masuk tabungan laptop.',
    'Biasa saja. Pengeluaran transport naik karena hujan terus.', 'Lagi sedih, jadi pesan makanan terus. Perlu cari pelarian yang lain.', 'Ikut kelas literasi keuangan gratis di kampus, banyak insight.',
    'Bayar kos tepat waktu. Lega.', 'Target laptop sudah lewat setengah!', 'Agak boros di akhir pekan karena nonton konser, tapi memang sudah direncanakan.',
    'Bulan ini mau coba no-buy challenge untuk fashion.', 'Overthinking soal masa depan, sempat buka marketplace lama banget.', 'Rapikan langganan digital, batalkan satu yang jarang dipakai.',
  ];
  notes.forEach((n, i) => jr(at(addDays(now, -(i * 24 + 5)), 20), moods[i], n));
  const wishes = [
    { id: uid(), book_id: B, name: 'Sepatu lari baru', price: 899000, reason: 'Sepatu lama sudah tipis', wait_until: addDays(now, 4).toISOString(), status: 'waiting' },
    { id: uid(), book_id: B, name: 'Mechanical keyboard', price: 650000, reason: 'Lihat review YouTube, kelihatan seru', wait_until: addDays(now, -1).toISOString(), status: 'waiting' },
    { id: uid(), book_id: B, name: 'Tiket konser Desember', price: 1250000, reason: 'Semua teman nonton', wait_until: addDays(now, -20).toISOString(), status: 'skipped' },
  ];
  const nm = (n) => ymd(new Date(now.getFullYear(), now.getMonth(), n));
  const bills = [
    { id: uid(), book_id: B, title: 'Bayar Kos', amount: 1400000, due_date: nm(1), repeat: 'monthly', kind: 'bill', counterpart: 'Ibu Kos', remind_days: 3, paid: [], wallet_id: bank.id },
    { id: uid(), book_id: B, title: 'Internet & Listrik', amount: 330000, due_date: nm(5), repeat: 'monthly', kind: 'bill', counterpart: 'IndiHome/PLN', remind_days: 2, paid: [], wallet_id: bank.id },
    { id: uid(), book_id: B, title: 'Cicilan HP (8/12)', amount: 425000, due_date: nm(18), repeat: 'monthly', kind: 'installment', counterpart: 'Kredivo', remind_days: 3, paid: [], wallet_id: bank.id },
    { id: uid(), book_id: B, title: 'Langganan streaming', amount: 54990, due_date: nm(8), repeat: 'monthly', kind: 'bill', counterpart: 'Streaming', remind_days: 1, paid: [], wallet_id: gopay.id },
    { id: uid(), book_id: B, title: 'Pinjaman ke Rani', amount: 300000, due_date: ymd(addDays(now, 3)), repeat: 'none', kind: 'debt', counterpart: 'Rani', remind_days: 2, paid: [], wallet_id: gopay.id },
    { id: uid(), book_id: B, title: 'Uang patungan dari Dimas', amount: 175000, due_date: ymd(addDays(now, 6)), repeat: 'none', kind: 'receivable', counterpart: 'Dimas', remind_days: 1, paid: [], wallet_id: gopay.id },
  ];
  // tandai tagihan bulan-bulan lalu sebagai lunas
  for (const b of bills) if (b.repeat === 'monthly') for (let i = 1; i <= 11; i++) b.paid.push(ymd(addMonths(b.due_date, -i)));
  for (const b of bills) if (b.repeat === 'monthly' && new Date(b.due_date) < addDays(now, -1)) b.paid.push(b.due_date);
  return { wallets, pockets, goals, transactions: tx, journals, wishes, bills, settings: { wants_limit: 0.3, monthly_income: 7200000 } };
}

// ---------------- BENDAHARA ----------------
function seedBendahara(book) {
  const r = rng(11), B = book.id, now = new Date();
  const start = addMonths(now, -6);
  const wallets = BENDAHARA.wallets.map(([name, kind], i) => ({ id: uid(), book_id: B, name, kind, opening: 0, color: PALETTE[i], archived: false }));
  const [kas, rek] = wallets;
  const budgets = [
    ['Konsumsi', 18000000], ['Perlengkapan', 12000000], ['Sewa Tempat', 15000000], ['Publikasi & Dokumentasi', 6000000],
    ['Transportasi', 4000000], ['Honor Pembicara', 9000000], ['Cetak & ATK', 3500000], ['Acara & Hadiah', 7500000], ['Administrasi Bank', 300000],
  ].map(([category, amount]) => ({ id: uid(), book_id: B, category, amount, period: 'event' }));
  const tx = []; let bkm = 0, bkk = 0;
  const add = (o) => tx.push({ id: uid(), book_id: B, source: 'manual', ref_no: o.type === 'income' ? `BKM-${String(++bkm).padStart(3, '0')}` : `BKK-${String(++bkk).padStart(3, '0')}`, ...o });
  add({ date: at(start, 10), type: 'income', amount: 5000000, wallet_id: rek.id, category: 'Kas Awal', channel: 'Kas Organisasi', division: 'Inti/BPH', note: 'Saldo kas organisasi periode lalu' });
  const FIRST = ['Rani', 'Bagas', 'Dinda', 'Fajar', 'Salsa', 'Rizky', 'Nabila', 'Yoga', 'Aulia', 'Dimas', 'Putri', 'Arif', 'Citra', 'Gilang', 'Intan', 'Kevin', 'Laras', 'Malik', 'Nadia', 'Oki', 'Puspa', 'Reza', 'Sekar', 'Taufik', 'Vina', 'Wahyu', 'Yasmin', 'Zaki', 'Bima', 'Elsa', 'Hana', 'Ilham', 'Jihan', 'Lutfi', 'Mega', 'Naufal', 'Raisa', 'Satria', 'Tiara', 'Umar'];
  const LAST = ['Pratama', 'Putri', 'Saputra', 'Lestari', 'Wijaya', 'Rahmawati', 'Nugroho', 'Anggraini', 'Hidayat', 'Permata', 'Setiawan', 'Maharani'];
  const sinceKey = ymd(start).slice(0, 7);
  const memberRows = FIRST.map((n, i) => ({ id: uid(), book_id: B, name: `${n} ${LAST[(i * 7) % LAST.length]}`, phone: `08${r.int(11, 89)}${r.int(1000, 9999)}${r.int(1000, 9999)}`, dues: i < 5 ? 15000 : null, since: sinceKey, active: i !== 38, note: '' }));
  const DUES = 25000;
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  for (let m = 0; m < 7; m++) {
    const d = addMonths(new Date(start.getFullYear(), start.getMonth(), 1), m); if (d > now) break;
    const key = ymd(d).slice(0, 7);
    memberRows.forEach((mem, i) => {
      if (!mem.active) return;
      const late = m >= 4 ? 0.22 + (i % 5) * 0.06 : 0.06; // bulan-bulan terakhir lebih banyak yang belum bayar
      if (r() < late) return;
      const pd = addDays(d, r.int(1, 12)); if (pd > now) return;
      tx.push({ id: uid(), book_id: B, source: 'manual', date: at(pd, r.int(9, 20), r.int(0, 59)), type: 'income', amount: mem.dues || DUES, wallet_id: kas.id, category: 'Iuran Anggota', channel: 'Anggota', division: 'Dana Usaha', link: 'member:' + mem.id, period: key, customer: mem.name, note: `Iuran ${mem.name} · ${BULAN[d.getMonth()]} ${d.getFullYear()}` });
    });
  }
  for (let m = 0; m < 6; m++) {
    const d = addMonths(start, m);
    if (r() < 0.8) add({ date: at(addDays(d, 12), 14), type: 'income', amount: r.round(r.int(800, 2200) * 1000, 50000), wallet_id: kas.id, category: 'Penjualan Merchandise', channel: 'Danus', division: 'Dana Usaha', note: 'Danus kaos & stiker' });
  }
  const sponsors = [['PT Bank Nusantara', 15000000], ['Kopi Senja Nusantara', 5000000], ['Toko Buku Pelita', 3000000], ['CV Media Kreatif', 4000000]];
  sponsors.forEach(([n, v], i) => add({ date: at(addDays(start, 30 + i * 18), 11), type: 'income', amount: v, wallet_id: rek.id, category: 'Sponsor', channel: n, division: 'Humas & Publikasi', note: `Sponsorship ${n}` }));
  add({ date: at(addDays(start, 70), 10), type: 'income', amount: 20000000, wallet_id: rek.id, category: 'Dana Kampus/Instansi', channel: 'Kemahasiswaan', division: 'Inti/BPH', note: 'Pencairan dana kegiatan' });
  for (let i = 0; i < 9; i++) add({ date: at(addDays(start, 120 + i * 4), 19), type: 'income', amount: r.int(25, 70) * 35000, wallet_id: rek.id, category: 'Tiket/Registrasi', channel: 'Peserta', division: 'Acara', note: `Penjualan tiket gelombang ${i + 1}` });
  const spend = [
    ['Sewa Tempat', 'Acara', [7500000, 6500000], 'Sewa aula & panggung'], ['Konsumsi', 'Konsumsi', [3200000, 2800000, 4100000, 3600000, 2400000], 'Konsumsi rapat & hari-H'],
    ['Perlengkapan', 'Perlengkapan', [2500000, 1800000, 3400000, 2900000], 'Sound system, dekorasi, banner'], ['Publikasi & Dokumentasi', 'Humas & Publikasi', [1200000, 900000, 2100000, 1500000], 'Desain, ads, fotografer'],
    ['Transportasi', 'Perlengkapan', [450000, 600000, 900000, 750000], 'Angkut barang & penjemputan'], ['Honor Pembicara', 'Acara', [3000000, 3000000, 2500000], 'Honor narasumber'],
    ['Cetak & ATK', 'Kesekretariatan', [350000, 420000, 780000, 610000, 290000], 'Cetak proposal, ID card, sertifikat'], ['Acara & Hadiah', 'Acara', [1500000, 2200000, 1800000], 'Doorprize & trofi lomba'],
    ['Administrasi Bank', 'Inti/BPH', [6500, 6500, 6500, 6500, 6500, 6500], 'Biaya admin rekening'],
  ];
  for (const [cat, div, amts, note] of spend) amts.forEach((a, i) => {
    const d = addDays(start, cat === 'Administrasi Bank' ? 28 + i * 30 : Math.min(175, 40 + i * 30 + r.int(0, 20)));
    if (d > now) return;
    add({ date: at(d, r.int(9, 20), r.int(0, 59)), type: 'expense', amount: a, wallet_id: a > 1000000 ? rek.id : kas.id, category: cat, division: div, method: a > 1000000 ? 'Transfer Bank' : 'Tunai', note: `${note}${amts.length > 1 ? ` (tahap ${i + 1})` : ''}` });
  });
  tx.sort((a, b) => new Date(a.date) - new Date(b.date));
  // nomor bukti berurutan sesuai tanggal
  let ki = 0, ko = 0; for (const x of tx) x.ref_no = x.type === 'income' ? `BKM-${String(++ki).padStart(3, '0')}` : `BKK-${String(++ko).padStart(3, '0')}`;
  const bills = [
    { id: uid(), book_id: B, title: 'Pelunasan sewa aula', amount: 4500000, due_date: ymd(addDays(now, 9)), repeat: 'none', kind: 'bill', counterpart: 'Gedung Serbaguna', remind_days: 5, paid: [], wallet_id: rek.id },
    { id: uid(), book_id: B, title: 'Termin 2 sponsor Kopi Senja', amount: 2500000, due_date: ymd(addDays(now, 4)), repeat: 'none', kind: 'receivable', counterpart: 'Kopi Senja Nusantara', remind_days: 3, paid: [], wallet_id: rek.id },
  ];
  const yEnd = new Date(now.getFullYear(), 11, 31, 23).toISOString();
  const ledger = [
    { id: uid(), book_id: B, date: at(addDays(now, -5), 10), ref_no: 'JU-001', memo: 'Pengakuan piutang termin 2 sponsor Kopi Senja (belum diterima)', kind: 'umum', template: '', lines: [{ acc: 'std:piutang', debit: 2500000, credit: 0 }, { acc: 'r:Sponsor', debit: 0, credit: 2500000 }] },
    { id: uid(), book_id: B, date: yEnd, ref_no: 'AJP-001', memo: 'Tagihan konsumsi rapat evaluasi yang belum dibayar', kind: 'penyesuaian', template: 'bmhd', lines: [{ acc: 'e:Konsumsi', debit: 850000, credit: 0 }, { acc: 'std:bmhd', debit: 0, credit: 850000 }] },
  ];
  const reimbursements = [
    ['Dinda Lestari', 185000, 'Beli lakban, gunting & kabel ties untuk dekorasi', 'Perlengkapan', 'pending', 2],
    ['Gilang Hidayat', 96000, 'Bensin antar sound system ke venue', 'Perlengkapan', 'pending', 1],
    ['Laras Permata', 240000, 'Cetak 120 lembar sertifikat panitia', 'Kesekretariatan', 'pending', 0],
    ['Yoga Wijaya', 450000, 'Konsumsi rapat koordinasi H-7', 'Konsumsi', 'approved', 9],
    ['Citra Anggraini', 120000, 'Ongkos ojek jemput pembicara', 'Acara', 'approved', 14],
    ['Kevin Setiawan', 300000, 'Beli hadiah lomba (nota hilang)', 'Acara', 'rejected', 6],
  ].map(([name, amount, note, division, status, ago]) => ({ id: uid(), book_id: B, date: at(addDays(now, -ago), 15), name, phone: `08${r.int(11, 89)}${r.int(10000000, 99999999)}`, amount, note, division, photo: null, status, review_note: status === 'rejected' ? 'Mohon lampirkan nota pembelian, ya.' : '', category: null, tx_id: null }));
  for (const rb of reimbursements.filter(x => x.status === 'approved')) {
    const cat = rb.division === 'Konsumsi' ? 'Konsumsi' : 'Transportasi';
    const t = { id: uid(), book_id: B, date: at(addDays(new Date(rb.date), 1), 11), type: 'expense', amount: rb.amount, wallet_id: kas.id, category: cat, division: rb.division, method: 'Tunai', source: 'reimburse', link: 'reimb:' + rb.id, customer: rb.name, note: `Reimburse ${rb.name} · ${rb.note}` };
    tx.push(t); rb.tx_id = t.id; rb.category = cat;
  }
  tx.sort((a, b) => new Date(a.date) - new Date(b.date));
  { let ki2 = 0, ko2 = 0; for (const x of tx) x.ref_no = x.type === 'income' ? `BKM-${String(++ki2).padStart(3, '0')}` : `BKK-${String(++ko2).padStart(3, '0')}`; }
  return {
    wallets, budgets, transactions: tx, bills, ledger, members: memberRows, reimbursements,
    settings: { dues_amount: DUES, dues_start: sinceKey, dues_wallet: kas.id, org_name: 'Himpunan Mahasiswa Seni & Budaya', event: 'Festival Budaya Nusantara 2026', period: `${ymd(start)} – ${ymd(addDays(now, 14))}`, ketua: 'Raka Pratama', bendahara: 'Alya Putri', sekretaris: 'Nadia Salsabila', place: 'Yogyakarta' },
  };
}

// Arus kas antar-dompet yang wajar: saldo QRIS dicairkan ke rekening tiap pekan,
// dan bila sebuah dompet kurang untuk membayar, dana dipindahkan dulu dari dompet lain.
function settleWallets(tx, wallets, { sweepFrom = [], to, B }) {
  tx.sort((a, b) => new Date(a.date) - new Date(b.date));
  const bal = Object.fromEntries(wallets.map(w => [w.id, Number(w.opening) || 0]));
  const name = Object.fromEntries(wallets.map(w => [w.id, w.name]));
  const extra = [];
  const move = (from, toW, amount, date, note) => { if (amount <= 0) return; bal[from] -= amount; bal[toW] += amount; extra.push({ id: uid(), book_id: B, date, type: 'transfer', amount, wallet_id: from, to_wallet_id: toW, category: 'Transfer', source: 'manual', note }); };
  let nextSweep = null;
  for (const x of tx) {
    const d = new Date(x.date);
    if (!nextSweep) { nextSweep = new Date(d); nextSweep.setDate(d.getDate() + ((7 - d.getDay()) % 7)); nextSweep.setHours(22, 0, 0, 0); }
    while (d > nextSweep) {
      for (const w of sweepFrom) move(w, to, Math.floor(bal[w] / 1000) * 1000, nextSweep.toISOString(), `Pencairan saldo ${name[w]} ke ${name[to]}`);
      nextSweep = new Date(nextSweep); nextSweep.setDate(nextSweep.getDate() + 7);
    }
    if (x.type === 'expense' && bal[x.wallet_id] < x.amount) {
      const need = Math.ceil((x.amount - bal[x.wallet_id] + 500000) / 100000) * 100000;
      let left = need;
      for (const src of wallets.filter(w => w.id !== x.wallet_id).sort((a, b) => bal[b.id] - bal[a.id])) {
        const amt = Math.min(left, Math.max(0, Math.floor(bal[src.id] / 1000) * 1000)); if (!amt) continue;
        move(src.id, x.wallet_id, amt, new Date(d.getTime() - 30 * 60000).toISOString(), x.wallet_id === to ? `Setor ke ${name[to]}` : `Ambil dana untuk ${x.category || 'belanja'}`);
        left -= amt; if (left <= 0) break;
      }
    }
    if (x.type === 'income') bal[x.wallet_id] += x.amount;
    else if (x.type === 'expense') bal[x.wallet_id] -= x.amount;
    else if (x.type === 'transfer') { bal[x.wallet_id] -= x.amount; bal[x.to_wallet_id] += x.amount; }
  }
  tx.push(...extra);
  tx.sort((a, b) => new Date(a.date) - new Date(b.date));
}

// ---------------- UMKM ----------------
function seedUmkm(book) {
  const sector = book.sector || 'fnb';
  const S = UMKM[sector], r = rng(sector === 'fnb' ? 21 : sector === 'retail' ? 33 : 47), B = book.id, now = new Date();
  const start = addMonths(new Date(now.getFullYear(), now.getMonth(), 1), -11);
  const wallets = [['Kas Laci', 'cash', 1500000], ['Rekening Usaha', 'bank', 12000000], ['QRIS & E-Wallet', 'ewallet', 0]].map(([name, kind, opening], i) => ({ id: uid(), book_id: B, name, kind, opening, color: PALETTE[i], archived: false }));
  const [laci, rek, qris] = wallets;
  const products = S.products.map(([name, category, price, cost]) => ({ id: uid(), book_id: B, name, category, price, cost, archived: false }));
  const pop = products.map((p, i) => (sector === 'fnb' && p.name === 'Nasi Putih') ? 9 : sector === 'fnb' && p.category === 'Minuman' ? 5 : sector === 'jasa' && p.price > 300000 ? 0.35 : 6 - (i % 5) + r());
  const chW = { fnb: [44, 14, 18, 15, 9], retail: [18, 34, 20, 18, 10], jasa: [38, 34, 16, 12] }[sector];
  const methods = { fnb: [['Tunai', 30], ['QRIS', 34], ['GoPay', 12], ['OVO', 8], ['Kartu Debit/Kredit', 10], ['DANA', 6]], retail: [['Transfer Bank', 32], ['QRIS', 22], ['ShopeePay', 18], ['Tunai', 14], ['Kartu Debit/Kredit', 8], ['DANA', 6]], jasa: [['Tunai', 34], ['QRIS', 30], ['Transfer Bank', 24], ['GoPay', 12]] }[sector];
  const seasonal = [0.92, 0.82, 0.95, 1.08, 1.0, 0.98, 1.03, 1.0, 0.9, 1.02, 1.04, 1.18]; // Feb sepi, Des puncak
  const dowW = sector === 'jasa' ? [0.7, 1, 1, 1, 1.05, 1.2, 1.35] : [1.35, 0, 0.85, 0.9, 0.95, 1.15, 1.45];
  if (sector !== 'fnb') dowW[1] = 0.9;
  const baseTx = { fnb: 32, retail: 9, jasa: 11 }[sector];
  const customers = ['Bu Rina', 'Pak Budi', 'Mbak Sari', 'Kak Dewi', 'Mas Andi', 'Bu Wati', 'Pak Joko', 'Teh Lia', 'Bang Ucok', 'Kak Mega', 'Pak Herman', 'Mbak Yuni', 'Kak Fajar', 'Bu Ani', 'Dik Rizky', 'Ibu Tuti', 'Pak Slamet', 'Kak Nisa'];
  const tx = [];
  const add = (o) => tx.push({ id: uid(), book_id: B, ...o });
  for (let d = new Date(start); d <= now; d = addDays(d, 1)) {
    const mf = seasonal[d.getMonth()] * dowW[d.getDay()];
    if (mf === 0) continue;
    const n = Math.max(0, Math.round(baseTx * mf * (0.8 + r() * 0.4)));
    for (let k = 0; k < n; k++) {
      const sess = sector === 'fnb' ? r.wpick(S.sessions, [12, 44, 44]) : r.wpick(S.sessions, [26, 44, 30]);
      const hr = sess === 'Pagi' ? r.int(7, 10) : sess === 'Siang' ? r.int(11, 15) : r.int(16, 21);
      const channel = r.wpick(S.channels, chW);
      const method = { GoFood: 'GoPay', GrabFood: 'OVO', ShopeeFood: 'ShopeePay' }[channel] || (['Shopee', 'Tokopedia', 'TikTok Shop'].includes(channel) ? r.pick(['ShopeePay', 'Transfer Bank', 'QRIS']) : r.wpick(methods.map(m => m[0]), methods.map(m => m[1])));
      const nItems = sector === 'fnb' ? r.wpick([1, 2, 3, 4, 5], [10, 30, 30, 20, 10]) : r.wpick([1, 2, 3], [64, 28, 8]);
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const p = r.wpick(products, pop);
        const ex = items.find(i => i.name === p.name);
        const q = sector === 'jasa' && p.category === 'Cuci & Setrika' ? r.int(2, 7) : 1;
        if (ex) ex.qty += q; else items.push({ pid: p.id, name: p.name, category: p.category, qty: q, price: p.price, cost: p.cost });
      }
      if (sector === 'fnb' && r() < 0.75 && !items.find(i => i.name === 'Nasi Putih')) items.push({ pid: products.find(p => p.name === 'Nasi Putih')?.id, name: 'Nasi Putih', category: 'Nasi', qty: r.int(1, 3), price: 6000, cost: 2000 });
      const amount = items.reduce((a, i) => a + i.qty * i.price, 0);
      const wallet = method === 'Tunai' ? laci.id : method === 'Transfer Bank' ? rek.id : qris.id;
      add({ date: at(d, hr, r.int(0, 59)), type: 'income', amount, wallet_id: wallet, category: 'Penjualan', items, channel, method, division: sess, customer: sector === 'jasa' ? (r() < 0.55 ? r.pick(customers) : r() < 0.7 ? `Pelanggan ${r.int(100, 999)}` : '') : r() < 0.15 ? r.pick(customers) : '', source: 'pos' });
    }
  }
  // biaya operasional bulanan
  const monthSales = {};
  for (const x of tx) { const k = x.date.slice(0, 7); monthSales[k] = monthSales[k] || { rev: 0, cogs: 0, plat: 0 }; monthSales[k].rev += x.amount; monthSales[k].cogs += x.items.reduce((a, i) => a + i.qty * i.cost, 0); if (['GoFood', 'GrabFood', 'ShopeeFood', 'Shopee', 'Tokopedia', 'TikTok Shop'].includes(x.channel)) monthSales[k].plat += x.amount; }
  const fixed = { fnb: [['Gaji Karyawan', 8400000], ['Sewa Tempat', 4500000], ['Listrik, Air & Gas', 1850000]], retail: [['Gaji Karyawan', 6000000], ['Sewa Toko', 3500000]], jasa: [['Gaji/Komisi Staf', 4200000], ['Sewa Tempat', 2000000], ['Listrik & Air', 1100000]] }[sector];
  for (let m = new Date(start); m <= now; m = addMonths(m, 1)) {
    const k = ymd(m).slice(0, 7), ms = monthSales[k] || { rev: 0, cogs: 0, plat: 0 };
    fixed.forEach(([cat, v], i) => { const d = new Date(m.getFullYear(), m.getMonth(), [1, 5, 10][i] || 3); if (d <= now) add({ date: at(d, 10), type: 'expense', amount: v, wallet_id: rek.id, category: cat, method: 'Transfer Bank', source: 'manual', note: cat }); });
    // bahan baku / stok: dibeli mingguan senilai HPP
    const matCat = sector === 'fnb' ? 'Bahan Baku' : sector === 'retail' ? 'Pembelian Stok' : 'Bahan & Perlengkapan';
    for (let w = 0; w < 4; w++) { const d = new Date(m.getFullYear(), m.getMonth(), 2 + w * 7); if (d <= now) add({ date: at(d, 7), type: 'expense', amount: r.round(ms.cogs / 4 * (0.92 + r() * 0.16), 1000), wallet_id: w % 2 ? laci.id : rek.id, category: matCat, method: w % 2 ? 'Tunai' : 'Transfer Bank', source: 'manual', merchant: sector === 'fnb' ? r.pick(['Pasar Induk', 'Supplier Ayam Pak Darto', 'Toko Sembako Jaya']) : sector === 'retail' ? r.pick(['Pengrajin Pekalongan', 'Konveksi Bandung', 'Penenun Sumba']) : r.pick(['Toko Kimia Laundry', 'Distributor Salon', 'Bengkel Sparepart']) }); }
    const commCat = sector === 'fnb' ? 'Komisi Aplikasi' : sector === 'retail' ? 'Biaya Admin Marketplace' : null;
    const dEnd = new Date(m.getFullYear(), m.getMonth() + 1, 0);
    if (commCat && ms.plat && dEnd <= now) add({ date: at(dEnd, 21), type: 'expense', amount: r.round(ms.plat * (sector === 'fnb' ? 0.2 : 0.08), 1000), wallet_id: qris.id, category: commCat, source: 'manual', note: 'Potongan platform' });
    const mk = new Date(m.getFullYear(), m.getMonth(), 15);
    if (mk <= now) add({ date: at(mk, 13), type: 'expense', amount: r.round(r.int(400, 1600) * 1000, 50000), wallet_id: rek.id, category: sector === 'retail' ? 'Iklan & Promosi' : 'Pemasaran', source: 'manual', note: r.pick(['Iklan Instagram', 'Endorse mikro influencer', 'Cetak brosur', 'Promo bundling']) });
    const pk = new Date(m.getFullYear(), m.getMonth(), 20);
    if (pk <= now && sector !== 'jasa') add({ date: at(pk, 9), type: 'expense', amount: r.round(ms.rev * 0.015, 1000), wallet_id: laci.id, category: 'Kemasan', source: 'manual', note: 'Kemasan & kantong' });
    if (pk <= now && sector === 'retail') add({ date: at(pk, 16), type: 'expense', amount: r.round(ms.rev * 0.012, 1000), wallet_id: rek.id, category: 'Retur & Refund', source: 'manual', note: 'Retur ukuran tidak pas' });
  }
  // kasbon: sebagian penjualan pelanggan langganan dibayar belakangan
  const recv = { id: uid(), book_id: B, name: 'Piutang Kasbon', kind: 'receivable', opening: 0, color: '#F2643D', archived: false };
  wallets.push(recv);
  const credits = [];
  const kasbonNames = ['Bu Rina', 'Pak Budi', 'Mbak Sari', 'Pak Joko', 'Bu Wati', 'Teh Lia', 'Pak Herman', 'Bu Ani'];
  const cands = tx.filter(x => x.type === 'income' && new Date(x.date) > addDays(now, -75) && x.amount >= (sector === 'fnb' ? 40000 : 90000));
  for (let i = 0; i < 9 && cands.length; i++) {
    const x = cands.splice(r.int(0, cands.length - 1), 1)[0];
    const name = kasbonNames[i % kasbonNames.length];
    const amount = sector === 'fnb' ? x.amount * r.int(3, 6) : x.amount;
    if (sector === 'fnb') x.items.forEach(it => { it.qty *= amount / x.amount; });
    Object.assign(x, { amount, wallet_id: recv.id, method: 'Kasbon', customer: name, channel: x.channel });
    const due = addDays(new Date(x.date), r.int(7, 21));
    const c = { id: uid(), book_id: B, date: x.date, customer: name, phone: `08${r.int(11, 89)}${r.int(10000000, 99999999)}`, amount, due_date: ymd(due), note: x.items.map(it => `${it.qty}× ${it.name}`).join(', ').slice(0, 80), tx_id: x.id, status: 'open' };
    const mode = i % 3; // 0 lunas, 1 dicicil, 2 belum
    if (mode === 0 || (mode === 1 && due < now)) {
      const part = mode === 0 ? amount : r.round(amount * 0.5, 1000);
      const pd = new Date(Math.min(now.getTime() - 3600e3, addDays(new Date(x.date), r.int(3, 12)).getTime()));
      tx.push({ id: uid(), book_id: B, date: pd.toISOString(), type: 'transfer', amount: part, wallet_id: recv.id, to_wallet_id: r() < 0.5 ? laci.id : qris.id, category: 'Transfer', source: 'manual', link: 'credit:' + c.id, customer: name, note: `Pelunasan kasbon ${name}` });
      if (mode === 0) c.status = 'paid';
    }
    credits.push(c);
  }
  settleWallets(tx, wallets.filter(w => w.kind !== 'receivable'), { sweepFrom: [qris.id], to: rek.id, B });
  // stok: barang fisik dipantau; sebagian sengaja menipis supaya peringatan safety stock terlihat
  const since30 = addDays(now, -30), sold = {};
  for (const x of tx) if (x.type === 'income' && x.items && new Date(x.date) > since30) for (const it of x.items) sold[it.pid] = (sold[it.pid] || 0) + it.qty;
  products.forEach((p, i) => {
    const track = sector === 'retail' || (sector === 'fnb' && ['Minuman', 'Camilan & Penutup'].includes(p.category));
    if (!track) { Object.assign(p, { track_stock: false, stock: 0, min_stock: 0, unit: sector === 'fnb' ? 'porsi' : 'pcs' }); return; }
    const daily = (sold[p.id] || 0) / 30;
    const min = Math.max(2, Math.ceil(daily * 4));
    const stock = i % 4 === 1 ? Math.max(0, Math.floor(min * 0.6)) : i % 7 === 3 ? 0 : Math.ceil(min * (2 + r() * 3));
    Object.assign(p, { track_stock: true, stock, min_stock: min, unit: sector === 'fnb' ? (p.category === 'Minuman' ? 'gelas' : 'porsi') : 'pcs' });
  });
  const nm = (n) => ymd(new Date(now.getFullYear(), now.getMonth(), n));
  const bills = [
    { id: uid(), book_id: B, title: fixed[1][0], amount: fixed[1][1], due_date: nm(5), repeat: 'monthly', kind: 'bill', counterpart: 'Pemilik tempat', remind_days: 5, paid: [], wallet_id: rek.id },
    { id: uid(), book_id: B, title: 'Cicilan KUR', amount: 1750000, due_date: nm(22), repeat: 'monthly', kind: 'installment', counterpart: 'Bank BRI', remind_days: 3, paid: [], wallet_id: rek.id },
    { id: uid(), book_id: B, title: sector === 'fnb' ? 'Tagihan supplier ayam' : sector === 'retail' ? 'Pelunasan kain ke pengrajin' : 'Tagihan distributor', amount: 2350000, due_date: ymd(addDays(now, 2)), repeat: 'none', kind: 'debt', counterpart: 'Supplier', remind_days: 2, paid: [], wallet_id: rek.id },
    { id: uid(), book_id: B, title: sector === 'jasa' ? 'Piutang klien desain' : 'Piutang pesanan katering kantor', amount: 3200000, due_date: ymd(addDays(now, 7)), repeat: 'none', kind: 'receivable', counterpart: 'PT Maju Bersama', remind_days: 2, paid: [], wallet_id: rek.id },
  ];
  for (const b of bills) if (b.repeat === 'monthly') { for (let i = 1; i <= 11; i++) b.paid.push(ymd(addMonths(b.due_date, -i))); if (new Date(b.due_date) < addDays(now, -1)) b.paid.push(b.due_date); }
  const eq = { fnb: ['Oven & kompor gas', 6000000], retail: ['Etalase & rak display', 4800000], jasa: ['Mesin cuci & pengering', 9600000] }[sector] || ['Peralatan', 6000000];
  const bought = addMonths(start, 2);
  const months = Math.max(1, 12 - bought.getMonth());
  const dep = Math.round(eq[1] / 4 * months / 12);
  const ledger = [
    { id: uid(), book_id: B, date: at(bought, 10), ref_no: 'JU-001', memo: `Pembelian ${eq[0].toLowerCase()} secara kredit`, kind: 'umum', template: '', lines: [{ acc: 'std:peralatan', debit: eq[1], credit: 0 }, { acc: 'std:utang', debit: 0, credit: eq[1] }] },
    { id: uid(), book_id: B, date: new Date(now.getFullYear(), 11, 31, 23).toISOString(), ref_no: 'AJP-001', memo: 'Penyusutan peralatan', kind: 'penyesuaian', template: 'penyusutan', lines: [{ acc: 'std:bpenyusutan', debit: dep, credit: 0 }, { acc: 'std:akum', debit: 0, credit: dep }] },
  ];
  const biz = { fnb: ['Jl. Kaliurang Km 5 No. 12, Yogyakarta', 'Terima kasih sudah makan di sini. Sampai jumpa lagi! 🍛'], retail: ['Jl. Malioboro No. 88, Yogyakarta', 'Barang yang sudah dibeli dapat ditukar 3 hari dengan nota ini.'], jasa: ['Jl. Gejayan No. 21, Sleman', 'Terima kasih! Cucian diambil maksimal 30 hari.'] }[sector];
  return { wallets, products, transactions: tx, bills, ledger, credits, settings: { owner: '', city: '', address: biz[0], biz_phone: '0812' + r.int(1000, 9999) + r.int(1000, 9999), receipt_footer: biz[1], tax_entity: 'op' } };
}
