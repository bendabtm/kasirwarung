# Spesifikasi fungsional dan acceptance criteria

Setiap fitur punya ID. Kriteria diterima dinyatakan sebagai kondisi yang bisa diuji. Status: **Ada** (kode sudah ditulis dan lolos uji logika), **Perlu uji** (kode ada, belum diuji di perangkat), **Belum** (belum dibuat).

## F1. Masuk dengan PIN
| Kriteria | Status |
|---|---|
| F1.1 Pengguna memasukkan kode warung, lalu memilih nama. Daftar hanya menampilkan pengguna aktif. | Perlu uji |
| F1.2 PIN 4 sampai 6 angka dimasukkan dengan tombol besar, dan tombol Hapus menghapus satu digit. | Perlu uji |
| F1.3 PIN salah menampilkan "PIN salah" dan mengosongkan kolom. | Ada |
| F1.4 Lima kali salah berturut-turut mengunci akun 5 menit dan menampilkan pesan terkunci. | Ada (logika diuji) |
| F1.5 Setelah jeda, lima kali salah berikutnya mengunci 10 menit. | Ada (logika diuji) |
| F1.6 Lima kali salah berikutnya menonaktifkan akun dan menampilkan "Hubungi admin". | Ada (logika diuji) |
| F1.7 Login berhasil mereset hitungan salah dan tahap jeda. | Ada (logika diuji) |
| F1.8 Sesi tetap aktif setelah halaman di-refresh selama tab masih terbuka. | Perlu uji |
| F1.9 Tombol Keluar menghapus sesi dan kembali ke layar kode warung. | Perlu uji |

## F2. Kasir satu layar
| Kriteria | Status |
|---|---|
| F2.1 Grid menampilkan maksimal 8 barang favorit. Barang tanpa foto memakai huruf pertama sebagai ikon. | Perlu uji |
| F2.2 Mengetuk kotak menambah satu unit ke keranjang. Mengetuk lagi menambah satu lagi. | Perlu uji |
| F2.3 Kolom cari menampilkan barang yang namanya atau barcodenya mengandung teks, tanpa membedakan huruf besar atau kecil. | Perlu uji |
| F2.4 Barang yang tidak ditemukan menampilkan pesan dan petunjuk menambah barang baru. | Perlu uji |
| F2.5 Keranjang menampilkan nama, jumlah, subtotal, dan tombol Hapus per baris. | Perlu uji |
| F2.6 Total diperbarui setiap ada perubahan keranjang. | Perlu uji |
| F2.7 Barang curah meminta jumlah pecahan (contoh 0,5 atau 1,25) dan total dibulatkan ke rupiah. | Perlu uji |

## F3. Tambah barang
| Kriteria | Status |
|---|---|
| F3.1 Nama, harga jual (lebih dari 0), dan jenis curah atau satuan wajib diisi. | Perlu uji |
| F3.2 Barang baru dengan barcode tersimpan dan bisa dicari berikutnya. | Perlu uji |
| F3.3 Setelah barang baru tersimpan, aplikasi menanyakan apakah mau mengambil foto. Foto boleh dilewati. | Perlu uji |
| F3.4 Maksimal 8 barang favorit. Barang baru otomatis menjadi favorit jika favorit belum penuh. | Ada (SQL) |
| F3.5 Scan barcode memakai kamera belakang jika browser mendukung. Jika tidak, pengguna mengetik nomor barcode. | Perlu uji |
| F3.6 Barcode yang sudah ada langsung menambah barang ke keranjang. | Perlu uji |

## F4. Foto barang
| Kriteria | Status |
|---|---|
| F4.1 Foto diambil dari kamera HP atau dipilih dari galeri. | Perlu uji |
| F4.2 Foto dikecilkan ke sisi terpanjang 400 px dan disimpan sebagai JPEG kualitas 80%. | Perlu uji |
| F4.3 Foto diunggah ke Worker lalu URL-nya disimpan ke barang. | Perlu uji |
| F4.4 Kegagalan unggah menampilkan pesan "Foto gagal diunggah. Cek koneksi." dan transaksi tetap bisa dilanjutkan. | Perlu uji |
| F4.5 Foto tidak dikirim saat offline. | Ada (perilaku, bukan fitur) |

## F5. Pembayaran
| Kriteria | Status |
|---|---|
| F5.1 Bayar sama dengan total: status "Lunas", tidak ada kembalian. | Perlu uji |
| F5.2 Bayar lebih: kembalian tampil dan pilihan cara kembalian wajib dipilih sebelum simpan. | Perlu uji |
| F5.3 Bayar kurang: status "Sisa dicatat sebagai hutang". Tanpa pelanggan, simpan ditolak dengan pesan. | Perlu uji |
| F5.4 Metode tunai atau QRIS statis dapat dipilih. QRIS hanya dicatat; aplikasi tidak menampilkan gambar QRIS. | Perlu uji |
| F5.5 Setelah simpan, keranjang kosong, uang diterima kosong, dan pesan konfirmasi tampil. | Perlu uji |

Catatan: F5.4 mengikat QRIS statis tanpa gambar QRIS. Gambar QRIS (kolom `qris_url`) belum dipakai UI.

## F6. Kembalian
| Kriteria | Status |
|---|---|
| F6.1 Contoh total 34.500 dibayar 35.000: kembalian 500 bisa dipilih ikhlas. Laci tidak berkurang. | Perlu uji |
| F6.2 Kembalian tunai mengurangi laci tunai saat tutup laci. | Perlu uji |
| F6.3 Kembalian saldo hanya bisa dipilih jika pelanggan sudah dipilih. Tombol nonaktif jika belum. | Perlu uji |
| F6.4 Kembalian barang menampilkan barang dengan harga persis sama dengan kembalian. Jika tidak ada, pesan "Tidak ada barang seharga ...". | Perlu uji |
| F6.5 Kembalian barang mengurangi stok barang pengganti sebanyak satu. | Perlu uji (SQL) |

## F7. Pelanggan dan hutang
| Kriteria | Status |
|---|---|
| F7.1 Pelanggan baru bisa ditambah dari kasir dengan nama dan HP opsional. | Perlu uji |
| F7.2 Daftar pelanggan menampilkan hutang atau saldo di sebelahnya. | Perlu uji |
| F7.3 Bayar hutang meminta jumlah dan cara bayar, lalu memperbarui daftar pelanggan. | Perlu uji |
| F7.4 Pembayaran hutang tunai ikut dihitung di tutup laci. | Ada (SQL) |

## F8. Tabung dan galon
| Kriteria | Status |
|---|---|
| F8.1 Pinjam mencatat tabung atau galon dibawa pelanggan. | Perlu uji |
| F8.2 Kembali mencatat tabung dikembalikan. Jumlah pinjaman tidak boleh negatif di daftar. | Perlu uji |
| F8.3 Daftar "Masih dipinjam" per pelanggan tampil setelah setiap pencatatan. | Perlu uji |
| F8.4 Pinjaman tidak mengubah stok. | Ada (desain) |

## F9. Stok
| Kriteria | Status |
|---|---|
| F9.1 Penjualan mengurangi stok. Barang curah mengurangi sesuai qty pecahan. | Ada (SQL) |
| F9.2 Stok boleh minus. Pemilik melihat "minus" di daftar stok dan ringkasan. | Perlu uji |
| F9.3 Batas minimum memunculkan "rendah" saat stok sama atau lebih kecil dari batas. | Ada (logika diuji) |
| F9.4 Opname meminta jumlah fisik dan alasan. Alasan kosong ditolak. | Perlu uji |
| F9.5 Pegawai tidak melihat stok, batas minimum, atau harga pokok. | Ada (SQL, tidak diuji di UI) |

## F10. Terima barang dan titipan
| Kriteria | Status |
|---|---|
| F10.1 Terima barang memilih pemasok atau "Milik warung", lalu menambah baris barang dengan jumlah dan harga pokok. | Perlu uji |
| F10.2 Simpan penerimaan menambah stok dan memperbarui harga pokok. | Perlu uji |
| F10.3 Barang dari pemasok ditandai sebagai titipan. | Ada (SQL) |
| F10.4 Pemilik bisa menambah pemasok dan mencatat setoran. | Perlu uji |
| F10.5 Utang pemasok tampil di daftar pemasok: harga pokok barang terjual dikurangi setoran. | Perlu uji |

## F11. Tutup laci
| Kriteria | Status |
|---|---|
| F11.1 Pengguna memasukkan uang fisik. Tutup pertama bisa mengisi modal awal. | Perlu uji |
| F11.2 Selisih dihitung dari seharusnya sejak tutup terakhir. | Ada (logika diuji) |
| F11.3 Pemilik melihat seharusnya dan selisih. | Perlu uji |
| F11.4 Pegawai hanya melihat pesan "Laci sudah ditutup". Selisih tampil jika pemilik mengizinkan. | Perlu uji |
| F11.5 Ringkasan pemilik menampilkan hitung dan selisih setiap laci hari ini. | Perlu uji |

## F12. Ringkasan pemilik
| Kriteria | Status |
|---|---|
| F12.1 Menampilkan total penjualan, masuk tunai, masuk QRIS, laba PPOB, laba titipan, ikhlas, dan total hutang. | Perlu uji |
| F12.2 Menampilkan jumlah barang stok minus dan stok rendah. | Perlu uji |
| F12.3 Angka mengikuti tanggal Asia/Jakarta. | Ada (SQL) |

## F13. Pengguna dan PIN
| Kriteria | Status |
|---|---|
| F13.1 Pemilik menambah pengguna dengan nama, peran, dan PIN awal. | Perlu uji |
| F13.2 Pemilik mereset PIN pengguna lain. | Perlu uji |
| F13.3 Pemilik mengaktifkan atau menonaktifkan tampil selisih untuk pegawai. | Perlu uji |
| F13.4 Pengguna mengganti PIN sendiri dengan memasukkan PIN lama. | Perlu uji |
| F13.5 Pemilik tidak bisa mengaktifkan kembali akun nonaktif dari aplikasi. | Ada (desain) |

## F14. Offline dan sinkron
| Kriteria | Status |
|---|---|
| F14.1 Transaksi saat offline disimpan di IndexedDB dan status menampilkan "Tersimpan di HP". | Perlu uji |
| F14.2 Transaksi terkirim otomatis saat online, dan status menampilkan jumlah yang belum terkirim. | Perlu uji |
| F14.3 Transaksi yang sama tidak tercatat dua kali setelah dikirim ulang. | Ada (SQL, perlu uji) |
| F14.4 Transaksi yang ditolak server tetap di antrean dengan catatan. | Ada (kode) |

Keterbatasan: aksi pemilik (ringkasan, stok, pemasok, pengguna, tutup laci dengan pemilik, dan terima barang) memanggil server langsung. Saat offline aksi ini gagal dengan pesan error, tidak masuk antrean.

## F15. Ping harian
| Kriteria | Status |
|---|---|
| F15.1 GitHub Actions memanggil `ping` setiap hari sekitar 08.00 WIB. | Perlu uji (setelah secret diisi) |
| F15.2 Kegagalan ping terlihat di tab Actions repo. | Ada |

## Di luar lingkup v1
- Cetak struk.
- Ubah atau hapus transaksi.
- Edit barang (nama, harga) setelah dibuat. Saat ini harga hanya bisa diset saat tambah barang.
- Edit atau hapus pelanggan dan pemasok.
- Laporan periode lebih dari satu hari.
- Ekspor data.
- Pengenalan barang dari foto.
- Verifikasi pembayaran QRIS.
- Retur barang ke pemasok.
