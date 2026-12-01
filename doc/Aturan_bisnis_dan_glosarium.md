# Aturan bisnis dan glosarium

## A. Aturan bisnis

### A1. Harga dan total
- Harga yang dipakai adalah harga jual di tabel barang saat transaksi disimpan. Server menghitung ulang total; harga dari perangkat tidak dipercaya.
- Barang satuan: total = qty × harga, qty bilangan bulat.
- Barang curah: qty boleh pecahan sampai tiga angka di belakang koma. Total = dibulatkan ke rupiah terdekat.

### A2. Pembayaran
- Uang diterima dicatat sebagai `bayar`.
- Bayar sama dengan total: lunas.
- Bayar kurang dari total: selisih menjadi `sisa_hutang`. Wajib memilih pelanggan.
- Bayar lebih dari total: selisih menjadi kembalian. Wajib memilih cara kembalian.
- Cara bayar: `tunai` atau `qris`. QRIS statis hanya dikonfirmasi kasir secara manual; aplikasi tidak memverifikasi pembayaran.

### A3. Kembalian
| Cara | Arti | Efek |
|---|---|---|
| tunai | Uang kembali | Mengurangi laci tunai. |
| ikhlas | Kembalian tidak diberikan | Tidak mengurangi laci. Tercatat di ringkasan sebagai "diikhlaskan". |
| saldo | Kembalian disimpan sebagai saldo pelanggan | Menambah saldo pelanggan. Hanya untuk pelanggan terpilih. |
| barang | Diganti barang seharga kembalian | Stok barang pengganti berkurang. Nilai harus sama persis dengan kembalian. |

### A4. Hutang pelanggan
- Buku besar pelanggan: angka positif = hutang, negatif = saldo.
- Hutang bertambah dari pembayaran kurang dan dari kembalian yang disimpan sebagai saldo (menjadi negatif).
- Bayar hutang mengurangi buku besar dan menambah kas jika metodenya tunai.
- Pembayaran hutang lebih besar dari hutang menjadi saldo.

### A5. Stok
- Setiap penjualan mengurangi stok. Restok dan penerimaan titipan menambah stok.
- Stok boleh minus. Pemilik diingatkan di ringkasan dan di daftar stok.
- Stok tidak pernah ditimpa; setiap perubahan tercatat sebagai riwayat dengan sebab.
- Opname: pemilik memasukkan jumlah fisik. Sistem mencatat selisih sebagai penyesuaian dengan alasan wajib.
- Pegawai tidak melihat angka stok, tanda stok rendah, atau harga pokok.

### A6. Titipan pemasok
- Barang titipan punya pemasok dan harga pokok.
- Penjualan titipan dicatat seperti penjualan biasa.
- Keuntungan warung = harga jual − harga pokok, per item.
- Utang ke pemasok = total harga pokok barang titipan yang terjual − setoran yang sudah dibayar.
- Setoran dicatat pemilik. Barang tidak laku ditukar pemasok dicatat sebagai penerimaan baru.

### A7. PPOB
- PPOB hanya dicatat: harga jual dan modal per transaksi.
- Laba PPOB = harga jual − modal. Tidak ada saldo PPOB dan tidak ada integrasi penyedia.

### A8. Tabung dan galon
- Pinjaman tabung dicatat per pelanggan dan per barang. Tanda plus = dipinjam, minus = dikembalikan.
- Pinjaman tidak mengubah stok. Stok tabung kosong atau isi dicatat sebagai barang sendiri bila diperlukan.

### A9. Laci dan tutup laci
- Setiap transaksi tunai tercatat atas nama pengguna yang melayani.
- Seharusnya = saldo awal + tunai masuk − tunai keluar sejak tutup terakhir.
- Tunai masuk = pembayaran tunai + pembayaran hutang tunai.
- Tunai keluar = kembalian tunai.
- Selisih = uang fisik yang dihitung − seharusnya. Negatif berarti kurang.
- Tutup pertama memakai modal awal yang dimasukkan.
- Selisih tampil ke pemilik. Ke pegawai hanya jika pemilik mengaktifkan opsi untuk pegawai itu.

### A10. Akses dan PIN
- Setiap pengguna punya PIN 4 sampai 6 angka.
- Lima kali salah: jeda 5 menit. Lima kali salah lagi setelah jeda: jeda 10 menit. Lima kali salah lagi: akun nonaktif.
- Login berhasil mereset hitungan salah dan tahap jeda.
- Akun nonaktif diaktifkan kembali oleh admin (pengembang) lewat SQL.
- Pemilik mengganti PIN pegawai. Pengguna mengganti PIN sendiri dengan memasukkan PIN lama.

### A11. Sesi
- Sesi berlaku 30 hari sejak login, atau sampai pengguna menekan Keluar.
- Token sesi disimpan di sessionStorage, sehingga hilang saat tab ditutup.

### A12. Duplikasi dan offline
- Setiap transaksi, pengiriman, setoran, dan tutup laci memakai UUID yang dibuat di perangkat.
- Mengirim ulang data yang sama tidak membuat data ganda.
- Data yang ditolak server tetap di antrean dengan catatan kesalahan dan tidak dibuang diam-diam.

## B. Glosarium
| Istilah | Arti |
|---|---|
| Warung | Usaha toko kecil tempat kasir ini dipakai. Setiap warung punya kode unik. |
| Kode warung | Kode pendek untuk masuk, misalnya `sumber-rejeki`. |
| Pengguna | Orang yang bisa masuk: pemilik atau pegawai. |
| Pemilik | Peran dengan akses penuh, termasuk ringkasan, stok, pemasok, dan pengguna. |
| Pegawai | Peran untuk melayani. Tidak melihat stok, harga pokok, atau selisih kecuali diizinkan. |
| Laci | Kas tunai yang dipegang satu pengguna. |
| Tutup laci | Proses menghitung uang fisik dan mencatat selisih. |
| Selisih | Uang fisik dikurangi uang yang seharusnya ada. |
| Ikhlas | Kembalian Rp kecil yang tidak diberikan kepada pelanggan. |
| Hutang | Uang pelanggan yang belum dibayar. |
| Saldo | Uang pelanggan yang tersimpan di warung. Lawan dari hutang. |
| Setoran | Uang yang dibayarkan warung ke pemasok. |
| Titipan | Barang milik pemasok yang dijual warung dengan bagi hasil selisih harga. |
| Harga pokok | Harga beli atau modal per satuan. |
| Curah | Barang dijual per berat atau volume, misalnya beras per kg. |
| Opname | Penghitungan stok fisik dan penyesuaian ke angka sistem. |
| Stok minus | Penjualan lebih banyak dari stok tercatat. Diizinkan, tetapi diberi peringatan. |
| PPOB | Pembayaran pulsa, token, atau tagihan. Di aplikasi ini hanya dicatat. |
| QRIS statis | Kode QR tetap milik warung. Pembayaran dikonfirmasi kasir secara manual. |
| Tabung / galon | Wadah isi ulang yang dipinjam pelanggan dan harus dikembalikan. |
| Antrean offline | Daftar transaksi yang disimpan di HP saat tidak ada koneksi. |
| RLS | Row Level Security. Aturan akses data di Supabase. |
| RPC | Fungsi database yang dipanggil aplikasi. |
