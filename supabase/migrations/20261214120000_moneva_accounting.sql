-- Moneva: modul akuntansi (bagan akun buatan pengguna & jurnal manual). Aman dijalankan ulang.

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
drop trigger if exists accounts_touch on public.accounts;
create trigger accounts_touch before update on public.accounts for each row execute function public.moneva_touch();
alter table public.accounts enable row level security;
drop policy if exists "accounts_select" on public.accounts;
create policy "accounts_select" on public.accounts for select using (public.is_book_member(book_id));
drop policy if exists "accounts_insert" on public.accounts;
create policy "accounts_insert" on public.accounts for insert with check (public.can_edit_book(book_id));
drop policy if exists "accounts_update" on public.accounts;
create policy "accounts_update" on public.accounts for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
drop policy if exists "accounts_delete" on public.accounts;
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
drop trigger if exists ledger_touch on public.ledger;
create trigger ledger_touch before update on public.ledger for each row execute function public.moneva_touch();
alter table public.ledger enable row level security;
drop policy if exists "ledger_select" on public.ledger;
create policy "ledger_select" on public.ledger for select using (public.is_book_member(book_id));
drop policy if exists "ledger_insert" on public.ledger;
create policy "ledger_insert" on public.ledger for insert with check (public.can_edit_book(book_id));
drop policy if exists "ledger_update" on public.ledger;
create policy "ledger_update" on public.ledger for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
drop policy if exists "ledger_delete" on public.ledger;
create policy "ledger_delete" on public.ledger for delete using (public.can_edit_book(book_id));
