-- Jalankan SETELAH 01-schema.sql. Melengkapi fitur v1.

-- ---------- kolom tambahan ----------
alter table barang add column if not exists kategori text not null default 'barang'
  check (kategori in ('barang', 'ppob', 'galon', 'lpg', 'kosong'));
alter table barang add column if not exists titipan boolean not null default false;
alter table barang add column if not exists pemasok_id uuid;
alter table transaksi_item add column if not exists harga_pokok int not null default 0;
alter table transaksi add column if not exists kembali_barang_id uuid references barang(id);
alter table transaksi add column if not exists kembali_qty numeric not null default 0;
alter table stok_mov add column if not exists alasan text;
alter table hutang_mov add column if not exists metode text not null default 'tunai';

-- ---------- tabel baru ----------
create table if not exists pemasok (
  id uuid primary key default gen_random_uuid(),
  warung_id uuid not null references warung(id) on delete cascade,
  nama text not null,
  unique (warung_id, nama)
);

do $$ begin
  alter table barang add constraint barang_pemasok_fk foreign key (pemasok_id) references pemasok(id);
exception when duplicate_object then null; end $$;

create table if not exists pengiriman (
  id uuid primary key,                         -- dibuat di klien
  warung_id uuid not null references warung(id) on delete cascade,
  pemasok_id uuid references pemasok(id),
  pengguna_id uuid references pengguna(id),
  dibuat timestamptz default now()
);

create table if not exists pengiriman_item (
  id uuid primary key default gen_random_uuid(),
  pengiriman_id uuid not null references pengiriman(id) on delete cascade,
  barang_id uuid not null references barang(id),
  qty numeric not null check (qty > 0),
  harga_pokok int not null default 0
);

create table if not exists setoran (
  id uuid primary key,
  warung_id uuid not null references warung(id) on delete cascade,
  pemasok_id uuid not null references pemasok(id),
  jumlah int not null check (jumlah > 0),
  pengguna_id uuid references pengguna(id),
  dibuat timestamptz default now()
);

create table if not exists tutup_laci (
  id uuid primary key,
  warung_id uuid not null references warung(id) on delete cascade,
  pengguna_id uuid not null references pengguna(id),
  saldo_awal int not null,
  tunai_masuk int not null,
  tunai_keluar int not null,
  seharusnya int not null,
  hitung int not null,
  selisih int not null,
  alasan text,
  dibuat timestamptz default now()
);

create table if not exists pinjaman_mov (
  id uuid primary key default gen_random_uuid(),
  warung_id uuid not null references warung(id) on delete cascade,
  pelanggan_id uuid not null references pelanggan(id),
  barang_id uuid not null references barang(id),
  qty numeric not null,                        -- + dipinjam, - dikembalikan
  pengguna_id uuid references pengguna(id),
  dibuat timestamptz default now()
);

alter table pemasok enable row level security;
alter table pengiriman enable row level security;
alter table pengiriman_item enable row level security;
alter table setoran enable row level security;
alter table tutup_laci enable row level security;
alter table pinjaman_mov enable row level security;

-- ---------- helper ----------
create or replace function hitung_utang_pemasok(p_pemasok uuid)
returns int language sql stable security definer set search_path = public as $$
  select (
    coalesce((select sum(ti.qty * ti.harga_pokok) from transaksi_item ti
              join barang b on b.id = ti.barang_id where b.pemasok_id = p_pemasok), 0)
    - coalesce((select sum(s.jumlah) from setoran s where s.pemasok_id = p_pemasok), 0)
  )::int;
$$;

create or replace function cek_token(p_token text)
returns boolean language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from ctx_dari_token(p_token));
$$;

create or replace function saya(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record; nm text;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  select p.nama into nm from pengguna p where p.id = c.pengguna_id;
  return jsonb_build_object('nama', nm, 'peran', c.peran);
end $$;

-- ---------- akun ----------
create or replace function ubah_pin(p_token text, p_pin_lama text, p_pin_baru text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare c record; h text;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if p_pin_baru !~ '^[0-9]{4,6}$' then raise exception 'PIN harus 4 sampai 6 angka'; end if;
  select pin_hash into h from pengguna where id = c.pengguna_id;
  if crypt(p_pin_lama, h) <> h then return jsonb_build_object('ok', false, 'pesan', 'PIN lama salah'); end if;
  update pengguna set pin_hash = crypt(p_pin_baru, gen_salt('bf')) where id = c.pengguna_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function daftar_semua_pengguna(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  return coalesce((
    select jsonb_agg(x order by x.peran, x.nama) from (
      select p.id, p.nama, p.peran, p.tampil_selisih, p.nonaktif
      from pengguna p where p.warung_id = c.warung_id
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function tambah_pengguna(p_token text, p_nama text, p_peran text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare c record; r pengguna;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN harus 4 sampai 6 angka'; end if;
  if p_peran not in ('pemilik', 'pegawai') then raise exception 'Peran tidak dikenal'; end if;
  insert into pengguna(warung_id, nama, peran, pin_hash)
  values (c.warung_id, p_nama, p_peran, crypt(p_pin, gen_salt('bf')))
  returning * into r;
  return jsonb_build_object('id', r.id, 'nama', r.nama);
end $$;

create or replace function reset_pin(p_token text, p_pengguna uuid, p_pin_baru text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  if p_pin_baru !~ '^[0-9]{4,6}$' then raise exception 'PIN harus 4 sampai 6 angka'; end if;
  update pengguna set pin_hash = crypt(p_pin_baru, gen_salt('bf')), gagal = 0, tahap = 0, locked_until = null
  where id = p_pengguna and warung_id = c.warung_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function set_tampil_selisih(p_token text, p_pengguna uuid, p_nilai boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  update pengguna set tampil_selisih = p_nilai where id = p_pengguna and warung_id = c.warung_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- barang, foto, pemasok ----------
create or replace function ambil_barang(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  -- Stok dan harga pokok sengaja tidak dikirim ke pegawai.
  return coalesce((
    select jsonb_agg(x order by x.nama) from (
      select b.id, b.nama, b.barcode, b.satuan, b.curah, b.harga_jual, b.foto_url, b.favorit, b.kategori
      from barang b where b.warung_id = c.warung_id
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function tambah_barang(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; r barang;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if coalesce((p_data->>'harga_jual')::int, 0) <= 0 then raise exception 'Harga harus lebih dari 0'; end if;
  insert into barang(warung_id, nama, barcode, satuan, curah, harga_jual, favorit, kategori)
  values (
    c.warung_id,
    p_data->>'nama',
    nullif(p_data->>'barcode', ''),
    coalesce(p_data->>'satuan', 'pcs'),
    coalesce((p_data->>'curah')::boolean, false),
    (p_data->>'harga_jual')::int,
    (select count(*) from barang where warung_id = c.warung_id and favorit) < 8,
    coalesce(p_data->>'kategori', 'barang')
  )
  returning * into r;
  return jsonb_build_object('id', r.id, 'nama', r.nama, 'barcode', r.barcode, 'satuan', r.satuan,
    'curah', r.curah, 'harga_jual', r.harga_jual, 'foto_url', r.foto_url, 'favorit', r.favorit,
    'kategori', r.kategori);
end $$;

create or replace function set_foto(p_token text, p_barang uuid, p_url text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  update barang set foto_url = p_url where id = p_barang and warung_id = c.warung_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function set_stok_min(p_token text, p_barang uuid, p_min numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  update barang set stok_min = p_min where id = p_barang and warung_id = c.warung_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function daftar_pemasok(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  return coalesce((
    select jsonb_agg(x order by x.nama) from (
      select p.id, p.nama from pemasok p where p.warung_id = c.warung_id
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function utang_pemasok_semua(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  return coalesce((
    select jsonb_agg(x order by x.nama) from (
      select p.id, p.nama, hitung_utang_pemasok(p.id) as utang
      from pemasok p where p.warung_id = c.warung_id
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function tambah_pemasok(p_token text, p_nama text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; r pemasok;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  insert into pemasok(warung_id, nama) values (c.warung_id, p_nama) returning * into r;
  return jsonb_build_object('id', r.id, 'nama', r.nama);
end $$;

-- Terima barang: restok milik warung (pemasok null) atau titipan dari pemasok.
create or replace function catat_pengiriman(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c record;
  tid uuid := (p_data->>'id')::uuid;
  pm uuid := nullif(p_data->>'pemasok_id', '')::uuid;
  n int;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if pm is not null and not exists (select 1 from pemasok where id = pm and warung_id = c.warung_id) then
    raise exception 'Pemasok tidak dikenal';
  end if;

  insert into pengiriman(id, warung_id, pemasok_id, pengguna_id)
  values (tid, c.warung_id, pm, c.pengguna_id)
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', true, 'duplikat', true); end if;

  insert into pengiriman_item(pengiriman_id, barang_id, qty, harga_pokok)
  select tid, i.barang_id, i.qty, i.harga_pokok
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric, harga_pokok int)
  join barang b on b.id = i.barang_id and b.warung_id = c.warung_id;

  update barang b set harga_pokok = i.harga_pokok, pemasok_id = pm, titipan = (pm is not null)
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric, harga_pokok int)
  where b.id = i.barang_id and b.warung_id = c.warung_id;

  insert into stok_mov(warung_id, barang_id, qty, sebab, pengguna_id, ref_id)
  select c.warung_id, i.barang_id, i.qty, 'restok', c.pengguna_id, tid
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric, harga_pokok int)
  join barang b on b.id = i.barang_id and b.warung_id = c.warung_id;

  return jsonb_build_object('ok', true);
end $$;

create or replace function catat_setoran(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; pm uuid := (p_data->>'pemasok_id')::uuid; jml int := (p_data->>'jumlah')::int;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  if jml is null or jml <= 0 then raise exception 'Jumlah setoran tidak valid'; end if;
  if not exists (select 1 from pemasok where id = pm and warung_id = c.warung_id) then
    raise exception 'Pemasok tidak dikenal';
  end if;
  insert into setoran(id, warung_id, pemasok_id, jumlah, pengguna_id)
  values ((p_data->>'id')::uuid, c.warung_id, pm, jml, c.pengguna_id)
  on conflict (id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- stok ----------
create or replace function stok_ringkas(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  return coalesce((
    select jsonb_agg(x order by x.nama) from (
      select b.id, b.nama, b.satuan, b.kategori, b.stok_min,
             coalesce((select sum(m.qty) from stok_mov m where m.barang_id = b.id), 0) as stok
      from barang b where b.warung_id = c.warung_id
    ) x
  ), '[]'::jsonb);
end $$;

-- Opname: sistem menyesuaikan stok ke jumlah fisik. Alasan wajib.
create or replace function opname(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c record;
  bid uuid := (p_data->>'barang_id')::uuid;
  hit numeric := (p_data->>'hitung')::numeric;
  alasan text := nullif(trim(p_data->>'alasan'), '');
  cur numeric;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  if alasan is null then raise exception 'Alasan wajib diisi'; end if;
  if not exists (select 1 from barang where id = bid and warung_id = c.warung_id) then
    raise exception 'Barang tidak dikenal';
  end if;
  select coalesce(sum(qty), 0) into cur from stok_mov where barang_id = bid;
  if hit - cur <> 0 then
    insert into stok_mov(warung_id, barang_id, qty, sebab, pengguna_id, alasan)
    values (c.warung_id, bid, hit - cur, 'opname', c.pengguna_id, alasan);
  end if;
  return jsonb_build_object('ok', true, 'selisih', hit - cur);
end $$;

-- ---------- pelanggan, hutang, tabung ----------
create or replace function bayar_hutang(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; pel uuid := (p_data->>'pelanggan_id')::uuid; jml int := (p_data->>'jumlah')::int;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if jml is null or jml <= 0 then raise exception 'Jumlah tidak valid'; end if;
  if not exists (select 1 from pelanggan where id = pel and warung_id = c.warung_id) then
    raise exception 'Pelanggan tidak dikenal';
  end if;
  insert into hutang_mov(id, warung_id, pelanggan_id, jumlah, sebab, pengguna_id, metode)
  values ((p_data->>'id')::uuid, c.warung_id, pel, -jml, 'bayar hutang', c.pengguna_id,
          coalesce(p_data->>'metode', 'tunai'))
  on conflict (id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function catat_tabung(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; pel uuid := (p_data->>'pelanggan_id')::uuid;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if not exists (select 1 from pelanggan where id = pel and warung_id = c.warung_id) then
    raise exception 'Pelanggan tidak dikenal';
  end if;
  insert into pinjaman_mov(id, warung_id, pelanggan_id, barang_id, qty, pengguna_id)
  values ((p_data->>'id')::uuid, c.warung_id, pel, (p_data->>'barang_id')::uuid,
          (p_data->>'qty')::numeric, c.pengguna_id)
  on conflict (id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function pinjaman_pelanggan(p_token text, p_pelanggan uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  return coalesce((
    select jsonb_agg(x order by x.nama) from (
      select m.barang_id, b.nama, sum(m.qty) as qty
      from pinjaman_mov m join barang b on b.id = m.barang_id
      where m.pelanggan_id = p_pelanggan and m.warung_id = c.warung_id
      group by m.barang_id, b.nama
      having sum(m.qty) > 0
    ) x
  ), '[]'::jsonb);
end $$;

-- ---------- kasir: transaksi (versi lengkap) ----------
create or replace function simpan_transaksi(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c record;
  tid uuid := (p_data->>'id')::uuid;
  bayar int := coalesce((p_data->>'bayar')::int, -1);
  pel uuid := nullif(p_data->>'pelanggan_id', '')::uuid;
  jenis text := nullif(p_data->>'jenis_kembalian', '');
  kb uuid := nullif(p_data->>'kembali_barang_id', '')::uuid;
  kq numeric := coalesce((p_data->>'kembali_qty')::numeric, 1);
  total int;
  sisa int;
  kemb int;
  nilai_kb int;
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

  if kemb > 0 and jenis = 'barang' then
    if kb is null then raise exception 'Pilih barang pengganti kembalian'; end if;
    select round(b.harga_jual * kq)::int into nilai_kb
    from barang b where b.id = kb and b.warung_id = c.warung_id;
    if nilai_kb is distinct from kemb then
      raise exception 'Nilai barang pengganti harus sama dengan kembalian';
    end if;
  end if;

  insert into transaksi(id, warung_id, pengguna_id, pelanggan_id, total, bayar, metode,
                        kembalian, jenis_kembalian, sisa_hutang, kembali_barang_id, kembali_qty)
  values (tid, c.warung_id, c.pengguna_id, pel, total, bayar,
          coalesce(p_data->>'metode', 'tunai'), kemb,
          case when kemb > 0 then jenis end, sisa,
          case when kemb > 0 and jenis = 'barang' then kb end,
          case when kemb > 0 and jenis = 'barang' then kq else 0 end)
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', true, 'duplikat', true); end if;

  insert into transaksi_item(transaksi_id, barang_id, qty, harga, harga_pokok)
  select tid, i.barang_id, i.qty, b.harga_jual, b.harga_pokok
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric)
  join barang b on b.id = i.barang_id and b.warung_id = c.warung_id;

  insert into stok_mov(warung_id, barang_id, qty, sebab, pengguna_id, ref_id)
  select c.warung_id, i.barang_id, -i.qty, 'jual', c.pengguna_id, tid
  from jsonb_to_recordset(p_data->'items') as i(barang_id uuid, qty numeric)
  join barang b on b.id = i.barang_id and b.warung_id = c.warung_id;

  if kemb > 0 and jenis = 'barang' then
    insert into stok_mov(warung_id, barang_id, qty, sebab, pengguna_id, ref_id)
    values (c.warung_id, kb, -kq, 'kembalian_barang', c.pengguna_id, tid);
  end if;

  if sisa > 0 then
    insert into hutang_mov(warung_id, pelanggan_id, jumlah, sebab, ref_id, pengguna_id, metode)
    values (c.warung_id, pel, sisa, 'belum lunas', tid, c.pengguna_id, 'tunai');
  end if;
  if kemb > 0 and jenis = 'saldo' then
    insert into hutang_mov(warung_id, pelanggan_id, jumlah, sebab, ref_id, pengguna_id, metode)
    values (c.warung_id, pel, -kemb, 'kembalian jadi saldo', tid, c.pengguna_id, 'tunai');
  end if;

  return jsonb_build_object('ok', true, 'total', total, 'sisa', sisa, 'kembalian', kemb);
end $$;

-- ---------- laci ----------
-- Tutup laci: seharusnya = modal/saldo awal + tunai masuk - tunai keluar sejak tutup terakhir.
create or replace function tutup_laci(p_token text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c record;
  tid uuid := (p_data->>'id')::uuid;
  hit int := (p_data->>'hitung')::int;
  prev_hitung int;
  mulai timestamptz;
  awal int;
  masuk int;
  keluar int;
  sh int;
  sel int;
  tampil boolean;
  n int;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if hit is null or hit < 0 then raise exception 'Jumlah uang tidak valid'; end if;

  select t.hitung, t.dibuat into prev_hitung, mulai
  from tutup_laci t where t.pengguna_id = c.pengguna_id
  order by t.dibuat desc limit 1;
  if not found then
    prev_hitung := coalesce((p_data->>'modal')::int, 0);
    mulai := '-infinity'::timestamptz;
  end if;
  awal := prev_hitung;

  select coalesce(sum(bayar), 0)::int into masuk from transaksi
  where pengguna_id = c.pengguna_id and metode = 'tunai' and dibuat > mulai;
  select coalesce(sum(-jumlah), 0)::int into keluar from hutang_mov
  where pengguna_id = c.pengguna_id and sebab = 'bayar hutang' and metode = 'tunai' and dibuat > mulai;
  masuk := masuk + keluar;
  select coalesce(sum(kembalian), 0)::int into keluar from transaksi
  where pengguna_id = c.pengguna_id and metode = 'tunai' and jenis_kembalian = 'tunai' and dibuat > mulai;

  sh := awal + masuk - keluar;
  sel := hit - sh;

  insert into tutup_laci(id, warung_id, pengguna_id, saldo_awal, tunai_masuk, tunai_keluar,
                         seharusnya, hitung, selisih, alasan)
  values (tid, c.warung_id, c.pengguna_id, awal, masuk, keluar, sh, hit, sel, nullif(p_data->>'alasan', ''))
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('ok', true, 'duplikat', true, 'selisih', null); end if;

  select p.tampil_selisih into tampil from pengguna p where p.id = c.pengguna_id;
  -- Pegawai hanya melihat selisih jika pemilik mengizinkan. Pemilik selalu melihat.
  if c.peran = 'pemilik' or coalesce(tampil, false) then
    return jsonb_build_object('ok', true, 'hitung', hit, 'seharusnya', sh, 'selisih', sel);
  end if;
  return jsonb_build_object('ok', true, 'selisih', null);
end $$;

-- ---------- ringkasan pemilik ----------
create or replace function ringkasan_harian(p_token text, p_tgl date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record; awal timestamptz; akhir timestamptz;
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if c.peran <> 'pemilik' then raise exception 'Hanya pemilik'; end if;
  awal := (p_tgl::timestamp) at time zone 'Asia/Jakarta';
  akhir := awal + interval '1 day';
  return jsonb_build_object(
    'total_jual', (select coalesce(sum(t.total), 0)::int from transaksi t
                   where t.warung_id = c.warung_id and t.dibuat >= awal and t.dibuat < akhir),
    'tunai', (select coalesce(sum(t.bayar), 0)::int from transaksi t
              where t.warung_id = c.warung_id and t.metode = 'tunai' and t.dibuat >= awal and t.dibuat < akhir),
    'qris', (select coalesce(sum(t.bayar), 0)::int from transaksi t
             where t.warung_id = c.warung_id and t.metode = 'qris' and t.dibuat >= awal and t.dibuat < akhir),
    'ikhlas', (select coalesce(sum(t.kembalian), 0)::int from transaksi t
               where t.warung_id = c.warung_id and t.jenis_kembalian = 'ikhlas' and t.dibuat >= awal and t.dibuat < akhir),
    'laba_ppob', (select coalesce(sum((ti.harga - ti.harga_pokok) * ti.qty), 0)::int
                  from transaksi_item ti join transaksi t on t.id = ti.transaksi_id
                  join barang b on b.id = ti.barang_id
                  where t.warung_id = c.warung_id and b.kategori = 'ppob'
                    and t.dibuat >= awal and t.dibuat < akhir),
    'laba_titipan', (select coalesce(sum((ti.harga - ti.harga_pokok) * ti.qty), 0)::int
                     from transaksi_item ti join transaksi t on t.id = ti.transaksi_id
                     join barang b on b.id = ti.barang_id
                     where t.warung_id = c.warung_id and b.titipan
                       and t.dibuat >= awal and t.dibuat < akhir),
    'hutang_total', (select coalesce(sum(h.jumlah), 0)::int from hutang_mov h where h.warung_id = c.warung_id),
    'laci', coalesce((
      select jsonb_agg(x order by x.nama) from (
        select p.nama, tl.hitung, tl.selisih
        from tutup_laci tl join pengguna p on p.id = tl.pengguna_id
        where tl.warung_id = c.warung_id and tl.dibuat >= awal and tl.dibuat < akhir
      ) x
    ), '[]'::jsonb)
  );
end $$;

-- ---------- ping harian (GitHub Actions) ----------
create or replace function ping()
returns text language sql security definer set search_path = public as $$
  select 'ok'::text;
$$;

-- ---------- hak eksekusi ----------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
grant execute on function
  daftar_pengguna(text), masuk(text, uuid, text), ambil_barang(text), ambil_pelanggan(text),
  tambah_barang(text, jsonb), tambah_pelanggan(text, text, text), simpan_transaksi(text, jsonb),
  cek_token(text), saya(text), ubah_pin(text, text, text), daftar_semua_pengguna(text),
  tambah_pengguna(text, text, text, text), reset_pin(text, uuid, text),
  set_tampil_selisih(text, uuid, boolean), set_foto(text, uuid, text), set_stok_min(text, uuid, numeric),
  daftar_pemasok(text), utang_pemasok_semua(text), tambah_pemasok(text, text),
  catat_pengiriman(text, jsonb), catat_setoran(text, jsonb), stok_ringkas(text), opname(text, jsonb),
  bayar_hutang(text, jsonb), catat_tabung(text, jsonb), pinjaman_pelanggan(text, uuid),
  tutup_laci(text, jsonb), ringkasan_harian(text, date), ping()
to anon;
