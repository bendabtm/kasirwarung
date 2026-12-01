import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPinValid, hitungSeharusnya, selisihLaci, stokMinus, stokRendah } from '../js/logic.js';

test('PIN harus 4 sampai 6 angka', () => {
  assert.equal(isPinValid('1234'), true);
  assert.equal(isPinValid('123456'), true);
  assert.equal(isPinValid('123'), false);
  assert.equal(isPinValid('1234567'), false);
  assert.equal(isPinValid('abcd'), false);
  assert.equal(isPinValid(null), false);
});

test('laci: seharusnya dari modal, tunai masuk, dan tunai keluar', () => {
  assert.equal(hitungSeharusnya({ modalAwal: 100000, tunaiMasuk: 50000, tunaiKeluar: 15500 }), 134500);
});

test('laci: selisih negatif jika uang kurang', () => {
  assert.equal(selisihLaci(134000, 134500), -500);
  assert.equal(selisihLaci(135000, 134500), 500);
  assert.equal(selisihLaci(134500, 134500), 0);
});

test('stok minus dan stok rendah', () => {
  assert.equal(stokMinus(-1), true);
  assert.equal(stokMinus(0), false);
  assert.equal(stokRendah(3, 5), true);
  assert.equal(stokRendah(10, 5), false);
  assert.equal(stokRendah(0, 0), false); // tanpa batas minimum tidak dianggap rendah
});
