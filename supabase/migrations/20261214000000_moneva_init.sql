-- =====================================================================
-- Moneva · skema database Supabase
-- DIBUAT OTOMATIS oleh scripts/gen-sql.mjs dari js/schema.js. Jangan ubah manual.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- updated_at ----------
create or replace function public.moneva_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- buku (ruang keuangan) & anggota ----------
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  mode text not null check (mode in ('personal','bendahara','umkm')),
  sector text check (sector is null or sector in ('fnb','retail','jasa')),
  currency text not null default 'IDR',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger books_touch before update on public.books for each row execute function public.moneva_touch();

create table if not exists public.book_members (
  book_id uuid not null references public.books(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('owner','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (book_id, user_id)
);
create index if not exists book_members_user_idx on public.book_members(user_id);

create or replace function public.is_book_member(p_book uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.book_members m where m.book_id = p_book and m.user_id = auth.uid());
$$;
create or replace function public.can_edit_book(p_book uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.book_members m where m.book_id = p_book and m.user_id = auth.uid() and m.role in ('owner','editor'));
$$;

-- pemilik otomatis menjadi anggota berperan 'owner'
create or replace function public.books_add_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.book_members(book_id, user_id, role) values (new.id, new.owner_id, 'owner') on conflict do nothing;
  return new;
end $$;
create trigger books_owner_member after insert on public.books for each row execute function public.books_add_owner();

alter table public.books enable row level security;
alter table public.book_members enable row level security;
create policy "books_select" on public.books for select using (owner_id = auth.uid() or public.is_book_member(id));
create policy "books_insert" on public.books for insert with check (owner_id = auth.uid());
create policy "books_update" on public.books for update using (public.can_edit_book(id)) with check (public.can_edit_book(id));
create policy "books_delete" on public.books for delete using (owner_id = auth.uid());
create policy "members_select" on public.book_members for select using (public.is_book_member(book_id));
create policy "members_delete" on public.book_members for delete using (
  user_id = auth.uid() or exists (select 1 from public.books b where b.id = book_id and b.owner_id = auth.uid())
);

-- undang anggota lewat email (hanya pemilik buku)
create or replace function public.invite_member(p_book uuid, p_email text, p_role text default 'editor') returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid;
begin
  if not exists (select 1 from public.books where id = p_book and owner_id = auth.uid()) then
    raise exception 'Hanya pemilik buku yang dapat mengundang anggota';
  end if;
  if p_role not in ('editor','viewer') then raise exception 'Peran tidak valid'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'Email belum terdaftar di Moneva. Minta anggota mendaftar dulu.'; end if;
  insert into public.book_members(book_id, user_id, role) values (p_book, v_user, p_role)
    on conflict (book_id, user_id) do update set role = excluded.role;
  return v_user;
end $$;

create or replace function public.book_members_list(p_book uuid) returns table(user_id uuid, email text, role text)
language sql stable security definer set search_path = public, auth as $$
  select m.user_id, u.email::text, m.role from public.book_members m join auth.users u on u.id = m.user_id
  where m.book_id = p_book and public.is_book_member(p_book) order by m.created_at;
$$;

-- fungsi hanya untuk pengguna yang sudah masuk; fungsi trigger tidak bisa dipanggil lewat API
revoke execute on function public.is_book_member(uuid) from public, anon;
revoke execute on function public.can_edit_book(uuid) from public, anon;
revoke execute on function public.invite_member(uuid, text, text) from public, anon;
revoke execute on function public.book_members_list(uuid) from public, anon;
revoke execute on function public.books_add_owner() from public, anon, authenticated;
grant execute on function public.is_book_member(uuid) to authenticated;
grant execute on function public.can_edit_book(uuid) to authenticated;
grant execute on function public.invite_member(uuid, text, text) to authenticated;
grant execute on function public.book_members_list(uuid) to authenticated;

-- ---------- wallets ----------
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  name text not null,
  kind text,
  opening numeric default 0,
  color text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wallets_book_idx on public.wallets(book_id);
create trigger wallets_touch before update on public.wallets for each row execute function public.moneva_touch();
alter table public.wallets enable row level security;
create policy "wallets_select" on public.wallets for select using (public.is_book_member(book_id));
create policy "wallets_insert" on public.wallets for insert with check (public.can_edit_book(book_id));
create policy "wallets_update" on public.wallets for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "wallets_delete" on public.wallets for delete using (public.can_edit_book(book_id));

-- ---------- pockets ----------
create table if not exists public.pockets (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  name text not null,
  budget numeric default 0,
  color text,
  icon text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pockets_book_idx on public.pockets(book_id);
create trigger pockets_touch before update on public.pockets for each row execute function public.moneva_touch();
alter table public.pockets enable row level security;
create policy "pockets_select" on public.pockets for select using (public.is_book_member(book_id));
create policy "pockets_insert" on public.pockets for insert with check (public.can_edit_book(book_id));
create policy "pockets_update" on public.pockets for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "pockets_delete" on public.pockets for delete using (public.can_edit_book(book_id));

-- ---------- categories ----------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  name text not null,
  type text,
  kind text,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists categories_book_idx on public.categories(book_id);
create trigger categories_touch before update on public.categories for each row execute function public.moneva_touch();
alter table public.categories enable row level security;
create policy "categories_select" on public.categories for select using (public.is_book_member(book_id));
create policy "categories_insert" on public.categories for insert with check (public.can_edit_book(book_id));
create policy "categories_update" on public.categories for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "categories_delete" on public.categories for delete using (public.can_edit_book(book_id));

-- ---------- products ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  name text not null,
  category text,
  price numeric default 0,
  cost numeric default 0,
  track_stock boolean not null default false,
  stock numeric default 0,
  min_stock numeric default 0,
  unit text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_book_idx on public.products(book_id);
create trigger products_touch before update on public.products for each row execute function public.moneva_touch();
alter table public.products enable row level security;
create policy "products_select" on public.products for select using (public.is_book_member(book_id));
create policy "products_insert" on public.products for insert with check (public.can_edit_book(book_id));
create policy "products_update" on public.products for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "products_delete" on public.products for delete using (public.can_edit_book(book_id));

-- ---------- transactions ----------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  date timestamptz default now() not null,
  type text not null,
  amount numeric default 0 not null,
  wallet_id uuid,
  to_wallet_id uuid,
  pocket_id uuid,
  goal_id uuid,
  category text,
  kind text,
  note text,
  merchant text,
  items jsonb default '[]'::jsonb,
  source text,
  channel text,
  method text,
  division text,
  customer text,
  ref_no text,
  receipt text,
  link text,
  period text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists transactions_book_idx on public.transactions(book_id);
create trigger transactions_touch before update on public.transactions for each row execute function public.moneva_touch();
alter table public.transactions enable row level security;
create policy "transactions_select" on public.transactions for select using (public.is_book_member(book_id));
create policy "transactions_insert" on public.transactions for insert with check (public.can_edit_book(book_id));
create policy "transactions_update" on public.transactions for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "transactions_delete" on public.transactions for delete using (public.can_edit_book(book_id));

-- ---------- journals ----------
create table if not exists public.journals (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  date timestamptz default now(),
  mood integer,
  tags jsonb default '[]'::jsonb,
  content text,
  ai_reflection text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists journals_book_idx on public.journals(book_id);
create trigger journals_touch before update on public.journals for each row execute function public.moneva_touch();
alter table public.journals enable row level security;
create policy "journals_select" on public.journals for select using (public.is_book_member(book_id));
create policy "journals_insert" on public.journals for insert with check (public.can_edit_book(book_id));
create policy "journals_update" on public.journals for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "journals_delete" on public.journals for delete using (public.can_edit_book(book_id));

-- ---------- wishes ----------
create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  name text,
  price numeric,
  reason text,
  wait_until timestamptz,
  status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wishes_book_idx on public.wishes(book_id);
create trigger wishes_touch before update on public.wishes for each row execute function public.moneva_touch();
alter table public.wishes enable row level security;
create policy "wishes_select" on public.wishes for select using (public.is_book_member(book_id));
create policy "wishes_insert" on public.wishes for insert with check (public.can_edit_book(book_id));
create policy "wishes_update" on public.wishes for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "wishes_delete" on public.wishes for delete using (public.can_edit_book(book_id));

-- ---------- goals ----------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  name text not null,
  target numeric default 0,
  deadline date,
  icon text,
  color text,
  remind text,
  remind_day integer,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goals_book_idx on public.goals(book_id);
create trigger goals_touch before update on public.goals for each row execute function public.moneva_touch();
alter table public.goals enable row level security;
create policy "goals_select" on public.goals for select using (public.is_book_member(book_id));
create policy "goals_insert" on public.goals for insert with check (public.can_edit_book(book_id));
create policy "goals_update" on public.goals for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "goals_delete" on public.goals for delete using (public.can_edit_book(book_id));

-- ---------- bills ----------
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  title text not null,
  amount numeric,
  due_date date,
  repeat text default 'none',
  kind text,
  counterpart text,
  remind_days integer default 3,
  paid jsonb default '[]'::jsonb,
  wallet_id uuid,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bills_book_idx on public.bills(book_id);
create trigger bills_touch before update on public.bills for each row execute function public.moneva_touch();
alter table public.bills enable row level security;
create policy "bills_select" on public.bills for select using (public.is_book_member(book_id));
create policy "bills_insert" on public.bills for insert with check (public.can_edit_book(book_id));
create policy "bills_update" on public.bills for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "bills_delete" on public.bills for delete using (public.can_edit_book(book_id));

-- ---------- splits ----------
create table if not exists public.splits (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  date timestamptz default now(),
  title text,
  people jsonb,
  items jsonb,
  tax_pct numeric,
  service_pct numeric,
  discount numeric,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists splits_book_idx on public.splits(book_id);
create trigger splits_touch before update on public.splits for each row execute function public.moneva_touch();
alter table public.splits enable row level security;
create policy "splits_select" on public.splits for select using (public.is_book_member(book_id));
create policy "splits_insert" on public.splits for insert with check (public.can_edit_book(book_id));
create policy "splits_update" on public.splits for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "splits_delete" on public.splits for delete using (public.can_edit_book(book_id));

-- ---------- accounts ----------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  code text,
  name text,
  type text,
  restricted boolean not null default false,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists accounts_book_idx on public.accounts(book_id);
create trigger accounts_touch before update on public.accounts for each row execute function public.moneva_touch();
alter table public.accounts enable row level security;
create policy "accounts_select" on public.accounts for select using (public.is_book_member(book_id));
create policy "accounts_insert" on public.accounts for insert with check (public.can_edit_book(book_id));
create policy "accounts_update" on public.accounts for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "accounts_delete" on public.accounts for delete using (public.can_edit_book(book_id));

-- ---------- ledger ----------
create table if not exists public.ledger (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  date timestamptz,
  ref_no text,
  memo text,
  kind text,
  template text,
  lines jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ledger_book_idx on public.ledger(book_id);
create trigger ledger_touch before update on public.ledger for each row execute function public.moneva_touch();
alter table public.ledger enable row level security;
create policy "ledger_select" on public.ledger for select using (public.is_book_member(book_id));
create policy "ledger_insert" on public.ledger for insert with check (public.can_edit_book(book_id));
create policy "ledger_update" on public.ledger for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "ledger_delete" on public.ledger for delete using (public.can_edit_book(book_id));

-- ---------- members ----------
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  name text,
  phone text,
  dues numeric,
  since text,
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists members_book_idx on public.members(book_id);
create trigger members_touch before update on public.members for each row execute function public.moneva_touch();
alter table public.members enable row level security;
create policy "members_select" on public.members for select using (public.is_book_member(book_id));
create policy "members_insert" on public.members for insert with check (public.can_edit_book(book_id));
create policy "members_update" on public.members for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "members_delete" on public.members for delete using (public.can_edit_book(book_id));

-- ---------- reimbursements ----------
create table if not exists public.reimbursements (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  date timestamptz default now(),
  name text,
  phone text,
  amount numeric,
  note text,
  division text,
  photo text,
  status text default 'pending',
  review_note text,
  category text,
  tx_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reimbursements_book_idx on public.reimbursements(book_id);
create trigger reimbursements_touch before update on public.reimbursements for each row execute function public.moneva_touch();
alter table public.reimbursements enable row level security;
create policy "reimbursements_select" on public.reimbursements for select using (public.is_book_member(book_id));
create policy "reimbursements_insert" on public.reimbursements for insert with check (public.can_edit_book(book_id));
create policy "reimbursements_update" on public.reimbursements for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "reimbursements_delete" on public.reimbursements for delete using (public.can_edit_book(book_id));

-- ---------- credits ----------
create table if not exists public.credits (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  date timestamptz default now(),
  customer text,
  phone text,
  amount numeric,
  due_date date,
  note text,
  tx_id uuid,
  status text default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists credits_book_idx on public.credits(book_id);
create trigger credits_touch before update on public.credits for each row execute function public.moneva_touch();
alter table public.credits enable row level security;
create policy "credits_select" on public.credits for select using (public.is_book_member(book_id));
create policy "credits_insert" on public.credits for insert with check (public.can_edit_book(book_id));
create policy "credits_update" on public.credits for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "credits_delete" on public.credits for delete using (public.can_edit_book(book_id));

-- ---------- public_links ----------
create table if not exists public.public_links (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  kind text,
  token text default encode(gen_random_bytes(16), 'hex'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists public_links_book_idx on public.public_links(book_id);
create trigger public_links_touch before update on public.public_links for each row execute function public.moneva_touch();
alter table public.public_links enable row level security;
create policy "public_links_select" on public.public_links for select using (public.is_book_member(book_id));
create policy "public_links_insert" on public.public_links for insert with check (public.can_edit_book(book_id));
create policy "public_links_update" on public.public_links for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "public_links_delete" on public.public_links for delete using (public.can_edit_book(book_id));

-- ---------- budgets ----------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  category text not null,
  amount numeric default 0,
  period text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists budgets_book_idx on public.budgets(book_id);
create trigger budgets_touch before update on public.budgets for each row execute function public.moneva_touch();
alter table public.budgets enable row level security;
create policy "budgets_select" on public.budgets for select using (public.is_book_member(book_id));
create policy "budgets_insert" on public.budgets for insert with check (public.can_edit_book(book_id));
create policy "budgets_update" on public.budgets for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "budgets_delete" on public.budgets for delete using (public.can_edit_book(book_id));

create index if not exists transactions_book_date_idx on public.transactions(book_id, date desc);

-- ---------- penyimpanan foto struk (privat) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create or replace function public.receipt_book(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(p_name, '/', 1)::uuid else null end;
$$;
create policy "receipts_select" on storage.objects for select to authenticated using (bucket_id = 'receipts' and public.is_book_member(public.receipt_book(name)));
create policy "receipts_insert" on storage.objects for insert to authenticated with check (bucket_id = 'receipts' and public.can_edit_book(public.receipt_book(name)));
create policy "receipts_update" on storage.objects for update to authenticated using (bucket_id = 'receipts' and public.can_edit_book(public.receipt_book(name)));
create policy "receipts_delete" on storage.objects for delete to authenticated using (bucket_id = 'receipts' and public.can_edit_book(public.receipt_book(name)));

-- ---------- link publik: transparansi kas & formulir reimburse ----------
-- Siapa pun yang memegang token aktif boleh membaca laporan ringkas / mengirim pengajuan.
-- Semua akses publik lewat fungsi SECURITY DEFINER di bawah, tidak ada akses tabel langsung untuk anon.
create unique index if not exists public_links_token_idx on public.public_links(token);

create or replace function public.link_book(p_token text, p_kind text) returns uuid
language sql stable security definer set search_path = '' as $$
  select l.book_id from public.public_links l where l.token = p_token and l.kind = p_kind and l.active limit 1;
$$;
-- buku pemilik token (aktif atau tidak), untuk akses foto lama
create or replace function public.token_book(p_token text) returns uuid
language sql stable security definer set search_path = '' as $$
  select l.book_id from public.public_links l where l.token = p_token limit 1;
$$;

-- dipakai kebijakan unggah foto: token reimburse yang masih aktif
create or replace function public.reimburse_token_ok(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.public_links l where l.token = p_token and l.kind = 'reimburse' and l.active);
$$;

-- laporan transparansi kas (baca-saja)
create or replace function public.public_cash_report(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_book uuid; v jsonb;
begin
  v_book := public.link_book(p_token, 'transparency');
  if v_book is null then return null; end if;
  select jsonb_build_object(
    'book', (select jsonb_build_object('name', b.name, 'mode', b.mode, 'org_name', b.settings->>'org_name', 'event', b.settings->>'event', 'period', b.settings->>'period', 'ketua', b.settings->>'ketua', 'bendahara', b.settings->>'bendahara') from public.books b where b.id = v_book),
    'opening', coalesce((select sum(w.opening) from public.wallets w where w.book_id = v_book and coalesce(w.kind, '') <> 'receivable'), 0),
    'income', coalesce((select sum(t.amount) from public.transactions t where t.book_id = v_book and t.type = 'income'), 0),
    'expense', coalesce((select sum(t.amount) from public.transactions t where t.book_id = v_book and t.type = 'expense'), 0),
    'by_category', coalesce((select jsonb_agg(jsonb_build_object('type', x.type, 'category', x.category, 'total', x.total) order by x.total desc) from (
        select t.type, coalesce(t.category, 'Lainnya') as category, sum(t.amount) as total from public.transactions t
        where t.book_id = v_book and t.type in ('income', 'expense') group by 1, 2) x), '[]'::jsonb),
    'by_division', coalesce((select jsonb_agg(jsonb_build_object('division', x.division, 'total', x.total) order by x.total desc) from (
        select coalesce(nullif(t.division, ''), 'Umum') as division, sum(t.amount) as total from public.transactions t
        where t.book_id = v_book and t.type = 'expense' group by 1) x), '[]'::jsonb),
    'transactions', coalesce((select jsonb_agg(jsonb_build_object('date', x.date, 'type', x.type, 'amount', x.amount, 'category', x.category, 'division', x.division, 'note', x.note, 'ref_no', x.ref_no) order by x.date desc) from (
        select t.date, t.type, t.amount, t.category, t.division, coalesce(nullif(t.note, ''), t.merchant) as note, t.ref_no from public.transactions t
        where t.book_id = v_book and t.type in ('income', 'expense') order by t.date desc limit 500) x), '[]'::jsonb),
    'updated_at', (select max(t.updated_at) from public.transactions t where t.book_id = v_book)
  ) into v;
  return v;
end $$;

-- info formulir reimburse
create or replace function public.reimburse_form_info(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', b.name, 'org_name', b.settings->>'org_name', 'event', b.settings->>'event', 'divisions', coalesce(b.settings->'divisions', '[]'::jsonb))
  from public.books b where b.id = public.link_book(p_token, 'reimburse');
$$;

-- kirim pengajuan reimburse
create or replace function public.submit_reimbursement(p_token text, p_name text, p_phone text, p_amount numeric, p_note text, p_division text, p_date date, p_photo text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_book uuid; v_id uuid;
begin
  v_book := public.link_book(p_token, 'reimburse');
  if v_book is null then raise exception 'Link pengajuan tidak aktif'; end if;
  if coalesce(length(trim(p_name)), 0) < 2 or length(p_name) > 80 then raise exception 'Nama tidak valid'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000000 then raise exception 'Nominal tidak valid'; end if;
  if length(coalesce(p_note, '')) > 500 or length(coalesce(p_phone, '')) > 30 or length(coalesce(p_division, '')) > 80 then raise exception 'Isian terlalu panjang'; end if;
  if p_photo is not null and split_part(p_photo, '/', 1) <> p_token then raise exception 'Foto tidak valid'; end if;
  if (select count(*) from public.reimbursements r where r.book_id = v_book and r.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Terlalu banyak pengajuan. Coba lagi nanti.';
  end if;
  insert into public.reimbursements(book_id, date, name, phone, amount, note, division, photo, status)
  values (v_book, coalesce(p_date, current_date)::timestamptz, trim(p_name), nullif(trim(p_phone), ''), p_amount, nullif(trim(p_note), ''), nullif(trim(p_division), ''), p_photo, 'pending')
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.link_book(text, text) from public, anon, authenticated;
revoke execute on function public.token_book(text) from public;
revoke execute on function public.reimburse_token_ok(text) from public;
grant execute on function public.reimburse_token_ok(text) to anon, authenticated;
revoke execute on function public.token_book(text) from anon;
grant execute on function public.token_book(text) to authenticated;
grant execute on function public.public_cash_report(text) to anon, authenticated;
grant execute on function public.reimburse_form_info(text) to anon, authenticated;
grant execute on function public.submit_reimbursement(text, text, text, numeric, text, text, date, text) to anon, authenticated;

-- foto nota reimburse: diunggah publik ke folder <token>/, dibaca anggota buku
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reimburse', 'reimburse', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists "reimburse_insert" on storage.objects;
create policy "reimburse_insert" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'reimburse' and public.reimburse_token_ok(split_part(name, '/', 1)));
drop policy if exists "reimburse_select" on storage.objects;
create policy "reimburse_select" on storage.objects for select to authenticated
  using (bucket_id = 'reimburse' and public.is_book_member(public.token_book(split_part(name, '/', 1))));
drop policy if exists "reimburse_delete" on storage.objects;
create policy "reimburse_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'reimburse' and public.can_edit_book(public.token_book(split_part(name, '/', 1))));
