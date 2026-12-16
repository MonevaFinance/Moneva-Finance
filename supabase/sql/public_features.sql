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
