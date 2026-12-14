// Definisi persona: kategori bawaan, channel, metode bayar, dan katalog contoh.
// Nama kategori ditulis dalam Bahasa Indonesia; label EN lewat t().

export const PAY_METHODS = ['Tunai', 'QRIS', 'Transfer Bank', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'Kartu Debit/Kredit'];

export const PERSONAL = {
  income: ['Gaji', 'Uang Saku', 'Freelance', 'Bonus', 'Hadiah', 'Lainnya'],
  expense: [
    ['Makan & Minum', 'need'], ['Transportasi', 'need'], ['Tagihan & Utilitas', 'need'], ['Kos/Sewa', 'need'],
    ['Pendidikan & Buku', 'need'], ['Kesehatan', 'need'], ['Belanja Harian', 'need'],
    ['Jajan & Kopi', 'want'], ['Belanja Online', 'want'], ['Hiburan', 'want'], ['Fashion', 'want'], ['Langganan Digital', 'want'],
    ['Donasi & Sosial', 'need'], ['Tabungan & Target', 'saving'], ['Lainnya', 'want'],
  ],
  wallets: [['Tunai', 'cash'], ['Rekening Bank', 'bank'], ['GoPay', 'ewallet'], ['Dana Darurat', 'emergency']],
  pockets: [['Uang Jajan', 600000, '#C9853F'], ['Makan Harian', 1500000, '#8A3A7C'], ['Beli Buku', 200000, '#6F8F4E'], ['Transport', 400000, '#3E6E8E'], ['Hiburan', 300000, '#BA603E']],
};

export const BENDAHARA = {
  income: ['Iuran Anggota', 'Sponsor', 'Donasi', 'Dana Kampus/Instansi', 'Penjualan Merchandise', 'Tiket/Registrasi', 'Kas Awal', 'Lainnya'],
  expense: ['Konsumsi', 'Perlengkapan', 'Sewa Tempat', 'Publikasi & Dokumentasi', 'Transportasi', 'Honor Pembicara', 'Cetak & ATK', 'Acara & Hadiah', 'Administrasi Bank', 'Lainnya'],
  divisions: ['Inti/BPH', 'Acara', 'Konsumsi', 'Perlengkapan', 'Humas & Publikasi', 'Dana Usaha', 'Kesekretariatan'],
  wallets: [['Kas Tunai', 'cash'], ['Rekening Organisasi', 'bank']],
};

export const UMKM = {
  fnb: {
    label: 'Kuliner (F&B)',
    channels: ['Dine-in', 'Take Away', 'GoFood', 'GrabFood', 'ShopeeFood'],
    sessions: ['Pagi', 'Siang', 'Malam'],
    sessionLabel: 'Sesi',
    productLabel: 'Menu',
    productCats: ['Makanan Utama', 'Minuman', 'Lauk & Sampingan', 'Nasi', 'Camilan & Penutup'],
    products: [
      ['Ayam Bakar Madu', 'Makanan Utama', 28000, 13000], ['Soto Betawi', 'Makanan Utama', 30000, 14000],
      ['Rendang Sapi', 'Makanan Utama', 35000, 18000], ['Ikan Asam Padeh', 'Makanan Utama', 32000, 15000],
      ['Nasi Goreng Kampung', 'Makanan Utama', 24000, 10000], ['Es Teh Manis', 'Minuman', 6000, 1500],
      ['Es Kopi Susu Aren', 'Minuman', 18000, 6000], ['Es Jeruk', 'Minuman', 9000, 3000], ['Wedang Jahe', 'Minuman', 10000, 3000],
      ['Tempe Mendoan', 'Lauk & Sampingan', 10000, 3500], ['Sayur Asem', 'Lauk & Sampingan', 9000, 3500],
      ['Nasi Putih', 'Nasi', 6000, 2000], ['Nasi Uduk', 'Nasi', 8000, 3000], ['Pisang Goreng Keju', 'Camilan & Penutup', 15000, 6000],
      ['Es Cendol', 'Camilan & Penutup', 12000, 4500],
    ],
    expense: ['Bahan Baku', 'Gaji Karyawan', 'Sewa Tempat', 'Listrik, Air & Gas', 'Kemasan', 'Komisi Aplikasi', 'Pemasaran', 'Perawatan Alat', 'Lainnya'],
  },
  retail: {
    label: 'Retail & Toko Online',
    channels: ['Toko Offline', 'Shopee', 'Tokopedia', 'TikTok Shop', 'Instagram/WA'],
    sessions: ['Pagi', 'Siang', 'Malam'],
    sessionLabel: 'Waktu',
    productLabel: 'Produk',
    productCats: ['Atasan', 'Bawahan', 'Hijab & Aksesori', 'Kain & Wastra', 'Tas & Dompet'],
    products: [
      ['Kemeja Batik Pria', 'Atasan', 185000, 95000], ['Blus Tenun Wanita', 'Atasan', 165000, 82000], ['Kaos Motif Kawung', 'Atasan', 89000, 42000],
      ['Celana Kulot Linen', 'Bawahan', 135000, 65000], ['Rok Lilit Batik', 'Bawahan', 145000, 70000],
      ['Pashmina Voal', 'Hijab & Aksesori', 65000, 28000], ['Bros Etnik', 'Hijab & Aksesori', 25000, 9000],
      ['Kain Batik Tulis', 'Kain & Wastra', 450000, 260000], ['Kain Tenun Ikat', 'Kain & Wastra', 380000, 220000], ['Selendang Songket', 'Kain & Wastra', 275000, 150000],
      ['Tote Bag Batik', 'Tas & Dompet', 75000, 32000], ['Dompet Anyaman', 'Tas & Dompet', 55000, 22000],
    ],
    expense: ['Pembelian Stok', 'Gaji Karyawan', 'Sewa Toko', 'Ongkos Kirim', 'Biaya Admin Marketplace', 'Iklan & Promosi', 'Kemasan', 'Retur & Refund', 'Lainnya'],
  },
  jasa: {
    label: 'Jasa',
    channels: ['Walk-in', 'Booking WhatsApp', 'Booking Online', 'Langganan/Member'],
    sessions: ['Pagi', 'Siang', 'Sore/Malam'],
    sessionLabel: 'Sesi',
    productLabel: 'Layanan',
    productCats: ['Cuci & Setrika', 'Perawatan', 'Perbaikan', 'Desain & Digital', 'Kelas & Les'],
    products: [
      ['Cuci Kiloan Reguler', 'Cuci & Setrika', 8000, 3000], ['Cuci Express 6 Jam', 'Cuci & Setrika', 15000, 5000], ['Setrika Saja', 'Cuci & Setrika', 6000, 2000],
      ['Potong Rambut', 'Perawatan', 45000, 12000], ['Creambath', 'Perawatan', 85000, 30000],
      ['Servis Ringan Motor', 'Perbaikan', 75000, 35000], ['Ganti Oli', 'Perbaikan', 60000, 42000],
      ['Desain Logo', 'Desain & Digital', 350000, 60000], ['Kelola Media Sosial (bulan)', 'Desain & Digital', 1200000, 350000],
      ['Les Privat 1 Sesi', 'Kelas & Les', 100000, 35000], ['Kelas Grup', 'Kelas & Les', 60000, 20000],
    ],
    expense: ['Bahan & Perlengkapan', 'Gaji/Komisi Staf', 'Sewa Tempat', 'Listrik & Air', 'Perawatan Alat', 'Pemasaran', 'Transportasi', 'Lainnya'],
  },
};

export const MODES = {
  personal: { label: 'Personal', icon: 'user' },
  bendahara: { label: 'Bendahara', icon: 'people' },
  umkm: { label: 'UMKM', icon: 'store' },
};

export const PALETTE = ['#7A2E6E', '#B8933A', '#BA603E', '#7FA35B', '#8C8FD0', '#D48FC3', '#5E7F94', '#C9A86A', '#9B5E4A', '#A7B89A'];

// Kategori untuk buku tertentu (bawaan + buatan pengguna)
export function categoriesFor(book, custom = []) {
  if (!book) return { income: [], expense: [] };
  let income = [], expense = [];
  if (book.mode === 'personal') {
    income = PERSONAL.income.map(n => ({ name: n }));
    expense = PERSONAL.expense.map(([n, k]) => ({ name: n, kind: k }));
  } else if (book.mode === 'bendahara') {
    income = BENDAHARA.income.map(n => ({ name: n }));
    expense = BENDAHARA.expense.map(n => ({ name: n }));
  } else {
    const s = UMKM[book.sector] || UMKM.fnb;
    income = ['Penjualan', 'Pendapatan Lain'].map(n => ({ name: n }));
    expense = s.expense.map(n => ({ name: n }));
  }
  for (const c of custom) {
    const list = c.type === 'income' ? income : expense;
    if (!list.find(x => x.name === c.name)) list.splice(Math.max(0, list.length - 1), 0, { name: c.name, kind: c.kind, custom: true, id: c.id });
  }
  return { income, expense };
}

export const kindOf = (book, category, custom = []) => {
  if (book?.mode !== 'personal') return null;
  const c = custom.find(x => x.name === category);
  if (c?.kind) return c.kind;
  return PERSONAL.expense.find(([n]) => n === category)?.[1] || 'want';
};
