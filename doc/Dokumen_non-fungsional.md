# Dokumen non-fungsional

## 1. Kegunaan untuk lansia dan pengguna awam
| Ukuran | Target | Cara memenuhi |
|---|---|---|
| Ukuran teks dasar | 20 px (19 px di layar kecil) | `css/style.css` |
| Ukuran target sentuh | minimal 44 px, tombol utama 60 sampai 76 px | `.besar`, `.kecil`, `.tombol-pin` |
| Jumlah ketukan transaksi sederhana | maksimal 6 ketukan dari kasir ke simpan | Grid favorit, keranjang otomatis |
| Konfirmasi aksi berisiko | Opname dan reset PIN memakai prompt konfirmasi | `owner.js` |
| Bahasa | Indonesia, tanpa istilah teknis di layar pengguna | Semua string UI |

## 2. Keterbacaan dan kontras
- Kontras teks utama (`#16201a` di `#ffffff`) sekitar 16:1.
- Kontras teks sekunder (`#4a5650` di putih) sekitar 7.6:1.
- Tombol utama (putih di `#0e5a3a`) sekitar 8.6:1.
- Pesan error (`#9a3412` di putih) sekitar 6.8:1.
- Fokus keyboard memakai garis kuning 3 px.
- Ikon tidak bergantung pada warna saja; huruf pertama dan teks selalu tampil.

## 3. Performa
| Ukuran | Target |
|---|---|
| Ukuran foto yang diunggah | maksimal 300 KB, sisi terpanjang 400 px |
| Waktu muat layar kasir pada 4G | di bawah 3 detik (belum diukur) |
| Tanpa dependensi frontend | tidak ada framework, tidak ada build |
| Ukuran JavaScript total | kurang dari 60 KB sebelum dikompres (perkiraan, belum diukur) |

## 4. Ketersediaan dan offline
- Transaksi tunai dan kembalian tetap bisa dicatat tanpa koneksi.
- Antrean tersimpan di IndexedDB dan bertahan saat browser ditutup.
- Sinkron dicoba saat event `online`, dan setiap 60 detik.
- Tidak ada layanan worker offline (service worker). Halaman itu sendiri tetap perlu dimuat dengan koneksi. Setelah dimuat, halaman bisa dibuka ulang tanpa koneksi hanya jika browser menyimpannya di cache.
- Pemilik mendapat jumlah transaksi yang belum terkirim di status bar.
- Target ketersediaan: pengguna bisa mencatat transaksi selama listrik dan HP menyala, tanpa bergantung pada server.

## 5. Keamanan
| Aspek | Pendekatan |
|---|---|
| Penyimpanan PIN | bcrypt (pgcrypto), tidak pernah plain text |
| Pembatasan tebakan PIN | Jeda 5 menit, 10 menit, lalu nonaktif |
| Token sesi | Acak 24 byte, disimpan sebagai SHA-256 di server |
| Masa sesi | 30 hari, atau sampai keluar |
| Penyimpanan token di perangkat | sessionStorage (hilang saat tab ditutup) |
| Akses data | RLS aktif, tanpa policy untuk anon. Akses hanya lewat fungsi |
| Otorisasi | Fungsi pemilik memeriksa peran di server |
| Harga dan total | Dihitung ulang di server |
| Kunci di browser | Hanya anon key, yang memang dirancang untuk browser |
| Service key | Tidak pernah ada di kode atau repo |
| Injeksi HTML | Semua data dari server di-escape sebelum ditampilkan |
| Foto | Hanya sesi valid yang bisa mengunggah; nama file dibersihkan |

Batasan yang diketahui:
- Fungsi memakai role anon. Keamanannya bergantung pada token, bukan pada role database.
- Tidak ada rate limit HTTP selain pembatasan PIN per pengguna.
- Tidak ada audit log login.
- Repo bersifat publik. Kode dan SQL bisa dilihat siapa saja. Keamanan tidak bergantung pada kerahasiaan kode.
- Token di sessionStorage bisa diambil skrip lain yang berjalan di halaman yang sama. Tidak ada skrip pihak ketiga di aplikasi ini.

## 6. Keandalan dan integritas data
- Transaksi, stok, hutang, pengiriman, setoran, dan tutup laci hanya ditambah, tidak diubah.
- ID dibuat di perangkat (UUID v4), sehingga pengiriman ulang aman.
- Kesalahan ketika server menolak data tetap disimpan di antrean.
- Angka uang selalu bilangan bulat.
- Qty curah dibulatkan ke tiga angka desimal.
- Zona waktu laporan Asia/Jakarta.

## 7. Pemeliharaan
- Tidak ada build step. Perubahan file langsung terlihat setelah deploy.
- Logika bisnis murni di `js/logic.js` dan diuji dengan `node --test`.
- Tidak ada tes otomatis untuk SQL, UI, atau offline.
- Dokumentasi di README dan folder dokumen ini.
- Satu pengembang bisa memelihara seluruh kode.

## 8. Kompatibilitas
- Browser: Chrome dan Edge versi terbaru di Android dan desktop; Safari iOS 16 ke atas (BarcodeDetector tidak tersedia di Safari, jadi scan barcode memakai input manual).
- Layar: dari 360 px lebar sampai desktop 1440 px.
- Orientasi: potret dan lanskap.
- Tidak ada dukungan untuk browser lama tanpa ES modules dan IndexedDB.

## 9. Biaya dan batas gratis
| Layanan | Paket | Batas yang perlu dipantau |
|---|---|---|
| Cloudflare Pages | Gratis | Jumlah build per bulan |
| Cloudflare Workers | Gratis | Jumlah permintaan per hari |
| Cloudflare R2 | Gratis | Kapasitas penyimpanan dan operasi tulis |
| Supabase | Gratis | Database, bandwidth, dan pause jika tidak aktif |
| GitHub Actions | Gratis | Menit build per bulan (ping harian sangat kecil) |

## 10. Privasi
- Data pelanggan (nama dan HP) disimpan di Supabase. Tidak ada iklan atau pelacakan pihak ketiga.
- Foto barang tidak memuat wajah orang.
- Pemilik bertanggung jawab atas data pelanggan sesuai hukum yang berlaku. Aplikasi tidak memiliki kebijakan privasi tersendiri.

## 11. Pengukuran yang belum dilakukan
- Waktu muat dan ukuran bundle.
- Uji kegunaan dengan pengguna lansia.
- Uji beban dengan banyak transaksi per hari.
