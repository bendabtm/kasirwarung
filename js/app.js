import { rpc, antre, kirimAntrean, jumlahAntrean } from './db.js';
import { hitungTotal, hitungPembayaran, rupiah, bulat, JENIS_KEMBALIAN, isPinValid } from './logic.js';
import { esc, valDigits } from './util.js';
import { unggahFoto } from './foto.js';
import { layarPemilik, layarTerima, layarTutup, layarTabung } from './owner.js';

const app = document.getElementById('app');
const statusEl = document.getElementById('status');

let token = sessionStorage.getItem('token');
let kode = localStorage.getItem('kode') || '';
let saya = null;            // { nama, peran }
let barang = [];
let pelanggan = [];
let cart = [];
let jenisKemb = null;

// ---------- status ----------
async function perbaruiStatus() {
  const n = await jumlahAntrean().catch(() => 0);
  statusEl.textContent = n ? `Belum terkirim: ${n}` : navigator.onLine ? 'Online' : 'Offline';
}
window.addEventListener('online', async () => { await kirimAntrean(); perbaruiStatus(); });
window.addEventListener('offline', perbaruiStatus);
setInterval(async () => { await kirimAntrean(); perbaruiStatus(); }, 60_000);

// ---------- masuk ----------
function layarKode(pesanAwal = '') {
  app.innerHTML = `
    <section class="kartu">
      <h1>Masuk warung</h1>
      <form id="f-kode" class="stack">
        <label>Kode warung
          <input id="kode" value="${esc(kode)}" autocomplete="off" required>
        </label>
        <button class="besar utama">Lanjut</button>
      </form>
      <p class="pesan">${esc(pesanAwal)}</p>
    </section>`;
  document.getElementById('f-kode').onsubmit = async (e) => {
    e.preventDefault();
    kode = document.getElementById('kode').value.trim().toLowerCase();
    localStorage.setItem('kode', kode);
    try {
      pilihPengguna(await rpc('daftar_pengguna', { p_kode: kode }));
    } catch (err) {
      layarKode(err.message);
    }
  };
}

function pilihPengguna(daftar) {
  if (!daftar.length) return layarKode('Warung tidak ditemukan');
  app.innerHTML = `
    <section class="kartu">
      <h1>Siapa yang jaga?</h1>
      <div class="grid-orang">
        ${daftar.map((u) => `<button class="besar" data-id="${esc(u.id)}" data-nama="${esc(u.nama)}">${esc(u.nama)}</button>`).join('')}
      </div>
      <button class="sekunder" id="ganti">Ganti warung</button>
    </section>`;
  app.querySelectorAll('[data-id]').forEach((b) => {
    b.onclick = () => layarPin(b.dataset.id, b.dataset.nama);
  });
  document.getElementById('ganti').onclick = () => layarKode();
}

function layarPin(id, nama) {
  let pin = '';

  const tampil = (pesanTeks = '') => {
    app.innerHTML = `
      <section class="kartu">
        <h1>PIN ${esc(nama)}</h1>
        <div class="titik" aria-label="${pin.length} digit dimasukkan">${'●'.repeat(pin.length)}${'○'.repeat(6 - pin.length)}</div>
        <div class="tombol-pin">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button class="besar" data-k="${k}">${k}</button>`).join('')}
          <button class="besar" data-k="hapus">Hapus</button>
          <button class="besar" data-k="0">0</button>
          <button class="besar utama" data-k="masuk">Masuk</button>
        </div>
        <button class="sekunder" id="kembali">Kembali</button>
        <p class="pesan" role="status">${esc(pesanTeks)}</p>
      </section>`;
    app.querySelectorAll('[data-k]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.k;
        if (k === 'hapus') { pin = pin.slice(0, -1); return tampil(); }
        if (k === 'masuk') return coba();
        if (pin.length < 6) pin += k;
        tampil();
      };
    });
    document.getElementById('kembali').onclick = () => layarKode();
  };

  async function coba() {
    try {
      const r = await rpc('masuk', { p_kode: kode, p_pengguna: id, p_pin: pin });
      if (!r.ok) {
        pin = '';
        return tampil(r.pesan);
      }
      token = r.token;
      sessionStorage.setItem('token', token);
      await layarKasir();
    } catch (err) {
      pin = '';
      tampil(err.message);
    }
  }

  tampil();
}

// ---------- kasir ----------
async function muatData() {
  [barang, pelanggan] = await Promise.all([
    rpc('ambil_barang', { p_token: token }),
    rpc('ambil_pelanggan', { p_token: token }),
  ]);
}

async function layarKasir() {
  try {
    saya = await rpc('saya', { p_token: token });
    await muatData();
  } catch {
    token = null;
    sessionStorage.removeItem('token');
    return layarKode('Sesi habis. Masuk lagi.');
  }

  const ctx = { token, kasir: () => layarKasir() };
  app.innerHTML = `
    <nav class="menu" aria-label="Menu">
      <button class="sekunder" data-menu="terima">Terima barang</button>
      <button class="sekunder" data-menu="tutup">Tutup laci</button>
      <button class="sekunder" data-menu="tabung">Tabung</button>
      <button class="sekunder" data-menu="hutang">Bayar hutang</button>
      <button class="sekunder" data-menu="pin">Ganti PIN</button>
      ${saya.peran === 'pemilik' ? '<button class="sekunder" data-menu="pemilik">Pemilik</button>' : ''}
      <button class="sekunder" data-menu="keluar">Keluar</button>
    </nav>
    <div class="kasir">
      <div class="kiri">
        <div class="bar-atas">
          <input id="cari" type="search" placeholder="Ketik nama barang" autocomplete="off" aria-label="Cari barang">
          <button class="sekunder" id="scan">Scan barcode</button>
        </div>
        <div id="grid" class="grid-barang"></div>
        <button class="sekunder" id="tambah-barang">Tambah barang baru</button>
      </div>
      <div class="kanan">
        <h2>Belanja</h2>
        <ul id="keranjang" class="keranjang"></ul>
        <p class="total">Total <strong id="total"></strong></p>
        <label>Uang diterima
          <input id="bayar" inputmode="numeric" autocomplete="off">
        </label>
        <label>Cara bayar
          <select id="metode">
            <option value="tunai">Tunai</option>
            <option value="qris">QRIS statis</option>
          </select>
        </label>
        <label>Pelanggan
          <select id="pel"></select>
        </label>
        <button class="sekunder" id="tambah-pel">Tambah pelanggan baru</button>
        <div id="kemb"></div>
        <p id="ringkas" class="pesan" role="status"></p>
        <button class="besar utama" id="simpan">Simpan transaksi</button>
        <p id="pesan" class="pesan" role="status"></p>
      </div>
    </div>
    <p class="pesan">Masuk sebagai ${esc(saya.nama)}</p>`;

  isiPelanggan();
  gambarGrid('');
  gambarKeranjang();
  gambarRingkas();
  perbaruiStatus();

  app.querySelectorAll('[data-menu]').forEach((b) => {
    b.onclick = () => menu(b.dataset.menu, ctx);
  });
  document.getElementById('cari').oninput = (e) => gambarGrid(e.target.value);
  document.getElementById('grid').onclick = (e) => {
    const b = e.target.closest('[data-id]');
    if (b) tambahKeCart(b.dataset.id);
  };
  document.getElementById('scan').onclick = () => scanBarcode().catch((e) => pesanKasir(e.message));
  document.getElementById('tambah-barang').onclick = () => tambahBaru().catch((e) => pesanKasir(e.message));
  document.getElementById('tambah-pel').onclick = () => tambahPelanggan().catch((e) => pesanKasir(e.message));
  document.getElementById('keranjang').onclick = (e) => {
    const b = e.target.closest('[data-hapus]');
    if (!b) return;
    cart.splice(Number(b.dataset.hapus), 1);
    gambarKeranjang();
    gambarRingkas();
  };
  document.getElementById('bayar').oninput = gambarRingkas;
  document.getElementById('metode').onchange = gambarRingkas;
  document.getElementById('pel').onchange = gambarRingkas;
  document.getElementById('kemb').onclick = (e) => {
    const b = e.target.closest('[data-jenis]');
    if (!b || b.disabled) return;
    jenisKemb = b.dataset.jenis;
    gambarRingkas();
  };
  document.getElementById('simpan').onclick = () => simpanTransaksi().catch((e) => pesanKasir(e.message));
}

async function menu(aksi, ctx) {
  pesanKasir('');
  try {
    if (aksi === 'terima') return layarTerima(ctx);
    if (aksi === 'tutup') return layarTutup(ctx);
    if (aksi === 'tabung') return layarTabung(ctx);
    if (aksi === 'pemilik') return layarPemilik(ctx);
    if (aksi === 'pin') return gantiPin();
    if (aksi === 'hutang') return bayarHutang();
    if (aksi === 'keluar') {
      token = null;
      sessionStorage.removeItem('token');
      cart = [];
      return layarKode();
    }
  } catch (e) {
    pesanKasir(e.message);
  }
}

async function gantiPin() {
  const lama = (prompt('PIN lama:') || '').trim();
  const baru = (prompt('PIN baru (4 sampai 6 angka):') || '').trim();
  if (!isPinValid(baru)) return pesanKasir('PIN baru harus 4 sampai 6 angka');
  const r = await rpc('ubah_pin', { p_token: token, p_pin_lama: lama, p_pin_baru: baru });
  pesanKasir(r.ok ? 'PIN sudah diganti' : r.pesan);
}

async function bayarHutang() {
  const pelId = document.getElementById('pel').value;
  if (!pelId) return pesanKasir('Pilih pelanggan dulu');
  const jumlah = parseInt((prompt('Jumlah yang dibayar (angka):') || '').replace(/\D/g, ''), 10);
  if (!(jumlah > 0)) return pesanKasir('Jumlah harus lebih dari 0');
  const metode = (prompt('Cara bayar: tunai atau qris', 'tunai') || 'tunai').trim().toLowerCase();
  if (!['tunai', 'qris'].includes(metode)) return pesanKasir('Pilih tunai atau qris');
  await rpc('bayar_hutang', {
    p_token: token,
    p_data: { id: crypto.randomUUID(), pelanggan_id: pelId, jumlah, metode },
  });
  await muatData();
  isiPelanggan();
  gambarRingkas();
  pesanKasir('Pembayaran hutang tercatat');
}

function isiPelanggan() {
  const sel = document.getElementById('pel');
  const nilaiLama = sel.value;
  sel.innerHTML = `<option value="">Tanpa pelanggan</option>` + pelanggan
    .map((p) => `<option value="${esc(p.id)}">${esc(p.nama)} (${p.hutang >= 0 ? 'hutang ' : 'saldo '}${rupiah(Math.abs(p.hutang))})</option>`)
    .join('');
  sel.value = nilaiLama;
}

// Grid menampilkan barang favorit. Saat dicari, tampil semua yang cocok.
function gambarGrid(filter) {
  const kata = filter.trim().toLowerCase();
  const daftar = kata
    ? barang.filter((b) => `${b.nama} ${b.barcode || ''}`.toLowerCase().includes(kata))
    : barang.filter((b) => b.favorit).slice(0, 8);
  document.getElementById('grid').innerHTML = daftar.length
    ? daftar.map((b) => `
        <button class="kotak" data-id="${esc(b.id)}">
          ${b.foto_url
            ? `<img src="${esc(b.foto_url)}" alt="">`
            : `<span class="ikon" aria-hidden="true">${esc(b.nama.charAt(0).toUpperCase())}</span>`}
          <span class="nama">${esc(b.nama)}</span>
          <span class="harga">${rupiah(b.harga_jual)}${b.curah ? ' / ' + esc(b.satuan) : ''}</span>
        </button>`).join('')
    : `<p class="pesan">Barang tidak ditemukan. Tekan "Tambah barang baru".</p>`;
}

function gambarKeranjang() {
  const ul = document.getElementById('keranjang');
  ul.innerHTML = cart.length
    ? cart.map((i, idx) => `
        <li>
          <span>${esc(i.nama)} x ${i.qty}${i.curah ? ' ' + esc(i.satuan) : ''}</span>
          <span>${rupiah(bulat(i.qty * i.harga))}</span>
          <button class="kecil" data-hapus="${idx}">Hapus</button>
        </li>`).join('')
    : `<li>Belum ada barang</li>`;
  document.getElementById('total').textContent = rupiah(hitungTotal(cart));
}

function bayarDiterima() {
  return parseInt(valDigits('bayar'), 10) || 0;
}

function gambarRingkas() {
  const total = hitungTotal(cart);
  const bayar = bayarDiterima();
  const pelId = document.getElementById('pel').value;
  let hp;
  try {
    hp = hitungPembayaran({ total, bayar, jenisKembalian: jenisKemb });
  } catch {
    hp = { status: 'lunas', sisaHutang: 0, kembalian: Math.max(bayar - total, 0), jenisKembalian: null };
  }

  const kembDiv = document.getElementById('kemb');
  if (hp.kembalian > 0) {
    const label = { tunai: 'Tunai', barang: 'Ganti barang', ikhlas: 'Ikhlas', saldo: 'Simpan saldo' };
    let html = `
      <p>Kembalian ${rupiah(hp.kembalian)}, diberikan sebagai:</p>
      <div class="pilih-kemb">
        ${JENIS_KEMBALIAN.map((j) => `
          <button class="besar ${jenisKemb === j ? 'utama' : ''}" data-jenis="${j}"
            ${j === 'saldo' && !pelId ? 'disabled' : ''}>${label[j]}</button>`).join('')}
      </div>`;
    if (jenisKemb === 'barang') {
      const cocok = barang.filter((b) => !b.curah && Number(b.harga_jual) === hp.kembalian);
      html += cocok.length
        ? `<label>Barang pengganti
             <select id="kemb-barang">${cocok.map((b) => `<option value="${esc(b.id)}">${esc(b.nama)}</option>`).join('')}</select>
           </label>`
        : `<p class="pesan">Tidak ada barang seharga ${rupiah(hp.kembalian)}.</p>`;
    }
    kembDiv.innerHTML = html;
  } else {
    kembDiv.innerHTML = '';
  }

  const ringkas = document.getElementById('ringkas');
  if (!cart.length) ringkas.textContent = '';
  else if (hp.sisaHutang > 0) ringkas.textContent = `Sisa ${rupiah(hp.sisaHutang)} dicatat sebagai hutang${pelId ? '' : '. Pilih pelanggan dulu.'}`;
  else if (hp.kembalian > 0) ringkas.textContent = `Lunas. Kembalian ${rupiah(hp.kembalian)}.`;
  else ringkas.textContent = 'Lunas.';
}

function pesanKasir(teks) {
  document.getElementById('pesan').textContent = teks;
}

function tambahKeCart(id) {
  const b = barang.find((x) => x.id === id);
  if (!b) return;
  let qty = 1;
  if (b.curah) {
    const isi = prompt(`Berapa ${b.satuan}? Contoh: 0.5 atau 1.25`);
    qty = parseFloat((isi || '').replace(',', '.'));
    if (!(qty > 0)) return pesanKasir('Jumlah harus lebih dari 0');
    qty = Math.round(qty * 1000) / 1000;
  }
  const ada = cart.find((i) => i.id === id);
  if (ada) ada.qty = Math.round((ada.qty + qty) * 1000) / 1000;
  else cart.push({ id: b.id, nama: b.nama, harga: b.harga_jual, qty, satuan: b.satuan, curah: b.curah });
  pesanKasir('');
  gambarKeranjang();
  gambarRingkas();
}

// Pemindai memakai ZXing (dimuat sekali). BarcodeDetector tidak tersedia di
// Chrome desktop dan Safari, jadi tidak lagi dijadikan satu-satunya jalur.
const ZXING_URL = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';

function muatZxing() {
  if (window.ZXing) return Promise.resolve(window.ZXing);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = ZXING_URL;
    s.onload = () => res(window.ZXing);
    s.onerror = () => rej(new Error('Pemindai barcode tidak bisa dimuat. Cek koneksi.'));
    document.head.append(s);
  });
}

async function scanBarcode() {
  const wrap = document.createElement('div');
  wrap.className = 'scan';
  const video = document.createElement('video');
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  const batal = document.createElement('button');
  batal.className = 'besar';
  batal.textContent = 'Batal';
  wrap.append(video, batal);
  document.body.append(wrap);

  let selesai = false;
  let controls = null;
  const tutup = () => {
    selesai = true;
    if (controls) controls.stop();
    wrap.remove();
  };
  batal.onclick = tutup;

  try {
    const ZX = await muatZxing();
    const reader = new ZX.BrowserMultiFormatReader();
    controls = await reader.decodeFromConstraints(
      { video: { facingMode: 'environment' } },
      video,
      (hasil) => {
        if (!hasil || selesai) return;
        const teks = hasil.getText();
        tutup();
        Promise.resolve()
          .then(() => kodeMasuk(teks))
          .catch((e) => pesanKasir(e.message));
      },
    );
    if (selesai) controls.stop();
  } catch (e) {
    tutup();
    // Kamera ditolak atau tidak ada: pengguna tetap bisa mengetik nomor barcode.
    const kodeIsi = prompt(`Kamera tidak bisa dibuka (${e.message}). Ketik nomor barcode:`);
    return kodeMasuk(kodeIsi);
  }
}

function kodeMasuk(kodeBarang) {
  if (!kodeBarang) return;
  const b = barang.find((x) => x.barcode === kodeBarang);
  if (b) return tambahKeCart(b.id);
  return barcodeBelumTerdaftar(kodeBarang);
}

// Barcode tidak dikenal: bisa dipasang ke barang yang sudah ada, atau jadi barang baru.
async function barcodeBelumTerdaftar(kodeBarang) {
  const pasang = confirm(
    `Barcode ${kodeBarang} belum terdaftar.\n\nOK = pasang ke barang yang sudah ada.\nBatal = tambah sebagai barang baru.`,
  );
  if (pasang) return pasangBarcode(kodeBarang);
  return tambahBaru(kodeBarang);
}

async function pasangBarcode(kodeBarang) {
  const cari = (prompt('Ketik nama barang yang sudah ada:') || '').trim().toLowerCase();
  if (!cari) return;
  const cocok = barang.filter((b) => b.nama.toLowerCase().includes(cari));
  if (!cocok.length) return pesanKasir('Barang tidak ditemukan. Coba nama lain.');

  let pilih = cocok[0];
  if (cocok.length > 1) {
    const daftar = cocok.map((b, i) => `${i + 1}. ${b.nama}`).join('\n');
    const n = parseInt(prompt(`Pilih nomor barang:\n${daftar}`) || '', 10);
    pilih = cocok[n - 1];
    if (!pilih) return;
  }
  if (!confirm(`Pasang barcode ${kodeBarang} ke ${pilih.nama}?`)) return;

  await rpc('set_barcode', { p_token: token, p_barang: pilih.id, p_barcode: kodeBarang });
  pilih.barcode = kodeBarang;
  tambahKeCart(pilih.id);
  pesanKasir(`Barcode dipasang ke ${pilih.nama} dan sudah masuk belanja.`);
}

async function tambahBaru(barcode = null) {
  const nama = prompt('Nama barang:');
  if (!nama) return;
  const harga = parseInt((prompt('Harga jual (angka saja):') || '').replace(/\D/g, ''), 10);
  if (!(harga > 0)) return pesanKasir('Harga harus angka lebih dari 0');
  const curah = confirm('Dijual per berat atau volume? OK = ya, Batal = satuan biasa');
  const satuan = curah ? (prompt('Satuan (contoh: kg, liter):', 'kg') || 'kg').trim() : 'pcs';
  const b = await rpc('tambah_barang', {
    p_token: token,
    p_data: { nama: nama.trim(), barcode, harga_jual: harga, curah, satuan, kategori: 'barang' },
  });
  barang.push(b);
  gambarGrid(document.getElementById('cari').value);
  pesanKasir(`${b.nama} ditambahkan`);
  if (confirm('Ambil foto barang sekarang?')) {
    await unggahFoto({ id: b.id }, token);
    await muatData();
    gambarGrid(document.getElementById('cari').value);
  }
}

async function tambahPelanggan() {
  const nama = prompt('Nama pelanggan:');
  if (!nama) return;
  const hp = prompt('Nomor HP (boleh kosong):') || null;
  const p = await rpc('tambah_pelanggan', { p_token: token, p_nama: nama.trim(), p_hp: hp });
  pelanggan.push({ ...p, hutang: 0 });
  isiPelanggan();
  document.getElementById('pel').value = p.id;
  gambarRingkas();
}

async function simpanTransaksi() {
  if (!cart.length) return pesanKasir('Belum ada barang');
  const total = hitungTotal(cart);
  const bayar = bayarDiterima();
  const pelId = document.getElementById('pel').value || null;
  const metode = document.getElementById('metode').value;

  let hp;
  try {
    hp = hitungPembayaran({ total, bayar, jenisKembalian: jenisKemb });
  } catch (e) {
    return pesanKasir(e.message);
  }
  if (hp.sisaHutang > 0 && !pelId) return pesanKasir('Pembayaran kurang. Pilih pelanggan untuk dicatat sebagai hutang.');
  if (hp.kembalian > 0 && jenisKemb === 'saldo' && !pelId) return pesanKasir('Saldo hanya bisa disimpan untuk pelanggan.');

  let kembaliBarang = null;
  if (hp.kembalian > 0 && jenisKemb === 'barang') {
    kembaliBarang = document.getElementById('kemb-barang')?.value || null;
    if (!kembaliBarang) return pesanKasir('Pilih barang pengganti kembalian');
  }

  const data = {
    id: crypto.randomUUID(),
    bayar,
    metode,
    pelanggan_id: pelId,
    jenis_kembalian: hp.kembalian > 0 ? jenisKemb : null,
    kembali_barang_id: kembaliBarang,
    kembali_qty: 1,
    items: cart.map((i) => ({ barang_id: i.id, qty: i.qty })),
  };

  await antre('simpan_transaksi', { p_token: token, p_data: data });

  cart = [];
  jenisKemb = null;
  document.getElementById('bayar').value = '';
  gambarKeranjang();
  gambarRingkas();
  pesanKasir(navigator.onLine ? 'Transaksi tersimpan' : 'Tersimpan di HP, akan terkirim saat online');
  if (navigator.onLine) {
    try { await muatData(); isiPelanggan(); } catch { /* biarkan data lama */ }
  }
  perbaruiStatus();
}

// ---------- start ----------
if (token) layarKasir();
else layarKode();
