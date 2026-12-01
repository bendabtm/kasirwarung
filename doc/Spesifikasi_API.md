# Spesifikasi API

Aplikasi berbicara ke Supabase lewat PostgREST:

```
POST {SUPABASE_URL}/rest/v1/rpc/{nama_fungsi}
Headers:
  apikey: {ANON_KEY}
  Authorization: Bearer {ANON_KEY}
  Content-Type: application/json
Body: JSON berisi parameter fungsi (lihat tabel)
```

Kecuali disebutkan lain, respons berupa JSON. Jika fungsi melempar error, respons HTTP bukan 2xx dan body berisi `message`. Aplikasi menampilkan `message` itu ke pengguna.

Autentikasi: parameter `p_token` berisi token sesi. Server mencocokkan SHA-256 token dengan tabel `sesi`. Token tidak valid atau kedaluwarsa memunculkan error "Sesi habis. Masuk lagi."

## Masuk

### daftar_pengguna
Daftar nama untuk layar pilih orang. Tanpa PIN.
- Parameter: `p_kode` (text)
- Respons: array `{ id, nama, peran }`, pengguna nonaktif tidak ditampilkan.

### masuk
- Parameter: `p_kode` (text), `p_pengguna` (uuid), `p_pin` (text)
- Respons:
  - Berhasil: `{ "ok": true, "token": "<hex 48 karakter>" }`
  - Gagal: `{ "ok": false, "pesan": "..." }` dengan pesan: "Akun tidak ditemukan", "Akun nonaktif. Hubungi admin.", "Terkunci sementara. Coba lagi nanti.", atau "PIN salah".

### saya
- Parameter: `p_token`
- Respons: `{ "nama": "...", "peran": "pemilik" | "pegawai" }`

### ubah_pin
- Parameter: `p_token`, `p_pin_lama`, `p_pin_baru`
- Respons: `{ "ok": true }` atau `{ "ok": false, "pesan": "PIN lama salah" }`
- Error: PIN baru bukan 4 sampai 6 angka.

## Kasir

### ambil_barang
- Parameter: `p_token`
- Respons: array `{ id, nama, barcode, satuan, curah, harga_jual, foto_url, favorit, kategori }`
- Tidak mengirim stok atau harga pokok.

### ambil_pelanggan
- Parameter: `p_token`
- Respons: array `{ id, nama, hp, hutang }`. Hutang negatif berarti saldo.

### tambah_barang
- Parameter: `p_token`, `p_data`: `{ nama, barcode?, satuan?, curah?, harga_jual, kategori? }`
- Respons: objek barang baru.
- Error: harga_jual tidak lebih dari 0.

### tambah_pelanggan
- Parameter: `p_token`, `p_nama`, `p_hp?`
- Respons: `{ id, nama, hp }`

### simpan_transaksi
- Parameter: `p_token`, `p_data`:
  ```json
  {
    "id": "uuid (dibuat klien)",
    "bayar": 35000,
    "metode": "tunai | qris",
    "pelanggan_id": "uuid | null",
    "jenis_kembalian": "tunai | barang | ikhlas | saldo | null",
    "kembali_barang_id": "uuid | null",
    "kembali_qty": 1,
    "items": [ { "barang_id": "uuid", "qty": 1.25 } ]
  }
  ```
- Respons: `{ "ok": true, "total": 34500, "sisa": 0, "kembalian": 500 }`. Jika ID sudah ada: `{ "ok": true, "duplikat": true }`.
- Error yang mungkin:
  - "Keranjang kosong atau barang tidak dikenal"
  - "Pembayaran kurang, pilih pelanggan untuk hutang"
  - "Pilih cara kembalian"
  - "Saldo hanya untuk pelanggan"
  - "Pilih barang pengganti kembalian"
  - "Nilai barang pengganti harus sama dengan kembalian"
- Total dihitung server dari harga_jual barang. Harga dari klien diabaikan.

### bayar_hutang
- Parameter: `p_token`, `p_data`: `{ id, pelanggan_id, jumlah, metode }`
- Respons: `{ "ok": true }`. Duplikat diabaikan.

### catat_tabung
- Parameter: `p_token`, `p_data`: `{ id, pelanggan_id, barang_id, qty }`. qty positif = dipinjam, negatif = dikembalikan.
- Respons: `{ "ok": true }`

### pinjaman_pelanggan
- Parameter: `p_token`, `p_pelanggan`
- Respons: array `{ barang_id, nama, qty }`, hanya yang qty-nya lebih dari 0.

### set_foto
- Parameter: `p_token`, `p_barang`, `p_url`
- Respons: `{ "ok": true }`

## Terima barang dan pemasok

### daftar_pemasok
- Parameter: `p_token`
- Respons: array `{ id, nama }`

### catat_pengiriman
- Parameter: `p_token`, `p_data`:
  ```json
  {
    "id": "uuid",
    "pemasok_id": "uuid | null",
    "items": [ { "barang_id": "uuid", "qty": 10, "harga_pokok": 1700 } ]
  }
  ```
- Efek: menambah stok, memperbarui harga_pokok, dan menandai barang sebagai titipan jika ada pemasok.
- Respons: `{ "ok": true }` atau `{ "ok": true, "duplikat": true }`

## Pemilik

### ringkasan_harian
- Parameter: `p_token`, `p_tgl` (format `YYYY-MM-DD`, zona Asia/Jakarta)
- Respons:
  ```json
  {
    "total_jual": 0, "tunai": 0, "qris": 0, "ikhlas": 0,
    "laba_ppob": 0, "laba_titipan": 0, "hutang_total": 0,
    "laci": [ { "nama": "...", "hitung": 0, "selisih": 0 } ]
  }
  ```

### stok_ringkas
- Parameter: `p_token`
- Respons: array `{ id, nama, satuan, kategori, stok_min, stok }`

### opname
- Parameter: `p_token`, `p_data`: `{ barang_id, hitung, alasan }`
- Efek: mencatat selisih sebagai penyesuaian. Tidak mencatat jika selisih nol.
- Error: "Alasan wajib diisi".

### set_stok_min
- Parameter: `p_token`, `p_barang`, `p_min`

### utang_pemasok_semua
- Parameter: `p_token`
- Respons: array `{ id, nama, utang }`

### tambah_pemasok
- Parameter: `p_token`, `p_nama`
- Respons: `{ id, nama }`

### catat_setoran
- Parameter: `p_token`, `p_data`: `{ id, pemasok_id, jumlah }`
- Respons: `{ "ok": true }`

### daftar_semua_pengguna
- Parameter: `p_token`
- Respons: array `{ id, nama, peran, tampil_selisih, nonaktif }`

### tambah_pengguna
- Parameter: `p_token`, `p_nama`, `p_peran` (`pemilik` atau `pegawai`), `p_pin`
- Respons: `{ id, nama }`

### reset_pin
- Parameter: `p_token`, `p_pengguna`, `p_pin_baru`
- Efek: mengganti PIN dan mereset hitungan salah serta jeda.

### set_tampil_selisih
- Parameter: `p_token`, `p_pengguna`, `p_nilai` (boolean)

## Laci

### tutup_laci
- Parameter: `p_token`, `p_data`: `{ id, hitung, modal?, alasan? }`
- Respons:
  - Selisih boleh dilihat: `{ "ok": true, "hitung": 0, "seharusnya": 0, "selisih": 0 }`
  - Selisih disembunyikan (pegawai tanpa izin): `{ "ok": true, "selisih": null }`
  - Duplikat: `{ "ok": true, "duplikat": true, "selisih": null }`

## Lain-lain

### ping
- Tanpa parameter. Respons: `"ok"`. Dipanggil harian oleh GitHub Actions.

## Worker foto

```
PUT {FOTO_WORKER_URL}/foto/{barangId}-{uuid}.jpg
Headers:
  Authorization: Bearer {token sesi}
  Content-Type: image/jpeg
Body: biner JPEG, maksimal 300 KB
```

Respons:
- 200: `{ "url": "https://.../barangId-uuid.jpg" }`
- 401: token tidak valid (diperiksa lewat `cek_token`)
- 400: nama file tidak berakhiran `.jpg`
- 404: path selain `/foto/...`
- 413: ukuran kosong atau lebih dari 300 KB

Setelah unggah, klien memanggil `set_foto` untuk menyimpan URL ke barang.

## Kode kesalahan
Tidak ada kode kesalahan terstruktur. Klien membaca `message`. Bahasa pesan Indonesia dan ditulis untuk ditampilkan langsung.

## Batasan
- Semua fungsi memakai `anon` sebagai role. Keamanan ada di pemeriksaan token dan peran di dalam fungsi.
- Tidak ada rate limit selain pembatasan PIN.
- Tidak ada versi API.
