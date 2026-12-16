// Membuat supabase/migrations/20261214000000_moneva_init.sql dari js/schema.js
// sehingga struktur tabel di database selalu sama dengan yang dipakai aplikasi.
// Jalankan: node scripts/gen-sql.mjs
import fs from 'node:fs';
import path from 'node:path';
import { TABLES, BOOK_TABLES } from '../js/schema.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPE = { uuid: 'uuid', text: 'text', num: 'numeric', int: 'integer', bool: 'boolean', date: 'date', ts: 'timestamptz', json: 'jsonb' };
const DEFAULTS = {
  'transactions.date': 'now()', 'transactions.amount': '0', 'transactions.items': "'[]'::jsonb", 'transactions.created_by': 'auth.uid()',
  'journals.date': 'now()', 'journals.tags': "'[]'::jsonb", 'splits.date': 'now()', 'bills.paid': "'[]'::jsonb", 'bills.repeat': "'none'", 'bills.remind_days': '3',
  'wallets.opening': '0', 'products.stock': '0', 'products.min_stock': '0', 'members.active': 'true', 'reimbursements.status': "'pending'", 'reimbursements.date': 'now()', 'credits.status': "'open'", 'credits.date': 'now()', 'public_links.token': "encode(gen_random_bytes(16), 'hex')", 'public_links.active': 'true', 'pockets.budget': '0', 'products.price': '0', 'products.cost': '0', 'goals.target': '0', 'budgets.amount': '0',
};
const NOT_NULL = { 'transactions.type': 1, 'transactions.amount': 1, 'transactions.date': 1, 'wallets.name': 1, 'pockets.name': 1, 'categories.name': 1, 'products.name': 1, 'goals.name': 1, 'bills.title': 1, 'budgets.category': 1 };
const col = (t, c, ty) => {
  let s = `  ${c} ${TYPE[ty]}`;
  if (ty === 'bool') s += ` not null default ${DEFAULTS[`${t}.${c}`] || 'false'}`;
  else if (DEFAULTS[`${t}.${c}`]) s += ` default ${DEFAULTS[`${t}.${c}`]}`;
  if (NOT_NULL[`${t}.${c}`]) s += ' not null';
  return s;
};

let sql = `-- =====================================================================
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
`;

for (const t of BOOK_TABLES) {
  const cols = Object.entries(TABLES[t]).filter(([c]) => c !== 'book_id').map(([c, ty]) => col(t, c, ty));
  sql += `
-- ---------- ${t} ----------
create table if not exists public.${t} (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
${cols.join(',\n')},
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ${t}_book_idx on public.${t}(book_id);
create trigger ${t}_touch before update on public.${t} for each row execute function public.moneva_touch();
alter table public.${t} enable row level security;
create policy "${t}_select" on public.${t} for select using (public.is_book_member(book_id));
create policy "${t}_insert" on public.${t} for insert with check (public.can_edit_book(book_id));
create policy "${t}_update" on public.${t} for update using (public.can_edit_book(book_id)) with check (public.can_edit_book(book_id));
create policy "${t}_delete" on public.${t} for delete using (public.can_edit_book(book_id));
`;
}

sql += `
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
`;

sql += '\n' + fs.readFileSync(path.join(root, 'supabase/sql/public_features.sql'), 'utf8');

const out = path.join(root, 'supabase/migrations/20261214000000_moneva_init.sql');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, sql);
console.log('Tulis', path.relative(root, out), `(${BOOK_TABLES.length + 2} tabel)`);
