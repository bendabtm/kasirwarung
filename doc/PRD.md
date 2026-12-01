# PRD: Kasir Warung (v1)

Versi 1.0 · Bahasa: Indonesia · Status: draf untuk dievaluasi

## 1. Ringkasan
Kasir Warung adalah aplikasi kasir berbasis web untuk warung sembako dan kelontong di desa. Aplikasi dipakai dari HP atau komputer, bisa dipakai beberapa orang bergantian di satu warung, dan tetap berjalan saat listrik atau internet bermasalah.

## 2. Masalah
- Aplikasi kasir yang ada mengira satu laci dipegang satu pegawai. Di warung desa, suami, istri, anak, dan pegawai bergantian melayani, sering di saat ramai.
- Pengguna utama sering lansia atau orang yang tidak terbiasa dengan aplikasi. Alur yang rumit membuat mereka menyerah.
- Transaksi di warung tidak sederhana: bayar sebagian, sisa jadi hutang, kembalian kecil diganti permen, barang curah dengan berat pecahan, galon dan tabung gas, titipan dari pemasok, dan pulsa atau PPOB yang hanya dicatat.
- Internet dan listrik tidak stabil, sehingga transaksi tidak boleh hilang.

## 3. Pengguna
| Peran | Siapa | Kebutuhan utama |
|---|---|---|
| Pemilik | Pemilik warung | Melihat ringkasan, stok, selisih laci, hutang pemasok, dan mengatur akses. |
| Pegawai | Pegawai, istri, suami, anak yang jaga | Melayani cepat, mudah dipahami, laci sendiri, tidak melihat stok. |
| Pelanggan | Pembeli (tidak memakai aplikasi) | Kembalian dan hutang dicatat dengan jelas. |

## 4. Tujuan v1
1. Satu perangkat atau beberapa perangkat bisa dipakai bersamaan dengan laci per pengguna.
2. Transaksi sehari-hari selesai dalam beberapa ketukan.
3. Tidak ada transaksi yang hilang atau tercatat ganda, termasuk saat offline.
4. Pemilik bisa tahu uang, stok, hutang, dan selisih tanpa menghitung manual.
5. Biaya operasional nol rupiah dengan paket gratis Cloudflare, Supabase, GitHub, dan R2.

## 5. Ruang lingkup v1
- Login dengan PIN per pengguna, dengan pembatasan percobaan.
- Kasir satu layar: grid barang favorit, pencarian, scan barcode, foto barang, keranjang.
- Pembayaran tunai, QRIS statis (dikonfirmasi kasir), sebagian, hutang, dan bayar hutang.
- Kembalian: tunai, ikhlas, simpan sebagai saldo, atau ganti barang.
- Stok: riwayat, boleh minus dengan pengingat, opname, batas minimum.
- Terima barang dari warung atau pemasok titipan; setoran ke pemasok.
- Tutup laci per pengguna dengan selisih.
- Pinjam dan kembali tabung atau galon per pelanggan.
- Pencatatan PPOB dengan harga jual dan modal.
- Ringkasan harian untuk pemilik.
- Mode offline dengan antrean dan sinkronisasi otomatis.

## 6. Di luar v1
- Integrasi PPOB, pulsa, atau token. PPOB hanya dicatat.
- Verifikasi QRIS otomatis.
- Login dengan email, akun per orang selain PIN.
- Multi-cabang.
- Cetak struk dan integrasi printer. (Bisa dibuat dengan fungsi cetak browser pada iterasi berikut.)
- Laporan periode panjang, grafik, dan ekspor CSV.
- Pengenalan barang otomatis dari foto (AI).
- Aplikasi Android atau iOS.

## 7. Metrik keberhasilan
- Transaksi tunai sederhana (tiga barang, bayar tunai) selesai di bawah 15 detik oleh pengguna yang belum pernah memakai aplikasi, setelah satu kali penjelasan.
- Nol transaksi ganda setelah uji offline dan sinkron.
- Selisih laci bisa dijelaskan oleh pemilik dalam satu layar.
- Biaya bulanan Rp0 selama volume warung berada di dalam kuota gratis.

## 8. Asumsi dan risiko
- Warung punya koneksi internet yang bisa dipakai sebagian waktu. Offline harus tetap berfungsi.
- Pemilik bisa mengelola PIN dan pengguna sendiri, atau dibantu pengembang.
- Paket gratis Supabase bisa pause jika tidak ada aktivitas; ditangani ping harian.
- Foto barang butuh koneksi untuk diunggah.
- Kepercayaan pada pegawai bergantung pada tutup laci dan selisih; aplikasi mencatat, bukan mencegah.

## 9. Pertanyaan terbuka
- Perlukah pemilik bisa mengaktifkan kembali akun tanpa bantuan pengembang?
- Apakah harga jual boleh diubah pegawai, atau hanya pemilik?
- Berapa lama riwayat transaksi harus disimpan?
