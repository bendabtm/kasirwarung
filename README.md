# Kasir Warung (v1)

Aplikasi kasir web untuk warung sembako dan kelontong. Frontend di Cloudflare Pages, data di Supabase, foto di R2 lewat Worker kecil.

## Isi

- `index.html`, `css/`, `js/`: aplikasi statis, tanpa build step.
- `js/logic.js`: kembalian, hutang, stok, bagi hasil, laci, dan aturan PIN. Murni dan diuji.
- `js/app.js`: kasir, login PIN, menu.
- `js/owner.js`: layar pemilik (ringkasan, stok, pemasok, pengguna), terima barang, tutup laci, tabung.
- `js/foto.js`: kamera, kecilkan ke 400 px, unggah ke Worker.
- `js/db.js`: panggilan Supabase dan antrean offline di IndexedDB.
- `supabase/01-schema.sql`, `supabase/02-lengkap.sql`: tabel, RLS, dan fungsi. Jalankan berurutan.
- `worker/`: Worker foto ke R2 (lihat `worker/README.md`).
- `.github/workflows/keepalive.yml`: ping harian agar Supabase tidak pause.
- `test/`: uji logika. `npm test` (Node 18+).

## Setup

1. Buat proyek Supabase. Di SQL Editor, jalankan `01-schema.sql`, lalu `02-lengkap.sql`.
2. Buat warung dan pemilik. Ganti kode dan PIN, lalu jalankan:

   ```sql
   insert into warung(kode, nama) values ('sumber-rejeki', 'Warung Sumber Rejeki');
   insert into pengguna(warung_id, nama, peran, pin_hash)
   select id, 'Pemilik', 'pemilik', crypt('123456', gen_salt('bf'))
   from warung where kode = 'sumber-rejeki';
   ```

3. Deploy Worker foto (`worker/README.md`).
4. Isi `js/config.js`: URL Supabase, anon key, dan URL Worker.
5. Upload isi folder ke repo GitHub. Di Cloudflare Pages, hubungkan repo (build kosong, output `/`).
6. Di GitHub, tambahkan secret `SUPABASE_URL` dan `SUPABASE_ANON_KEY`.

## Yang sudah ada

- Login PIN pemilik dan pegawai. 5 salah: jeda 5 menit. 5 salah lagi: jeda 10 menit. 5 salah lagi: nonaktif. Login berhasil mereset hitungan.
- Ganti PIN sendiri. Pemilik mereset PIN pegawai dan menambah pengguna.
- Kasir satu layar: grid favorit, cari, scan barcode, tambah barang dan pelanggan, foto saat menambah barang.
- Pembayaran: tunai, QRIS statis (kasir konfirmasi), sebagian menjadi hutang, bayar hutang.
- Kembalian: tunai, ikhlas, simpan saldo, atau ganti barang yang nilainya sama persis.
- Stok dari riwayat, boleh minus, opname dengan alasan wajib, batas minimum.
- Terima barang (milik warung atau titipan pemasok), dan setoran ke pemasok oleh pemilik.
- Tutup laci per pengguna. Selisih tampil ke pemilik; ke pegawai hanya jika pemilik mengizinkan.
- Pinjam dan kembali tabung atau galon per pelanggan.
- PPOB dicatat dengan harga jual dan modal; laba PPOB masuk ringkasan.
- Offline: transaksi disimpan di HP dan dikirim saat online tanpa ganda.
- Ping harian lewat GitHub Actions.

## Keputusan yang diambil sendiri (cek dan ubah jika tidak sesuai)

- Reset PIN saat login berhasil juga mereset tahap jeda, bukan hanya hitungan salah.
- Kembalian "ganti barang" harus tepat sama dengan harga barang pengganti. Selisih lebih tidak didukung.
- Setoran pemasok memakai harga pokok yang tersimpan saat barang terjual.
- Pinjaman tabung dicatat sebagai buku terpisah, tidak memotong stok.
- Akun nonaktif diaktifkan kembali lewat SQL oleh admin: `update pengguna set nonaktif = false where nama = '...';`

## Belum diuji

- SQL belum dijalankan di Postgres sungguhan. Jalankan `02-lengkap.sql` di proyek uji dulu.
- Logika di `js/logic.js` lulus 16 uji. Layar, offline, kamera, dan foto belum diuji di HP.
- Uji manual sebelum dipakai di warung: mode pesawat, dua perangkat bersamaan, pembayaran 34.500 dari 35.000, dan tutup laci setelah beberapa transaksi tunai.

## Catatan keamanan

- Semua tabel tertutup untuk anon. Akses hanya lewat fungsi yang memeriksa token sesi.
- Token sesi disimpan di `sessionStorage`. PIN disimpan sebagai hash bcrypt.
- Total transaksi dan harga dihitung ulang di server.
- Ganti PIN default segera setelah setup.
