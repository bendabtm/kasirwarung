# Roadmap implementasi

Status per tanggal dokumen. Fase disusun berdasarkan risiko, bukan urutan fitur di PRD.

## Ringkasan status
| Fase | Judul | Status |
|---|---|---|
| 0 | Dasar dan keputusan | Selesai |
| 1 | Logika bisnis dan uji | Selesai (16 uji lulus) |
| 2 | Skema database dan fungsi | Kode selesai, **belum dijalankan** di Postgres |
| 3 | Frontend kasir dan login | Kode selesai, **belum diuji di browser** |
| 4 | Layar pemilik dan fitur pendukung | Kode selesai, **belum diuji** |
| 5 | Foto dan Worker | Kode selesai, **belum di-deploy** |
| 6 | Deploy dan keepalive | Pages sedang disiapkan; keepalive belum diverifikasi |
| 7 | Uji dengan pengguna dan warung | Belum mulai |
| 8 | Perbaikan pasca-uji | Belum mulai |

## Fase 0: Dasar dan keputusan (selesai)
- Ruang lingkup v1 disepakati, termasuk fitur yang sempat dikeluarkan lalu dimasukkan lagi.
- Keputusan login: PIN, bukan email.
- Keputusan penyimpanan: Supabase dengan RPC; offline dengan IndexedDB.
- Keputusan biaya: semua layanan gratis.
- Dokumen PRD dan aturan bisnis disusun.

## Fase 1: Logika bisnis dan uji (selesai)
- `js/logic.js`: kembalian, pembayaran sebagian, saldo, stok, bagi hasil, PIN, seharusnya laci, selisih, stok minus, stok rendah.
- 16 uji dengan `node --test`.
- Skenario contoh: 34.500 dibayar 50.000, 34.500 dibayar 35.000, curah 1,25 kg, PIN lima kali salah.

Keluar dari fase: uji lulus. Tidak ada uji UI.

## Fase 2: Skema database dan fungsi (kode selesai)
- `01-schema.sql`: tabel awal, RLS, fungsi masuk dan kasir awal.
- `02-lengkap.sql`: kolom dan tabel tambahan, semua fungsi final, laci, stok, pemasok, tabung.

Pekerjaan tersisa:
- [ ] Jalankan 01 dan 02 di proyek Supabase uji.
- [ ] Perbaiki error sintaks atau tipe yang muncul.
- [ ] Uji setiap fungsi dengan data contoh: masuk, simpan transaksi, duplikat, kembalian barang, tutup laci, opname.
- [ ] Verifikasi RLS: akses langsung ke tabel dari anon harus ditolak.

Keluar dari fase: semua fungsi di API spec bisa dipanggil dan hasilnya sesuai.

## Fase 3: Frontend kasir dan login (kode selesai)
- Login PIN, pilih pengguna, kasir satu layar, keranjang, pembayaran, kembalian, pelanggan.
- Antrean offline dan sinkron.
- Tampilan v2 dengan token desain.

Pekerjaan tersisa:
- [ ] Isi `js/config.js` untuk proyek uji.
- [ ] Jalankan di browser desktop dan HP. Uji alur login sampai simpan transaksi.
- [ ] Uji mode pesawat: simpan transaksi, nyalakan jaringan, pastikan terkirim sekali.
- [ ] Uji tampilan di layar 360 px, 412 px, dan 1440 px.
- [ ] Periksa pesan error untuk setiap kondisi di spesifikasi fungsional.

Keluar dari fase: alur kasir lengkap bisa dijalankan tanpa error tak tertangani.

## Fase 4: Layar pemilik dan fitur pendukung (kode selesai)
- Ringkasan, stok, pemasok, pengguna, terima barang, tutup laci, tabung, bayar hutang, ganti PIN.

Pekerjaan tersisa:
- [ ] Uji setiap tab pemilik.
- [ ] Uji pegawai tidak bisa membuka menu pemilik (tombol tidak tampil dan RPC menolak).
- [ ] Uji selisih laci tersembunyi untuk pegawai dan tampil jika diizinkan.
- [ ] Uji opname dengan alasan kosong ditolak.

## Fase 5: Foto dan Worker (kode selesai)
- Worker `kasir-foto` dan konfigurasi R2.

Pekerjaan tersisa:
- [ ] Buat bucket R2 `kasir-foto`.
- [ ] Isi `wrangler.toml` dan deploy.
- [ ] Atur akses publik untuk membaca foto.
- [ ] Uji unggah foto dari HP, pastikan URL bisa dibuka.
- [ ] Uji token tidak valid mendapat 401.

## Fase 6: Deploy dan keepalive
- Cloudflare Pages dari repo `bendabtm/kasirwarung`.
- GitHub Actions keepalive.

Pekerjaan tersisa:
- [ ] Selesaikan deploy Pages (`kasirwarung-9hd.pages.dev`).
- [ ] Tambahkan secret `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di GitHub.
- [ ] Jalankan workflow manual sekali dengan `workflow_dispatch`, pastikan hijau.
- [ ] Pastikan folder `.github/workflows` ikut ter-upload ke repo.
- [ ] Catat URL produksi dan konfigurasi di README.

## Fase 7: Uji dengan pengguna dan warung
- [ ] Uji bersama satu warung percobaan selama minimal tiga hari.
- [ ] Pegawai yang paling jarang memakai HP melakukan transaksi tanpa dibantu. Catat berapa lama dan di mana mereka berhenti.
- [ ] Catat semua selisih laci dan periksa apakah penyebabnya dari aplikasi atau dari kesalahan manusia.
- [ ] Catat semua transaksi yang ditolak server.
- [ ] Ukur waktu rata-rata transaksi tunai sederhana.

Keluar dari fase: tidak ada transaksi hilang, tidak ada transaksi ganda, dan pengguna percobaan bisa menyelesaikan transaksi tanpa bantuan.

## Fase 8: Perbaikan pasca-uji
Prioritas berdasarkan hasil Fase 7:
1. Kesalahan yang menyebabkan transaksi hilang atau ganda.
2. Kesalahan yang membuat pegawai tidak bisa menyelesaikan transaksi.
3. Kesalahan selisih laci atau stok.
4. Kebutuhan baru yang muncul dari warung percobaan.

## Setelah v1: kandidat v1.1
- Edit barang (nama, harga) setelah dibuat.
- Edit dan hapus pelanggan.
- Cetak struk memakai fungsi cetak browser.
- Dialog sendiri pengganti prompt bawaan.
- Riwayat transaksi yang bisa dicari per tanggal.
- Service worker untuk memuat halaman offline.
- Pagination barang dan pelanggan.
- Mode gelap.

## Setelah v1: kandidat v2
- Multi-warung dalam satu proyek dengan pengaturan yang rapi.
- Gambar QRIS statis per warung.
- Retur barang ke pemasok.
- Ekspor CSV dan laporan periode.
- Pengenalan barang dari foto, jika ada anggaran.
- Aplikasi Android (PWA atau pembungkus).

## Risiko dan mitigasi
| Risiko | Dampak | Mitigasi |
|---|---|---|
| SQL gagal dijalankan di Postgres | Tidak ada fungsi, aplikasi tidak bisa dipakai | Fase 2 diuji lebih dulu di proyek uji |
| Browser tertentu tidak mendukung API | Fitur tidak berfungsi | Scan barcode punya fallback manual |
| Supabase pause | Login gagal | Keepalive harian; cek Actions tiap minggu |
| Kuota gratis habis | Layanan berhenti | Pantau penggunaan Supabase dan R2 |
| Kesalahan kode yang belum diuji | Angka laci atau stok salah | Uji manual Fase 3 sampai 4; tambah uji logika bila perlu |
| Token sesi dicuri lewat perangkat rusak | Akses tanpa PIN | Sesi 30 hari, bisa keluar; dokumentasikan untuk pemilik |
| Pegawai lupa tutup laci | Selisih tampak besar | Ringkasan menampilkan laci yang belum ditutup (belum dibuat) |

## Keputusan yang harus diambil pemilik
- Apakah harga jual boleh diubah pegawai.
- Berapa lama riwayat disimpan.
- Apakah pemilik ingin mengaktifkan akun nonaktif sendiri, atau cukup lewat pengembang.
