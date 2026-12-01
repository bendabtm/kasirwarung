-- Jalankan di Supabase > SQL Editor, sekali.
create extension if not exists pgcrypto;

create table if not exists warung (
  id uuid primary key default gen_random_uuid(),
  kode text unique not null,
  nama text not null,
  qris_url text,
  created_at timestamptz default now()
);

create table if not exists pengguna (
  id uuid primary key default gen_random_uuid(),
  warung_id uuid not null references warung(id) on delete cascade,
  nama text not null,
  peran text not null check (peran in ('pemilik', 'pegawai')),
  pin_hash text not null,
  gagal int not null default 0,
  tahap int not null default 0,
  locked_until timestamptz,
  nonaktif boolean not null default false,
  tampil_selisih boolean not null default false
);

create table if not exists sesi (
  token_hash text primary key,
  pengguna_id uuid not null references pengguna(id) on delete cascade,
  dibuat timestamptz not null default now()
);

create table if not exists barang (
  id uuid primary key default gen_random_uuid(),
  warung_id uuid not null references warung(id) on delete cascade,
  nama text not null,
  barcode text,
  satuan text not null default 'pcs',
  curah boolean not null default false,
  harga_jual int not null check (harga_jual > 0),
  harga_pokok int not null default 0,
  foto_url text,
  stok_min numeric not null default 0,
  favorit boolean not null default false,
  created_at timestamptz default now(),
  unique (warung_id, barcode)
);

create table if not exists pelanggan (
  id uuid primary key default gen_random_uuid(),
  warung_id uuid not null references warung(id) on delete cascade,
  nama text not null,
  hp text
);

create table if not exists transaksi (
  id uuid primary key,                       -- dibuat di klien, mencegah duplikat
  warung_id uuid not null references warung(id) on delete cascade,
  pengguna_id uuid references pengguna(id),  -- laci: pelayan transaksi
  pelanggan_id uuid references pelanggan(id),
  total int not null,
  bayar int not null,
  metode text not null default 'tunai' check (metode in ('tunai', 'qris')),
  kembalian int not null default 0,
  jenis_kembalian text check (jenis_kembalian in ('tunai', 'barang', 'ikhlas', 'saldo')),
  sisa_hutang int not null default 0,
  dibuat timestamptz default now()
);

create table if not exists transaksi_item (
  id uuid primary key default gen_random_uuid(),
  transaksi_id uuid not null references transaksi(id) on delete cascade,
  barang_id uuid not null references barang(id),
  qty numeric not null check (qty > 0),
  harga int not null
);

-- Riwayat stok: saldo dihitung dari sini, tidak pernah ditimpa.
create table if not exists stok_mov (
  id uuid primary key default gen_random_uuid(),
  warung_id uuid not null references warung(id) on delete cascade,
  barang_id uuid not null references barang(id),
  qty numeric not null,
  sebab text not null,
  pengguna_id uuid references pengguna(id),
  ref_id uuid,
  dibuat timestamptz default now()
);

-- Buku besar pelanggan: positif = hutang, negatif = saldo.
create table if not exists hutang_mov (
  id uuid primary key default gen_random_uuid(),
  warung_id uuid not null references warung(id) on delete cascade,
  pelanggan_id uuid not null references pelanggan(id),
  jumlah int not null,
  sebab text not null,
  ref_id uuid,
  pengguna_id uuid references pengguna(id),
  dibuat timestamptz default now()
);

-- Semua tabel tertutup untuk anon. Akses hanya lewat fungsi di bawah.
alter table warung enable row level security;
alter table pengguna enable row level security;
alter table sesi enable row level security;
alter table barang enable row level security;
alter table pelanggan enable row level security;
alter table transaksi enable row level security;
alter table transaksi_item enable row level security;
alter table stok_mov enable row level security;
alter table hutang_mov enable row level security;

-- ---------- helper ----------
create or replace function ctx_dari_token(p_token text)
returns table(warung_id uuid, pengguna_id uuid, peran text)
language sql stable security definer set search_path = public, extensions as $$
  select p.warung_id, p.id, p.peran
  from sesi s join pengguna p on p.id = s.pengguna_id
  where s.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and s.dibuat > now() - interval '30 days'
    and p.nonaktif = false;
$$;

-- ---------- masuk ----------
-- Daftar nama untuk layar pilih orang. Tanpa PIN dan tanpa data stok.
create or replace function daftar_pengguna(p_kode text)
returns table(id uuid, nama text, peran text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nama, p.peran
  from pengguna p join warung w on w.id = p.warung_id
  where w.kode = p_kode and p.nonaktif = false
  order by p.peran, p.nama;
$$;

-- Aturan PIN: 5 salah -> jeda 5 menit; 5 salah lagi -> jeda 10 menit;
-- 5 salah lagi -> nonaktif. Login berhasil mereset hitungan.
create or replace function masuk(p_kode text, p_pengguna uuid, p_pin text)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  u record;
  n int;
  tok text;
begin
  select p.* into u
  from pengguna p join warung w on w.id = p.warung_id
  where w.kode = p_kode and p.id = p_pengguna;
  if not found then
    return jsonb_build_object('ok', false, 'pesan', 'Akun tidak ditemukan');
  end if;
  if u.nonaktif then
    return jsonb_build_object('ok', false, 'pesan', 'Akun nonaktif. Hubungi admin.');
  end if;
  if u.locked_until is not null and u.locked_until > now() then
    return jsonb_build_object('ok', false, 'pesan', 'Terkunci sementara. Coba lagi nanti.');
  end if;

  if crypt(p_pin, u.pin_hash) = u.pin_hash then
    update pengguna set gagal = 0, tahap = 0, locked_until = null where id = u.id;
    tok := encode(gen_random_bytes(24), 'hex');
    insert into sesi(token_hash, pengguna_id)
      values (encode(digest(tok, 'sha256'), 'hex'), u.id);
    return jsonb_build_object('ok', true, 'token', tok);
  end if;

  update pengguna set gagal = gagal + 1 where id = u.id returning gagal into n;
  if n >= 5 then
    if u.tahap = 0 then
      update pengguna set gagal = 0, tahap = 1, locked_until = now() + interval '5 minutes' where id = u.id;
    elsif u.tahap = 1 then
      update pengguna set gagal = 0, tahap = 2, locked_until = now() + interval '10 minutes' where id = u.id;
    else
      update pengguna set gagal = 0, nonaktif = true where id = u.id;
    end if;
  end if;
  return jsonb_build_object('ok', false, 'pesan', 'PIN salah');
end $$;

-- ---------- data kasir ----------
create or replace function ambil_barang(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  -- Stok sengaja tidak dikirim: pegawai tidak melihat stok.
  return coalesce((
    select jsonb_agg(x order by x.nama) from (
      select b.id, b.nama, b.barcode, b.satuan, b.curah, b.harga_jual, b.foto_url, b.favorit
      from barang b where b.warung_id = c.warung_id
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function ambil_pelanggan(p_token text)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  return coalesce((
    select jsonb_agg(x order by x.nama) from (
      select p.id, p.nama, p.hp,
             coalesce((select sum(h.jumlah) from hutang_mov h where h.pelanggan_id = p.id), 0)::int as hutang
      from pelanggan p where p.warung_id = c.warung_id
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function tambah_barang(p_token text, p_data jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c record; r barang;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if coalesce((p_data->>'harga_jual')::int, 0) <= 0 then raise exception 'Harga harus lebih dari 0'; end if;
  insert into barang(warung_id, nama, barcode, satuan, curah, harga_jual, favorit)
  values (
    c.warung_id,
    p_data->>'nama',
    nullif(p_data->>'barcode', ''),
    coalesce(p_data->>'satuan', 'pcs'),
    coalesce((p_data->>'curah')::boolean, false),
    (p_data->>'harga_jual')::int,
    (select count(*) from barang where warung_id = c.warung_id and favorit) < 8
  )
  returning * into r;
  return jsonb_build_object('id', r.id, 'nama', r.nama, 'barcode', r.barcode, 'satuan', r.satuan,
    'curah', r.curah, 'harga_jual', r.harga_jual, 'foto_url', r.foto_url, 'favorit', r.favorit);
end $$;

create or replace function tambah_pelanggan(p_token text, p_nama text, p_hp text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c record; r pelanggan;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  insert into pelanggan(warung_id, nama, hp) values (c.warung_id, p_nama, p_hp) returning * into r;
  return jsonb_build_object('id', r.id, 'nama', r.nama, 'hp', r.hp);
end $$;

-- ---------- transaksi ----------
-- Total dihitung ulang di server dari harga_jual barang, bukan dari klien.
-- Retry aman: id transaksi yang sama diabaikan.
create or replace function simpan_transaksi(p_token text, p_data jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c record;
  tid uuid := (p_data->>'id')::uuid;
  bayar int := coalesce((p_data->>'bayar')::int, -1);
  pel uuid := nullif(p_data->>'pelanggan_id', '')::uuid;
  jenis text := nullif(p_data->>'jenis_kembalian', '');
  total int;
  sisa int;
  kemb int;
  n int;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if bayar < 0 then raise exception 'Uang diterima tidak valid'; end if;

  select coalesce(sum(round(i.qty * b.harga_jual)), 0)::int into total
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric)
  join barang b on b.id = i.barang_id and b.warung_id = c.warung_id;

  if total <= 0 then raise exception 'Keranjang kosong atau barang tidak dikenal'; end if;

  sisa := greatest(total - bayar, 0);
  kemb := greatest(bayar - total, 0);

  if kemb > 0 and jenis is null then raise exception 'Pilih cara kembalian'; end if;
  if kemb > 0 and jenis not in ('tunai', 'barang', 'ikhlas', 'saldo') then
    raise exception 'Cara kembalian tidak dikenal';
  end if;
  if sisa > 0 and pel is null then raise exception 'Pembayaran kurang, pilih pelanggan untuk hutang'; end if;
  if kemb > 0 and jenis = 'saldo' and pel is null then raise exception 'Saldo hanya untuk pelanggan'; end if;

  insert into transaksi(id, warung_id, pengguna_id, pelanggan_id, total, bayar, metode,
                        kembalian, jenis_kembalian, sisa_hutang)
  values (tid, c.warung_id, c.pengguna_id, pel, total, bayar,
          coalesce(p_data->>'metode', 'tunai'), kemb, case when kemb > 0 then jenis end, sisa)
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  if n = 0 then
    return jsonb_build_object('ok', true, 'duplikat', true);
  end if;

  insert into transaksi_item(transaksi_id, barang_id, qty, harga)
  select tid, i.barang_id, i.qty, b.harga_jual
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric)
  join barang b on b.id = i.barang_id and b.warung_id = c.warung_id;

  insert into stok_mov(warung_id, barang_id, qty, sebab, pengguna_id, ref_id)
  select c.warung_id, i.barang_id, -i.qty, 'jual', c.pengguna_id, tid
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric)
  join barang b on b.id = i.barang_id and b.warung_id = c.warung_id;

  if sisa > 0 then
    insert into hutang_mov(warung_id, pelanggan_id, jumlah, sebab, ref_id, pengguna_id)
    values (c.warung_id, pel, sisa, 'belum lunas', tid, c.pengguna_id);
  end if;
  if kemb > 0 and jenis = 'saldo' then
    insert into hutang_mov(warung_id, pelanggan_id, jumlah, sebab, ref_id, pengguna_id)
    values (c.warung_id, pel, -kemb, 'kembalian jadi saldo', tid, c.pengguna_id);
  end if;

  return jsonb_build_object('ok', true, 'total', total, 'sisa', sisa, 'kembalian', kemb);
end $$;

-- ---------- ping harian (GitHub Actions) ----------
create or replace function ping()
returns text
language sql security definer set search_path = public as $$
  select 'ok'::text;
$$;

-- ---------- hak eksekusi ----------
revoke all on all tables in schema public from anon, authenticated;
grant execute on function daftar_pengguna(text) to anon;
grant execute on function masuk(text, uuid, text) to anon;
grant execute on function ambil_barang(text) to anon;
grant execute on function ambil_pelanggan(text) to anon;
grant execute on function tambah_barang(text, jsonb) to anon;
grant execute on function tambah_pelanggan(text, text, text) to anon;
grant execute on function simpan_transaksi(text, jsonb) to anon;
grant execute on function ping() to anon;
