// Moneva — satu sumber kebenaran untuk struktur data.
// Dipakai oleh penyimpanan lokal, adapter Supabase, dan scripts/gen-sql.mjs
// (yang membuat file migrasi SQL dari definisi ini, jadi keduanya selalu cocok).
//
// Tipe: uuid, text, num (numeric), int, bool, date, ts (timestamptz), json (jsonb)

export const TABLES = {
  books: {
    // Satu "buku" = satu ruang keuangan: pribadi, organisasi/kepanitiaan, atau usaha.
    owner_id: 'uuid',
    name: 'text',
    mode: 'text',          // personal | bendahara | umkm
    sector: 'text',        // umkm: fnb | retail | jasa ; lainnya: null
    currency: 'text',
    settings: 'json',      // org_name, event, period, ketua, bendahara, monthly_income, wants_limit, dll.
  },
  wallets: {
    book_id: 'uuid',
    name: 'text',
    kind: 'text',          // cash | ewallet | bank | emergency | other | receivable (piutang kasbon, UMKM)
    opening: 'num',
    color: 'text',
    archived: 'bool',
  },
  pockets: {
    // Pos alokasi / amplop: uang jajan, tabungan, beli buku, dll. (bisa ditambah sendiri)
    book_id: 'uuid',
    name: 'text',
    budget: 'num',         // alokasi per bulan
    color: 'text',
    icon: 'text',
    archived: 'bool',
  },
  categories: {
    book_id: 'uuid',
    name: 'text',
    type: 'text',          // income | expense
    kind: 'text',          // need | want | saving | null
    color: 'text',
  },
  products: {
    // Katalog UMKM: menu / produk / layanan
    book_id: 'uuid',
    name: 'text',
    category: 'text',
    price: 'num',
    cost: 'num',           // HPP per unit
    track_stock: 'bool',   // pantau stok barang ini
    stock: 'num',          // stok saat ini
    min_stock: 'num',      // safety stock: batas peringatan restock
    unit: 'text',          // pcs, porsi, kg, ...
    archived: 'bool',
  },
  transactions: {
    book_id: 'uuid',
    date: 'ts',
    type: 'text',          // income | expense | transfer
    amount: 'num',
    wallet_id: 'uuid',
    to_wallet_id: 'uuid',
    pocket_id: 'uuid',
    goal_id: 'uuid',
    category: 'text',
    kind: 'text',          // need | want | saving (personal)
    note: 'text',
    merchant: 'text',
    items: 'json',         // [{name, qty, price, cost, category}]
    source: 'text',        // manual | ocr | voice | split | pos
    channel: 'text',       // UMKM: channel penjualan ; bendahara: sumber dana
    method: 'text',        // metode bayar
    division: 'text',      // bendahara: bidang/divisi ; UMKM: sesi/shift
    customer: 'text',
    ref_no: 'text',        // no. bukti (BKM/BKK)
    receipt: 'text',       // path storage (cloud) atau data URL kecil (lokal)
    link: 'text',          // tautan: member:<id> (iuran), credit:<id> (kasbon), reimb:<id> (reimburse)
    period: 'text',        // iuran: 'YYYY-MM'
    created_by: 'uuid',
  },
  journals: {
    book_id: 'uuid',
    date: 'ts',
    mood: 'int',           // 1 (berat) … 5 (lega)
    tags: 'json',
    content: 'text',
    ai_reflection: 'text',
  },
  wishes: {
    book_id: 'uuid',
    name: 'text',
    price: 'num',
    reason: 'text',
    wait_until: 'ts',      // jeda pikir (cooling-off)
    status: 'text',        // waiting | bought | skipped | goal
  },
  goals: {
    book_id: 'uuid',
    name: 'text',
    target: 'num',
    deadline: 'date',
    icon: 'text',
    color: 'text',
    remind: 'text',        // none | weekly | monthly
    remind_day: 'int',
    done: 'bool',
  },
  bills: {
    book_id: 'uuid',
    title: 'text',
    amount: 'num',
    due_date: 'date',
    repeat: 'text',        // none | weekly | monthly | yearly
    kind: 'text',          // bill | installment | debt | receivable
    counterpart: 'text',
    remind_days: 'int',
    paid: 'json',          // daftar tanggal jatuh tempo yang sudah dibayar ["2026-12-05", ...]
    wallet_id: 'uuid',
    note: 'text',
  },
  splits: {
    book_id: 'uuid',
    date: 'ts',
    title: 'text',
    people: 'json',
    items: 'json',
    tax_pct: 'num',
    service_pct: 'num',
    discount: 'num',
    result: 'json',
  },
  accounts: {
    // Akun buatan pengguna (akun kas & kategori dibuat otomatis oleh aplikasi)
    book_id: 'uuid',
    code: 'text',
    name: 'text',
    type: 'text',          // asset | contra | liability | equity | drawing | revenue | expense
    restricted: 'bool',    // nirlaba: pendapatan/aset neto dengan pembatasan
    archived: 'bool',
  },
  ledger: {
    // Jurnal manual: jurnal umum non-kas & jurnal penyesuaian
    book_id: 'uuid',
    date: 'ts',
    ref_no: 'text',
    memo: 'text',
    kind: 'text',          // umum | penyesuaian
    template: 'text',      // jenis template penyesuaian (opsional)
    lines: 'json',         // [{acc, debit, credit}]
  },
  members: {
    // Bendahara: anggota yang membayar iuran/uang kas bulanan
    book_id: 'uuid',
    name: 'text',
    phone: 'text',
    dues: 'num',           // nominal khusus; kosong = nominal iuran buku
    since: 'text',         // mulai ditagih 'YYYY-MM'
    active: 'bool',
    note: 'text',
  },
  reimbursements: {
    // Bendahara: pengajuan penggantian dana dari anggota (lewat link formulir)
    book_id: 'uuid',
    date: 'ts',
    name: 'text',
    phone: 'text',
    amount: 'num',
    note: 'text',
    division: 'text',
    photo: 'text',         // path di bucket 'reimburse'
    status: 'text',        // pending | approved | rejected
    review_note: 'text',
    category: 'text',
    tx_id: 'uuid',
  },
  credits: {
    // UMKM: kasbon pelanggan (penjualan dicatat ke dompet piutang, pelunasan = transfer)
    book_id: 'uuid',
    date: 'ts',
    customer: 'text',
    phone: 'text',
    amount: 'num',
    due_date: 'date',
    note: 'text',
    tx_id: 'uuid',
    status: 'text',        // open | paid
  },
  public_links: {
    // Link publik: transparansi kas (baca-saja) & formulir reimburse
    book_id: 'uuid',
    kind: 'text',          // transparency | reimburse
    token: 'text',
    active: 'bool',
  },
  budgets: {
    // Bendahara: RAB per akun ; Personal: batas per kategori
    book_id: 'uuid',
    category: 'text',
    amount: 'num',
    period: 'text',        // 'event' atau 'YYYY-MM'
  },
};

export const BOOK_TABLES = Object.keys(TABLES).filter(t => t !== 'books');
