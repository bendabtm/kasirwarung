// Logika murni: tanpa DOM, tanpa jaringan. Semua rupiah dalam bilangan bulat.

export const BATAS_PIN = [
  { gagalMaks: 5, jeda: 5 * 60 * 1000 },   // tahap 0: jeda 5 menit
  { gagalMaks: 5, jeda: 10 * 60 * 1000 },  // tahap 1: jeda 10 menit
  { gagalMaks: 5, nonaktif: true },        // tahap 2: akun nonaktif, admin yang mengaktifkan
];

export const JENIS_KEMBALIAN = ['tunai', 'barang', 'ikhlas', 'saldo'];

export function bulat(n) {
  return Math.round(Number(n) || 0);
}

export function rupiah(n) {
  return 'Rp ' + bulat(n).toLocaleString('id-ID');
}

export function hitungBaris(qty, harga) {
  return bulat(Number(qty) * Number(harga));
}

export function hitungTotal(items) {
  return items.reduce((s, i) => s + hitungBaris(i.qty, i.harga), 0);
}

// Bayar kurang dari total: selisihnya jadi hutang pelanggan.
// Bayar lebih: selisihnya kembalian dan wajib dipilih caranya.
export function hitungPembayaran({ total, bayar, jenisKembalian = null }) {
  const t = bulat(total);
  const b = bulat(bayar);
  if (b < t) {
    return { status: 'sebagian', sisaHutang: t - b, kembalian: 0, jenisKembalian: null };
  }
  const kembalian = b - t;
  if (kembalian === 0) {
    return { status: 'lunas', sisaHutang: 0, kembalian: 0, jenisKembalian: null };
  }
  if (!JENIS_KEMBALIAN.includes(jenisKembalian)) {
    throw new Error('Pilih cara kembalian: tunai, barang, ikhlas, atau saldo');
  }
  return { status: 'lunas', sisaHutang: 0, kembalian, jenisKembalian };
}

// Buku besar pelanggan: jumlah positif = hutang, negatif = saldo.
export function saldoPelanggan(mutasi) {
  return mutasi.reduce((s, m) => s + bulat(m.jumlah), 0);
}

// Stok dari riwayat mutasi. Desimal dibulatkan 3 angka (cukup untuk gram/mililiter).
export function stokAkhir(mutasi) {
  const s = mutasi.reduce((a, m) => a + Number(m.qty), 0);
  return Math.round(s * 1000) / 1000;
}

// Bagi hasil warung dari barang titipan: selisih harga jual dan harga pokok.
export function labaBaris({ hargaJual, hargaPokok, qty }) {
  return bulat((Number(hargaJual) - Number(hargaPokok)) * Number(qty));
}

// Aturan percobaan PIN. Mengembalikan status dan state baru.
// status: 'ok' | 'salah' | 'jeda' | 'terkunci' | 'nonaktif'
export function cobaPin(state, benar, now = Date.now()) {
  const s = { gagal: 0, tahap: 0, lockedUntil: 0, nonaktif: false, ...state };
  if (s.nonaktif) return { status: 'nonaktif', state: s };
  if (s.lockedUntil > now) return { status: 'terkunci', state: s };
  if (benar) {
    return { status: 'ok', state: { gagal: 0, tahap: 0, lockedUntil: 0, nonaktif: false } };
  }
  const gagal = s.gagal + 1;
  const aturan = BATAS_PIN[s.tahap];
  if (gagal < aturan.gagalMaks) {
    return { status: 'salah', state: { ...s, gagal } };
  }
  if (aturan.nonaktif) {
    return { status: 'nonaktif', state: { ...s, gagal: 0, nonaktif: true } };
  }
  return {
    status: 'jeda',
    state: { gagal: 0, tahap: s.tahap + 1, lockedUntil: now + aturan.jeda, nonaktif: false },
  };
}

// PIN wajib 4 sampai 6 angka.
export function isPinValid(pin) {
  return /^\d{4,6}$/.test(String(pin ?? ''));
}

// Saldo laci yang seharusnya = modal/saldo awal + tunai masuk - tunai keluar.
export function hitungSeharusnya({ modalAwal = 0, tunaiMasuk = 0, tunaiKeluar = 0 }) {
  return bulat(modalAwal) + bulat(tunaiMasuk) - bulat(tunaiKeluar);
}

// Selisih negatif = uang kurang, positif = uang lebih.
export function selisihLaci(hitung, seharusnya) {
  return bulat(hitung) - bulat(seharusnya);
}

export function stokMinus(stok) {
  return Number(stok) < 0;
}

// Rendah = ada batas minimum dan stok sudah sampai batas itu.
export function stokRendah(stok, min) {
  return Number(min) > 0 && Number(stok) <= Number(min);
}
