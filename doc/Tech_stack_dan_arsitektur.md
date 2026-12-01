# Tech stack dan arsitektur

## 1. Ringkasan teknologi
| Lapisan | Teknologi | Alasan |
|---|---|---|
| Frontend | HTML, CSS, JavaScript ES modules | Tanpa build, mudah dipelihara, cepat dimuat |
| Hosting frontend | Cloudflare Pages | Gratis, deploy otomatis dari GitHub, HTTPS |
| Database dan API | Supabase (PostgreSQL + PostgREST) | Gratis, SQL penuh, RPC sebagai API |
| Penyimpanan offline | IndexedDB | Tersedia di browser, cukup untuk antrean |
| Foto | Cloudflare R2 + Worker | Gratis dalam kuota, tanpa biaya egress |
| Keamanan PIN | pgcrypto (bcrypt) | Ada di Supabase, tanpa layanan tambahan |
| Keepalive | GitHub Actions (cron) | Gratis, mencegah pause Supabase |
| Tes | Node.js `node:test` | Tanpa dependensi tambahan |
| Kontrol versi | GitHub | Sumber deploy Pages |

Tidak dipakai: framework frontend (React, Vue), bundler, ORM, layanan autentikasi pihak ketiga, dan layanan pembayaran.

## 2. Diagram komponen

```
┌──────────────────────────┐
│ Browser (HP / PC)        │
│  ├─ index.html + CSS     │
│  ├─ js/app.js, owner.js  │  ← UI
│  ├─ js/logic.js          │  ← aturan bisnis (murni)
│  ├─ js/db.js             │──── RPC (HTTPS) ───────┐
│  │    └─ IndexedDB       │  antrean offline       │
│  └─ js/foto.js           │──┐                     │
└──────────────────────────┘  │                     ▼
          ▲                   │      ┌────────────────────────────┐
          │ HTML/JS/CSS       │      │ Supabase                   │
┌─────────┴────────┐          │      │  ├─ PostgREST /rest/v1/rpc │
│ Cloudflare Pages │          │      │  ├─ PostgreSQL + RLS       │
│ (repo GitHub)    │          │      │  └─ pgcrypto               │
└──────────────────┘          │      └─────────────▲──────────────┘
                              │                    │ cek_token
                              ▼                    │
                   ┌──────────────────────┐        │
                   │ Cloudflare Worker    │────────┘
                   │ PUT /foto/...        │
                   └──────────┬───────────┘
                              ▼
                   ┌──────────────────────┐
                   │ Cloudflare R2        │
                   │ bucket kasir-foto    │
                   └──────────────────────┘

┌──────────────────────┐   POST /rpc/ping  ┌────────────┐
│ GitHub Actions cron  │ ────────────────▶ │ Supabase   │
│ setiap hari 01:00 UTC│                   └────────────┘
└──────────────────────┘
```

## 3. Struktur repo

```
kasirwarung/
├─ index.html              titik masuk, header
├─ css/style.css           token desain dan semua gaya
├─ js/
│  ├─ config.js            URL dan kunci publik (diisi per proyek)
│  ├─ app.js               login PIN, kasir, menu
│  ├─ owner.js             pemilik, terima barang, tutup laci, tabung
│  ├─ logic.js             aturan bisnis murni
│  ├─ db.js                RPC dan antrean offline
│  ├─ foto.js              kamera, kompres, unggah
│  └─ util.js              escape HTML dan pembaca input
├─ supabase/
│  ├─ 01-schema.sql        tabel awal, RLS, fungsi awal
│  ├─ 02-lengkap.sql       kolom dan tabel tambahan, fungsi final
│  └─ README.md            urutan menjalankan SQL
├─ worker/
│  ├─ index.js             Worker foto
│  ├─ wrangler.toml        konfigurasi Worker
│  └─ README.md
├─ test/
│  ├─ logic.test.mjs
│  └─ lengkap.test.mjs
├─ .github/workflows/keepalive.yml
├─ package.json            skrip npm test
└─ README.md
```

## 4. Alur data utama

### 4.1 Login
1. Klien memanggil `daftar_pengguna` dengan kode warung.
2. Pengguna memilih nama dan memasukkan PIN.
3. Klien memanggil `masuk`. Server memeriksa PIN dengan bcrypt, menerapkan jeda, dan mengembalikan token.
4. Token disimpan di sessionStorage. Kode warung disimpan di localStorage.

### 4.2 Transaksi
1. Klien menghitung total untuk tampilan (`hitungTotal`) dan pembayaran (`hitungPembayaran`).
2. Klien membuat UUID dan mengirim `simpan_transaksi` melalui `antre`.
3. `antre` menyimpan permintaan di IndexedDB lalu mencoba mengirim.
4. Server menghitung ulang total, memvalidasi kembalian dan hutang, lalu menulis transaksi, item, stok, dan hutang dalam satu fungsi.
5. Jika jaringan putus, permintaan tetap di antrean dan dikirim ulang nanti.

### 4.3 Sinkron offline
- Dipicu oleh event `online`, interval 60 detik, dan setiap kali `antre` dipanggil.
- Antrean dikirim berurutan menurut waktu dibuat.
- Kesalahan jaringan menghentikan pengiriman. Kesalahan dari server menandai item dan melanjutkan ke item berikutnya.

### 4.4 Foto
1. Foto dipilih dari kamera atau galeri.
2. Diperkecil di browser dengan canvas ke 400 px dan JPEG 80%.
3. Diunggah ke Worker dengan token sesi.
4. Worker memanggil `cek_token`, menyimpan ke R2, dan mengembalikan URL.
5. Klien memanggil `set_foto` untuk menyimpan URL.

## 5. Keputusan arsitektur

| ID | Keputusan | Alasan | Konsekuensi |
|---|---|---|---|
| AD1 | Tanpa framework frontend | Kode mudah dibaca dan dipelihara oleh satu orang; tidak ada build | Manipulasi DOM manual; markup berbentuk string |
| AD2 | Logika bisnis di satu file murni | Bisa diuji tanpa browser | Harus disinkronkan dengan SQL secara manual |
| AD3 | Aturan kritis dihitung ulang di server | Klien tidak dipercaya | Logika ganda: `logic.js` untuk tampilan, SQL untuk kebenaran |
| AD4 | Semua akses lewat RPC, tabel tertutup | Mengurangi permukaan serangan | Setiap fitur baru butuh fungsi SQL |
| AD5 | UUID dibuat di klien | Pengiriman ulang aman saat offline | Tabel harus punya PK UUID yang dicek konflik |
| AD6 | Riwayat stok dan buku besar, tanpa update saldo | Jejak audit, tidak ada saldo yang hilang | Saldo dihitung dengan agregasi |
| AD7 | Token sesi, bukan Supabase Auth | Login PIN tidak cocok dengan model email | Token dikelola sendiri |
| AD8 | PIN dengan jeda, bukan akun email | Pengguna lansia tidak perlu mengingat email | Pemulihan hanya lewat admin |
| AD9 | Foto lewat Worker, bukan langsung ke R2 | R2 tidak punya kredensial di browser | Foto butuh koneksi dan satu layanan tambahan |
| AD10 | Zona waktu di SQL dengan `Asia/Jakarta` | Laporan harian sesuai warung | Warung di luar WIB perlu penyesuaian |
| AD11 | Tanpa service worker | Mengurangi kompleksitas dan risiko cache usang | Halaman harus dimuat dengan koneksi pertama kali |

## 6. Lingkungan
| Lingkungan | Keterangan |
|---|---|
| Pengembangan | Node 18+ untuk tes. Browser untuk uji manual. |
| Uji | Proyek Supabase terpisah dari produksi. |
| Produksi | Pages `kasirwarung-*.pages.dev`, Supabase proyek warung, Worker `kasir-foto`. |

Setiap warung idealnya punya proyek Supabase sendiri. Versi v1 belum mendukung banyak warung dalam satu proyek dari sisi UI, walaupun skema dan RPC sudah memakai `warung_id`.

## 7. Konfigurasi dan rahasia
| Nilai | Lokasi | Boleh publik |
|---|---|---|
| SUPABASE_URL | js/config.js, worker/wrangler.toml | Ya |
| SUPABASE_ANON_KEY | js/config.js, worker/wrangler.toml, secret GitHub | Ya (dirancang untuk browser) |
| FOTO_WORKER_URL | js/config.js | Ya |
| FOTO_PUBLIC_URL | worker/wrangler.toml | Ya |
| Service role key Supabase | Tidak dipakai | Tidak boleh di kode |

## 8. Batasan teknis
- Supabase gratis bisa pause setelah tidak ada aktivitas. Ditangani ping harian.
- Fungsi RPC memakai `security definer`. Setiap fungsi wajib memeriksa token sendiri.
- Tidak ada pagination di daftar barang atau pelanggan. Aman untuk ratusan barang, perlu revisi untuk ribuan.
- Tidak ada cache server. Setiap kunjungan mengambil data barang.
- IndexedDB dan sessionStorage tidak dibagi antarperangkat.
- BarcodeDetector tidak tersedia di Safari; memakai input manual.

## 9. Ketergantungan eksternal
| Layanan | Jika tidak tersedia |
|---|---|
| Cloudflare Pages | Halaman tidak bisa dibuka. Pengguna yang sudah memuat halaman masih bisa mencatat transaksi offline. |
| Supabase | Login dan sinkron gagal. Transaksi tetap di antrean. |
| Worker/R2 | Foto gagal diunggah. Transaksi tidak terpengaruh. |
| GitHub Actions | Ping berhenti; Supabase bisa pause setelah tidak aktif. |

## 10. Rencana evolusi
- Service worker untuk memuat halaman offline setelah kunjungan pertama.
- Pagination dan pencarian server untuk barang banyak.
- Setelah v1 stabil: pemisahan proyek per warung dengan pengaturan multi-tenant yang lebih rapi.
- Antarmuka cetak struk memakai fungsi cetak browser.
