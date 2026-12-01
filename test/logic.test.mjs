import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hitungBaris, hitungTotal, hitungPembayaran, saldoPelanggan,
  stokAkhir, labaBaris, cobaPin, BATAS_PIN,
} from '../js/logic.js';

test('curah dengan qty pecahan dibulatkan ke rupiah', () => {
  assert.equal(hitungBaris(1.25, 14000), 17500);
  assert.equal(hitungBaris(0.3, 10001), 3000);
});

test('total keranjang campuran satuan dan curah', () => {
  assert.equal(hitungTotal([{ qty: 2, harga: 4500 }, { qty: 0.5, harga: 14000 }]), 16000);
});

test('bayar pas: lunas tanpa kembalian', () => {
  assert.deepEqual(hitungPembayaran({ total: 34500, bayar: 34500 }),
    { status: 'lunas', sisaHutang: 0, kembalian: 0, jenisKembalian: null });
});

test('kembalian 500 bisa diikhlaskan', () => {
  const r = hitungPembayaran({ total: 34500, bayar: 35000, jenisKembalian: 'ikhlas' });
  assert.equal(r.kembalian, 500);
  assert.equal(r.jenisKembalian, 'ikhlas');
});

test('kembalian wajib dipilih caranya', () => {
  assert.throws(() => hitungPembayaran({ total: 34500, bayar: 50000 }));
});

test('bayar kurang: sisa jadi hutang', () => {
  const r = hitungPembayaran({ total: 34500, bayar: 20000 });
  assert.equal(r.status, 'sebagian');
  assert.equal(r.sisaHutang, 14500);
});

test('saldo dari buku besar: positif hutang, negatif saldo', () => {
  assert.equal(saldoPelanggan([{ jumlah: 14500 }, { jumlah: 5000 }, { jumlah: -2000 }]), 17500);
});

test('stok dari riwayat, desimal tidak melenceng, minus diizinkan', () => {
  const mutasi = [{ qty: 5 }, { qty: -1.25 }, { qty: -0.25 }, { qty: -4 }];
  assert.equal(stokAkhir(mutasi), -0.5);
});

test('bagi hasil dari selisih harga jual dan pokok', () => {
  assert.equal(labaBaris({ hargaJual: 2000, hargaPokok: 1700, qty: 10 }), 3000);
});

test('PIN: 5 salah lalu jeda 5 menit', () => {
  const t0 = 1_000_000;
  let s = {};
  let r;
  for (let i = 0; i < 5; i++) {
    r = cobaPin(s, false, t0);
    s = r.state;
  }
  assert.equal(r.status, 'jeda');
  assert.equal(s.lockedUntil, t0 + BATAS_PIN[0].jeda);
  assert.equal(cobaPin(s, true, t0 + 1000).status, 'terkunci');
});

test('PIN: jeda 10 menit lalu nonaktif', () => {
  let s = { tahap: 1 };
  let r;
  for (let i = 0; i < 5; i++) { r = cobaPin(s, false, 0); s = r.state; }
  assert.equal(r.status, 'jeda');
  assert.equal(s.lockedUntil, BATAS_PIN[1].jeda);

  s = { ...s, lockedUntil: 0 };
  for (let i = 0; i < 5; i++) { r = cobaPin(s, false, 0); s = r.state; }
  assert.equal(r.status, 'nonaktif');
  assert.equal(cobaPin(s, true, 0).status, 'nonaktif');
});

test('PIN: login berhasil mereset hitungan salah', () => {
  let s = {};
  for (let i = 0; i < 3; i++) s = cobaPin(s, false, 0).state;
  assert.equal(s.gagal, 3);
  assert.equal(cobaPin(s, true, 0).state.gagal, 0);
});
