# Rencana pengujian

## 1. Tujuan
Memastikan aturan bisnis benar, data tidak hilang atau ganda, akses sesuai peran, dan alur dapat dipakai pengguna tanpa bantuan.

## 2. Lingkup
- Logika murni (`js/logic.js`).
- Fungsi SQL dan RLS.
- Alur frontend di browser desktop dan HP.
- Worker foto.
- Antrean offline dan sinkron.
- Keepalive.
- Uji lapangan di warung percobaan.

Di luar lingkup: uji beban, uji keamanan penetrasi, dan uji pembaca layar penuh.

## 3. Level pengujian
| Level | Alat | Kapan dijalankan |
|---|---|---|
| Unit | `node --test` | Setiap perubahan `logic.js` |
| SQL | Editor SQL Supabase, skrip uji manual | Setiap perubahan file SQL |
| Integrasi | Browser dengan proyek uji | Sebelum deploy |
| Manual (fungsional) | Checklist di bagian 6 | Sebelum rilis dan setelah perubahan besar |
| Lapangan | Warung percobaan | Sebelum pengguna sungguhan |

## 4. Uji unit (otomatis)
Berkas: `test/logic.test.mjs` (12 uji) dan `test/lengkap.test.mjs` (4 uji). Total 16 uji, semua lulus.

| ID | Yang diuji | Ekspektasi |
|---|---|---|
| U1 | Curah 1,25 × 14.000 | 17.500 |
| U2 | 0,3 × 10.001 | 3.000 |
| U3 | 2 × 4.500 + 0,5 × 14.000 | 16.000 |
| U4 | Bayar pas 34.500 | Lunas, kembalian 0 |
| U5 | Bayar 35.000 untuk 34.500, ikhlas | Kembalian 500, jenis ikhlas |
| U6 | Bayar 50.000, cara tidak dipilih | Error |
| U7 | Bayar 20.000 untuk 34.500 | Sebagian, sisa 14.500 |
| U8 | Buku besar 14.500 + 5.000 − 2.000 | 17.500 |
| U9 | Stok 5 − 1,25 − 0,25 − 4 | −0,5 (minus diizinkan) |
| U10 | Laba (2.000 − 1.700) × 10 | 3.000 |
| U11 | PIN 5 salah | Status jeda, kunci 5 menit |
| U12 | Setelah kunci, 5 salah lagi | Jeda 10 menit |
| U13 | Setelah jeda kedua, 5 salah lagi | Nonaktif |
| U14 | Salah 3 kali lalu benar | Hitungan reset ke 0 |
| U15 | PIN 4 sampai 6 angka | Validasi benar |
| U16 | Seharusnya, selisih, stok minus, stok rendah | Sesuai contoh |

Tambahan yang belum ada dan perlu dibuat:
- [ ] Uji `hitungPembayaran` untuk bayar 0 dan total 0.
- [ ] Uji `cobaPin` untuk `nonaktif` yang tetap terkunci setelah waktu berlalu (tidak boleh aktif sendiri).
- [ ] Uji `stokAkhir` dengan ribuan mutasi untuk memastikan pembulatan tidak melenceng.

## 5. Uji SQL
Dijalankan di proyek uji setelah 01 dan 02. Setiap uji dicatat hasilnya.

| ID | Skenario | Langkah | Ekspektasi |
|---|---|---|---|
| S1 | Jalankan 01 dan 02 | Editor SQL | Tidak ada error |
| S2 | Akses tabel langsung | `select * from barang` dengan anon key | Ditolak atau kosong |
| S3 | Masuk dengan PIN benar | `masuk(...)` | `ok: true`, ada token |
| S4 | Masuk dengan PIN salah lima kali | `masuk` lima kali | Pesan jeda di kali kelima |
| S5 | Simpan transaksi tunai | `simpan_transaksi` 34.500 untuk bayar 35.000 | Kembalian 500, stok berkurang |
| S6 | Simpan ulang ID yang sama | Panggil dua kali | Respons kedua `duplikat: true`, tidak ada baris ganda |
| S7 | Total dihitung server | Kirim `total` palsu dari klien | Server mengabaikan, total dari harga barang |
| S8 | Kembalian barang nilai tidak sama | Pilih barang 1.000 untuk kembalian 500 | Error |
| S9 | Kembalian barang sama | Pilih barang 500 untuk kembalian 500 | Berhasil, stok barang berkurang 1 |
| S10 | Sebagian tanpa pelanggan | Bayar kurang tanpa `pelanggan_id` | Error |
| S11 | Saldo tanpa pelanggan | Kembalian saldo tanpa pelanggan | Error |
| S12 | Bayar hutang | Bayar 10.000 dari hutang 14.500 | Hutang 4.500 |
| S13 | Tutup laci pertama dengan modal | Modal 100.000, tunai 35.000 masuk, kembalian tunai 500 | Seharusnya 134.500 |
| S14 | Tutup laci pegawai tanpa izin | Pegawai tutup | Respons `selisih: null` |
| S15 | Tutup laci pemilik | Pemilik tutup | Respons berisi seharusnya dan selisih |
| S16 | Opname tanpa alasan | Alasan kosong | Error |
| S17 | Opname dengan alasan | Hitung 10, sistem 12 | Penyesuaian −2 |
| S18 | Pegawai memanggil `stok_ringkas` | Token pegawai | Error "Hanya pemilik" |
| S19 | Pegawai memanggil `ringkasan_harian` | Token pegawai | Error |
| S20 | Titipan | Terima dari pemasok, lalu jual | Utang pemasok = harga pokok terjual |
| S21 | Setoran | Setor sebagian | Utang berkurang |
| S22 | Pinjam dan kembali tabung | Pinjam 2, kembali 1 | `pinjaman_pelanggan` menunjukkan 1 |
| S23 | Ganti PIN dengan PIN lama salah | `ubah_pin` | `ok: false` |
| S24 | Reset PIN pegawai oleh pegawai | Token pegawai | Error |
| S25 | Ping | `ping()` | `"ok"` |
| S26 | Sesi kedaluwarsa | Ubah `dibuat` sesi ke 31 hari lalu | Token ditolak |

## 6. Uji manual fungsional
Setiap butir dijalankan di HP Android dan browser desktop. Hasil diisi: Lulus, Gagal, atau Tidak dapat diuji.

### 6.1 Masuk
- [ ] Kode warung salah menampilkan "Warung tidak ditemukan".
- [ ] Pilih nama, PIN benar, masuk ke kasir.
- [ ] PIN salah lima kali menampilkan jeda 5 menit.
- [ ] Setelah refresh, sesi tetap aktif.
- [ ] Keluar kembali ke kode warung.

### 6.2 Kasir
- [ ] Grid menampilkan maksimal 8 favorit.
- [ ] Ketuk kotak menambah satu unit.
- [ ] Cari "gul" menampilkan gula.
- [ ] Barang curah meminta jumlah, 1,25 diterima sebagai pecahan.
- [ ] Hapus baris di keranjang memperbarui total.
- [ ] Uang diterima 34.500 untuk total 35.000 menampilkan kembalian 500.
- [ ] Pilih Ikhlas, lalu simpan. Pesan tersimpan tampil dan keranjang kosong.

### 6.3 Pembayaran dan hutang
- [ ] Bayar 20.000 untuk 34.500 tanpa pelanggan: simpan ditolak dengan pesan.
- [ ] Pilih pelanggan, simpan. Hutang pelanggan bertambah 14.500.
- [ ] Bayar hutang 10.000 tunai. Hutang berkurang.
- [ ] Tambah pelanggan baru dari kasir.

### 6.4 Kembalian
- [ ] Ganti barang: hanya barang seharga kembalian yang tampil.
- [ ] Simpan saldo tanpa pelanggan: tombol nonaktif.

### 6.5 Barang
- [ ] Tambah barang baru dengan nama, harga, satuan.
- [ ] Scan barcode dengan kamera (jika didukung). Barcode baru meminta nama dan harga.
- [ ] Ketik barcode manual (fallback) menambah barang yang sudah ada.
- [ ] Foto: ambil foto, unggah, ikon berganti foto di grid.
- [ ] Foto dibatalkan tidak menggagalkan penyimpanan barang.

### 6.6 Offline
- [ ] Matikan jaringan. Simpan transaksi. Status menampilkan "Tersimpan di HP".
- [ ] Status menampilkan "Belum terkirim: 1" dan "Offline".
- [ ] Nyalakan jaringan. Status kembali "Online" dan transaksi terkirim sekali.
- [ ] Refresh saat offline tidak menghilangkan antrean.
- [ ] Cek di Supabase: hanya satu baris untuk transaksi tersebut.

### 6.7 Laci
- [ ] Tutup laci dengan jumlah pas: tanpa selisih.
- [ ] Tutup laci dengan kurang 500: selisih −500 tampil ke pemilik.
- [ ] Pegawai tanpa izin tidak melihat selisih.
- [ ] Pegawai dengan izin melihat selisih.

### 6.8 Pemilik
- [ ] Ringkasan menampilkan angka sesuai transaksi hari ini.
- [ ] Stok minus tampil di daftar dan ringkasan.
- [ ] Opname dengan alasan memperbarui stok.
- [ ] Tambah pemasok, terima barang titipan, lihat utang pemasok.
- [ ] Setor ke pemasok, utang berkurang.
- [ ] Tambah pengguna pegawai dengan PIN awal.
- [ ] Reset PIN pegawai, lalu masuk dengan PIN baru.
- [ ] Pegawai tidak melihat tombol Pemilik.

### 6.9 Tabung
- [ ] Pinjam 2 galon, daftar "Masih dipinjam" menunjukkan 2.
- [ ] Kembali 1, daftar menunjukkan 1.

### 6.10 Tampilan
- [ ] Layar 360 px: tidak ada teks terpotong, tombol bisa diketuk.
- [ ] Layar 1440 px: panel belanja tetap terlihat saat digulir.
- [ ] Gerak dikurangi di pengaturan sistem: tidak ada animasi.
- [ ] Navigasi keyboard: fokus terlihat di semua tombol.

## 7. Uji Worker dan R2
- [ ] PUT dengan token valid dan file JPG kecil: 200, URL bisa dibuka di browser.
- [ ] PUT tanpa header Authorization: 401.
- [ ] PUT dengan token salah: 401.
- [ ] PUT dengan nama file `.png`: 400.
- [ ] PUT dengan body lebih dari 300 KB: 413.
- [ ] GET `/` di domain Worker: 404.
- [ ] Preflight OPTIONS dari origin Pages: menerima CORS.

## 8. Uji keepalive
- [ ] Workflow `keepalive` terdaftar di tab Actions.
- [ ] Jalankan manual dengan `workflow_dispatch`: hijau.
- [ ] Secret salah: workflow merah, dan pesan error muncul di log.

## 9. Uji lapangan (warung percobaan)
Durasi minimal tiga hari dengan transaksi sungguhan.

| Metrik | Cara ukur | Target |
|---|---|---|
| Transaksi tercatat | Bandingkan catatan manual dengan aplikasi | 100% |
| Transaksi ganda | Cek baris duplikat di Supabase | 0 |
| Transaksi hilang | Cek antrean dan catatan manual | 0 |
| Selisih laci yang disebabkan aplikasi | Telusuri setiap selisih | 0 |
| Waktu transaksi tunai sederhana | Stopwatch sejak buka kasir sampai simpan | Di bawah 15 detik |
| Pegawai menyelesaikan tanpa bantuan | Catat bantuan yang diminta | Tanpa bantuan untuk transaksi sederhana |
| Kesalahan tampilan | Catatan pengguna | Semua dicatat, prioritas dinilai |

## 10. Kriteria lulus rilis
- Semua uji unit lulus.
- Semua uji SQL S1 sampai S26 lulus, atau kegagalannya dicatat dan diterima pemilik.
- Semua butir manual di bagian 6 lulus, kecuali yang ditandai tidak dapat diuji dengan alasan.
- Uji Worker lulus.
- Keepalive hijau sekali.
- Tidak ada bug kritis yang terbuka: transaksi hilang, ganda, atau selisih yang disebabkan aplikasi.

## 11. Bug dan prioritas
| Prioritas | Definisi | Tindakan |
|---|---|---|
| P0 | Transaksi hilang atau ganda, data bocor | Hentikan penggunaan, perbaiki sebelum lanjut |
| P1 | Alur utama tidak bisa diselesaikan | Perbaiki sebelum rilis |
| P2 | Selisih atau angka salah di laporan | Perbaiki sebelum rilis |
| P3 | Tampilan atau teks kurang tepat | Perbaiki di iterasi berikutnya |

Setiap bug dicatat dengan langkah reproduksi, perangkat, browser, dan hasil yang diharapkan.

## 12. Data uji
- Proyek Supabase uji terpisah.
- Warung uji: kode `uji-warung`, PIN pemilik `123456`, pegawai `654321`.
- Barang contoh: beras (curah, kg), gula (curah), rokok, permen, galon, PPOB pulsa.
- Pelanggan contoh: dua pelanggan dengan hutang dan saldo.
- Data uji dihapus sebelum produksi.

## 13. Perangkat uji
| Perangkat | Browser | Keterangan |
|---|---|---|
| Android menengah (2 GB RAM) | Chrome | Mewakili HP warung |
| iPhone | Safari | Uji tanpa BarcodeDetector |
| Laptop Windows | Chrome dan Edge | Uji layar lebar |
| Layar 360 px | Emulator Chrome | Uji responsif |
