# Model data

Sumber: `supabase/01-schema.sql` dan `supabase/02-lengkap.sql`. Semua tabel punya RLS aktif tanpa policy untuk `anon`; akses hanya lewat fungsi RPC.

## Ringkasan entitas
| Tabel | Fungsi | Sifat |
|---|---|---|
| warung | Identitas warung | Master |
| pengguna | Pemilik dan pegawai | Master |
| sesi | Token login (disimpan sebagai hash) | Teknis |
| barang | Katalog barang | Master, dapat diubah |
| pemasok | Daftar pemasok | Master |
| pelanggan | Daftar pelanggan | Master |
| transaksi | Header penjualan | Transaksi, append-only |
| transaksi_item | Baris barang per transaksi | Transaksi, append-only |
| stok_mov | Riwayat stok | Riwayat, append-only |
| hutang_mov | Buku besar pelanggan | Riwayat, append-only |
| pengiriman / pengiriman_item | Penerimaan barang | Transaksi, append-only |
| setoran | Pembayaran ke pemasok | Transaksi, append-only |
| tutup_laci | Hasil tutup laci | Transaksi, append-only |
| pinjaman_mov | Pinjam dan kembali tabung | Riwayat, append-only |

## Tabel

### warung
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| kode | text unik, wajib | Dipakai saat masuk |
| nama | text, wajib | |
| qris_url | text | Disiapkan, belum dipakai UI |

### pengguna
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| warung_id | uuid FK warung | cascade |
| nama | text, wajib | |
| peran | `pemilik` / `pegawai` | |
| pin_hash | text | bcrypt via pgcrypto, tidak pernah plain text |
| gagal | int, default 0 | Hitungan salah pada tahap ini |
| tahap | int, default 0 | 0, 1, atau 2 |
| locked_until | timestamptz | Jeda berakhir |
| nonaktif | boolean | Diaktifkan admin |
| tampil_selisih | boolean | Pemilik mengizinkan pegawai melihat selisih lacinya |

### sesi
| Kolom | Tipe | Catatan |
|---|---|---|
| token_hash | text PK | SHA-256 dari token |
| pengguna_id | uuid FK pengguna | |
| dibuat | timestamptz | Berlaku 30 hari |

### barang
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| warung_id | uuid FK | |
| nama | text, wajib | |
| barcode | text | Unik per warung |
| satuan | text, default `pcs` | |
| curah | boolean | Qty boleh pecahan |
| harga_jual | int > 0 | |
| harga_pokok | int, default 0 | Harga beli terakhir |
| foto_url | text | URL dari R2 |
| stok_min | numeric, default 0 | 0 berarti tanpa batas |
| favorit | boolean | Maksimal 8 per warung, otomatis saat dibuat |
| kategori | `barang`, `ppob`, `galon`, `lpg`, `kosong` | |
| titipan | boolean | True jika berasal dari pemasok |
| pemasok_id | uuid FK pemasok | Null untuk barang milik warung |

### pemasok
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| warung_id | uuid FK | |
| nama | text | Unik per warung |

### pelanggan
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| warung_id | uuid FK | |
| nama | text, wajib | |
| hp | text | Opsional |

### transaksi
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | Dibuat di perangkat, mencegah ganda |
| warung_id | uuid FK | |
| pengguna_id | uuid FK | Laci yang menerima |
| pelanggan_id | uuid FK | Null jika tanpa pelanggan |
| total | int | Dihitung server |
| bayar | int | Uang diterima |
| metode | `tunai` / `qris` | |
| kembalian | int | 0 jika tidak ada |
| jenis_kembalian | `tunai`, `barang`, `ikhlas`, `saldo` | Null jika tidak ada kembalian |
| sisa_hutang | int | |
| kembali_barang_id | uuid FK barang | Hanya untuk kembalian barang |
| kembali_qty | numeric | |
| dibuat | timestamptz | |

### transaksi_item
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| transaksi_id | uuid FK | cascade |
| barang_id | uuid FK | |
| qty | numeric > 0 | |
| harga | int | Harga jual saat transaksi (snapshot) |
| harga_pokok | int | Harga pokok saat transaksi (snapshot) |

### stok_mov
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| barang_id | uuid FK | |
| qty | numeric | Positif menambah, negatif mengurangi |
| sebab | text | `jual`, `restok`, `opname`, `kembalian_barang` |
| alasan | text | Wajib untuk opname |
| pengguna_id | uuid FK | |
| ref_id | uuid | ID transaksi atau pengiriman |

Saldo stok = jumlah `qty` untuk barang tersebut.

### hutang_mov
| Kolom | Tipe | Catatan |
|---|---|---|
| id | uuid PK | |
| pelanggan_id | uuid FK | |
| jumlah | int | Positif = hutang, negatif = saldo atau pembayaran |
| sebab | text | `belum lunas`, `kembalian jadi saldo`, `bayar hutang` |
| metode | `tunai` / `qris` | Dipakai untuk laci |
| ref_id | uuid | |
| pengguna_id | uuid FK | |

### pengiriman dan pengiriman_item
- pengiriman: id (UUID klien), warung_id, pemasok_id (null untuk milik warung), pengguna_id, dibuat.
- pengiriman_item: pengiriman_id, barang_id, qty, harga_pokok.

### setoran
- id (UUID klien), warung_id, pemasok_id, jumlah > 0, pengguna_id, dibuat.

### tutup_laci
| Kolom | Catatan |
|---|---|
| id | UUID klien |
| pengguna_id | |
| saldo_awal | Modal atau hitung tutup sebelumnya |
| tunai_masuk | Termasuk pembayaran hutang tunai |
| tunai_keluar | Kembalian tunai |
| seharusnya | saldo_awal + tunai_masuk − tunai_keluar |
| hitung | Uang fisik yang dihitung |
| selisih | hitung − seharusnya |
| alasan | Opsional |

### pinjaman_mov
- id, warung_id, pelanggan_id, barang_id, qty (+ dipinjam, − dikembalikan), pengguna_id, dibuat.

## Relasi utama
- warung 1–N pengguna, barang, pemasok, pelanggan, transaksi.
- transaksi 1–N transaksi_item.
- barang N–1 pemasok (titipan).
- pelanggan 1–N hutang_mov dan pinjaman_mov.
- pemasok 1–N pengiriman dan setoran.

## Aturan integritas
- Angka uang selalu bilangan bulat rupiah. Qty curah memakai numeric.
- Tabel transaksi, stok_mov, hutang_mov, pengiriman, setoran, tutup_laci, dan pinjaman_mov tidak diubah atau dihapus oleh aplikasi. Koreksi dilakukan dengan entri baru.
- Foreign key memakai cascade hanya dari warung, sehingga menghapus warung menghapus semua datanya.

## Yang belum ada
- Tabel untuk harga jual yang berubah (riwayat harga).
- Tabel untuk log aktivitas login.
- Tabel untuk foto yang dihapus dari R2.
