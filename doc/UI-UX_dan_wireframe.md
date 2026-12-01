# UI/UX dan wireframe

Dokumen ini menjelaskan layar yang ada di `js/app.js` dan `js/owner.js`, dengan gaya dari `css/style.css`.

## 1. Prinsip
1. **Satu layar, satu pekerjaan.** Kasir tidak berpindah halaman untuk menambah barang atau membayar.
2. **Target besar.** Tombol utama minimal 60 px. Teks dasar 20 px.
3. **Warna bukan satu-satunya petunjuk.** Status selalu ada teks.
4. **Bahasa sehari-hari.** Istilah "hutang", "kembalian", "tutup laci", bukan "accounts receivable".
5. **Pesan error dekat dengan tempat kesalahan.** Pesan di bawah tombol simpan, bukan di atas layar.
6. **Tidak menyembunyikan status offline.** Status selalu tampil di header.

## 2. Peta layar
```
Kode warung
   └─ Pilih nama
        └─ PIN
             └─ Kasir ──┬─ Terima barang
                        ├─ Tutup laci
                        ├─ Tabung
                        ├─ Bayar hutang  (dialog prompt)
                        ├─ Ganti PIN     (dialog prompt)
                        ├─ Pemilik (hanya pemilik)
                        │     ├─ Ringkasan
                        │     ├─ Stok
                        │     ├─ Pemasok
                        │     └─ Pengguna
                        └─ Keluar → Kode warung
```

Setiap layar sekunder punya tombol "Kembali ke kasir" di kanan atas.

## 3. Layar login

### 3.1 Kode warung
```
┌──────────────────────────────────────┐
│ Kasir Warung                  Offline│
├──────────────────────────────────────┤
│                                      │
│      Masuk warung                    │
│                                      │
│      Kode warung                     │
│      [ sumber-rejeki           ]     │
│                                      │
│      [          Lanjut         ]     │
│                                      │
└──────────────────────────────────────┘
```

### 3.2 Pilih orang
```
      Siapa yang jaga?

      [          Pemilik           ]
      [          Istri             ]
      [          Anak              ]
      [          Pegawai A         ]

      [        Ganti warung        ]
```
Tombol nama besar, tinggi 72 px, teks 22 px.

### 3.3 PIN
```
          PIN Istri
              ● ● ● ○ ○ ○

        [ 1 ]   [ 2 ]   [ 3 ]
        [ 4 ]   [ 5 ]   [ 6 ]
        [ 7 ]   [ 8 ]   [ 9 ]
        [Hapus] [ 0 ]   [Masuk]

        [         Kembali         ]
        PIN salah.                 ← pesan merah
```
Tombol angka 76 px, teks 28 px. Pesan kesalahan memakai warna `--warn`.

## 4. Kasir

### 4.1 Layar utama (desktop, lebar 900 px ke atas)
```
┌────────────────────────────────────────────────────────────────────┐
│ ■ Kasir Warung                               Online                │
├────────────────────────────────────────────────────────────────────┤
│ [Terima] [Tutup laci] [Tabung] [Bayar hutang] [Ganti PIN] [Keluar] │
├───────────────────────────────────────┬────────────────────────────┤
│ [ Ketik nama barang       ] [Scan]    │ Belanja                    │
│                                       │ ──────────────────────     │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐           │ Beras x 2.5 kg    Rp 35.000 │
│ │ B  │ │ G  │ │ R  │ │ M  │           │                  [Hapus]   │
│ │Beras│ │Gula│ │Rokok│ │Minyak│        │ Permen x 1        Rp 500  │
│ │Rp14k│ │Rp16k│ │Rp24k│ │Rp16k│        │                  [Hapus]   │
│ └────┘ └────┘ └────┘ └────┘           │ ┌──────────────────────┐   │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐           │ │ Total     Rp 35.500  │   │
│ │ G  │ │ T  │ │ L  │ │ +  │           │ └──────────────────────┘   │
│ │Galon│ │Telur│ │LPG│ │    │           │ Uang diterima [        ]   │
│ └────┘ └────┘ └────┘ └────┘           │ Cara bayar [Tunai   ▾]     │
│                                       │ Pelanggan  [Tanpa   ▾]     │
│ [ Tambah barang baru ]                │ [Tambah pelanggan baru]    │
│                                       │ Kembalian 500, diberikan:  │
│                                       │ [Tunai][Ganti][Ikhlas][Saldo]│
│                                       │ Lunas. Kembalian Rp 500.   │
│                                       │ [      Simpan transaksi    ]│
│                                       │ Transaksi tersimpan        │
└───────────────────────────────────────┴────────────────────────────┘
```
Panel belanja lengket di kanan saat halaman digulir.

### 4.2 Layar HP (di bawah 900 px)
Grid barang dua kolom. Panel belanja berada di bawah grid. Menu muncul sebagai baris tombol yang bisa digulir.

### 4.3 Komponen kotak barang
- Foto 84 px atau ikon huruf dengan latar hijau muda.
- Nama barang, 19 px, maksimal dua baris.
- Harga, 17 px, dengan "/ kg" untuk barang curah.
- Hover: garis hijau. Tekan: mengecil sedikit.

### 4.4 Keranjang
- Setiap baris: nama dan jumlah, subtotal, tombol Hapus.
- Tidak ada keranjang kosong yang disembunyikan; tampil "Belum ada barang".

### 4.5 Pilihan kembalian
- Muncul hanya jika ada kembalian.
- Tombol Simpan saldo nonaktif jika belum pilih pelanggan.
- Jika memilih "Ganti barang", muncul daftar barang seharga kembalian. Jika tidak ada, pesan merah.

### 4.6 Status bawah ringkas
- Di bawah tombol simpan: "Lunas", "Sisa Rp ... dicatat sebagai hutang", atau "Lunas. Kembalian Rp ...".
- Setelah simpan: "Transaksi tersimpan" atau "Tersimpan di HP, akan terkirim saat online".

## 5. Layar sekunder

### 5.1 Terima barang
```
Terima barang                         [Kembali ke kasir]
Dari pemasok   [Milik warung        ▾]
Barang         [Beras 5 kg          ▾]
Jumlah [   10   ]   Harga pokok [ 62.000 ]
[ Tambah ke daftar ]

Beras 5 kg x 10                 Rp 62.000   [Hapus]
[          Simpan penerimaan          ]
```

### 5.2 Tutup laci
```
Tutup laci
Hitung uang tunai di laci, lalu isi jumlahnya.
Uang tunai di laci       [ 512.000 ]
Modal awal (tutup pertama) [        ]
Alasan jika ada selisih  [          ]
[           Tutup laci            ]
Laci ditutup. Selisih Rp -500.     ← pesan
```

### 5.3 Pinjam dan kembali tabung
```
Pelanggan       [Bu Sri           ▾]
Galon/tabung    [Galon isi        ▾]
Aksi            [Dibawa pulang    ▾]
Jumlah          [1]
[             Catat               ]

Masih dipinjam:
• Bu Sri: Galon isi: 2
```

### 5.4 Pemilik: Ringkasan
```
Hari ini (2026-12-02)
• Total penjualan       Rp 1.240.000
• Masuk tunai           Rp   980.000   QRIS  Rp 260.000
• Laba PPOB             Rp    35.000
• Laba titipan          Rp    48.000
• Kembalian diikhlaskan Rp     3.000
• Total hutang pelanggan Rp 412.500

┌ Stok minus: 1 barang. ─────────────┐
└ Stok rendah: 3 barang. ─────────────┘

Tutup laci hari ini
• Istri: hitung Rp 512.000, selisih Rp -500
• Anak: hitung Rp 220.000, selisih nol
```

### 5.5 Pemilik: Stok
```
Beras 5 kg           12 kg        [Opname] [Batas min] [Foto]
Gula pasir 1 kg      -2 kg minus  [Opname] [Batas min] [Foto]
Galon isi            3 rendah     [Opname] [Batas min] [Foto]
```
Baris minus diberi latar merah muda dan teks tebal.

### 5.6 Pemilik: Pemasok
```
Pemasok ABC      Utang Rp 150.000     [Setor]
Pemasok Bu Ani   Utang Rp  45.000     [Setor]
[ Tambah pemasok ]
```

### 5.7 Pemilik: Pengguna
```
Pemilik (pemilik)          [Reset PIN] [Tampilkan selisih]
Istri (pegawai)            [Reset PIN] [Tampilkan selisih]
Anak (pegawai)             [Reset PIN] [Sembunyikan selisih]
[ Tambah pengguna ]
Mengaktifkan kembali akun yang nonaktif dilakukan admin.
```

## 6. Dialog
Dialog memakai `prompt()` dan `confirm()` bawaan browser pada aksi yang jarang: jumlah bayar hutang, PIN baru, nama barang, nama pelanggan, dan alasan opname.

Keterbatasan: dialog bawaan tidak bisa diberi gaya, dan beberapa browser menampilkannya berbeda. Ini diterima untuk v1 karena jarang dipakai. Penggantian dengan modal sendiri masuk roadmap.

## 7. Status dan umpan balik
| Kondisi | Tampilan |
|---|---|
| Online | "Online" di header |
| Offline | "Offline" di header |
| Ada antrean | "Belum terkirim: n" di header |
| Simpan berhasil | Pesan hijau tidak ada; pesan teks biasa "Transaksi tersimpan" |
| Simpan gagal | Pesan merah di bawah tombol simpan |
| Sesi habis | Kembali ke layar kode dengan pesan "Sesi habis. Masuk lagi." |
| Terkunci | Pesan di layar PIN dengan jeda |

Pesan sukses dan gagal memakai teks; warna pesan kesalahan adalah pelengkap.

## 8. Aksesibilitas
- Fokus keyboard: garis kuning 3 px.
- Gerak dikurangi jika pengguna memilih reduced motion.
- Status dan pesan memakai `role="status"` agar dibacakan pembaca layar.
- Titik PIN memakai `aria-label` dengan jumlah digit.
- Ikon dekoratif memakai `aria-hidden`.
- Target sentuh minimal 44 px.

Belum dicek dengan pembaca layar sungguhan.

## 9. Gaya visual
| Token | Nilai | Pakai untuk |
|---|---|---|
| `--brand` | #0e5a3a | Header, tombol utama, angka total |
| `--brand-soft` | #e6f0ea | Latar ikon, total, hover |
| `--bg` | #f4f3ee | Latar halaman |
| `--ink` | #16201a | Teks utama |
| `--ink-2` | #4a5650 | Teks sekunder |
| `--warn` | #9a3412 | Pesan error, stok minus |
| `--warn-soft` | #fdeee6 | Latar peringatan |
| `--focus` | #f59e0b | Garis fokus |

Radius: 10 px (kecil), 14 px (tombol dan input), 20 px (kartu dan kotak barang). Bayangan halus, tanpa gradien.

## 10. Yang belum ada di UI v1
- Mode gelap.
- Edit barang setelah dibuat.
- Edit dan hapus pelanggan.
- Riwayat transaksi yang bisa dicari.
- Cetak struk.
- Dialog sendiri pengganti prompt bawaan.
- Halaman bantuan atau panduan singkat di dalam aplikasi.
