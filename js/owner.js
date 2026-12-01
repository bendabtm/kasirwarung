// Layar pemilik dan layar bersama (terima barang, tutup laci, tabung).
import { rpc } from './db.js';
import { rupiah, stokMinus, stokRendah, isPinValid } from './logic.js';
import { esc, valTeks, valDigits, valDesimal } from './util.js';
import { unggahFoto } from './foto.js';

const appEl = () => document.getElementById('app');
const pesan = (t) => {
  const el = document.getElementById('pesan');
  if (el) el.textContent = t;
};

function kerangka(judul, ctx) {
  appEl().innerHTML = `
    <section class="kartu-lebar">
      <div class="bar-judul">
        <h2>${esc(judul)}</h2>
        <button class="sekunder" id="kembali-kasir">Kembali ke kasir</button>
      </div>
      <div id="isi"></div>
      <p id="pesan" class="pesan" role="status"></p>
    </section>`;
  document.getElementById('kembali-kasir').onclick = ctx.kasir;
  return document.getElementById('isi');
}

// ---------- layar pemilik ----------
export function layarPemilik(ctx) {
  const tabs = [['ringkasan', 'Ringkasan'], ['stok', 'Stok'], ['pemasok', 'Pemasok'], ['pengguna', 'Pengguna']];
  appEl().innerHTML = `
    <section class="kartu-lebar">
      <nav class="menu">
        ${tabs.map(([k, l]) => `<button class="sekunder" data-tab="${k}">${l}</button>`).join('')}
        <button class="sekunder" id="kembali-kasir">Kembali ke kasir</button>
      </nav>
      <div id="isi"></div>
      <p id="pesan" class="pesan" role="status"></p>
    </section>`;
  appEl().querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => bukaTab(b.dataset.tab, ctx);
  });
  document.getElementById('kembali-kasir').onclick = ctx.kasir;
  bukaTab('ringkasan', ctx);
}

async function bukaTab(tab, ctx) {
  const isi = document.getElementById('isi');
  pesan('');
  try {
    if (tab === 'ringkasan') return await ringkasan(ctx, isi);
    if (tab === 'stok') return await stok(ctx, isi);
    if (tab === 'pemasok') return await pemasok(ctx, isi);
    if (tab === 'pengguna') return await pengguna(ctx, isi);
  } catch (e) {
    pesan(e.message);
  }
}

async function ringkasan(ctx, isi) {
  const tgl = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const [r, daftarStok] = await Promise.all([
    rpc('ringkasan_harian', { p_token: ctx.token, p_tgl: tgl }),
    rpc('stok_ringkas', { p_token: ctx.token }),
  ]);
  const minus = daftarStok.filter((b) => stokMinus(b.stok)).length;
  const rendah = daftarStok.filter((b) => !stokMinus(b.stok) && stokRendah(b.stok, b.stok_min)).length;
  isi.innerHTML = `
    <h3>Hari ini (${esc(tgl)})</h3>
    <ul class="ringkas-list">
      <li>Total penjualan <strong>${rupiah(r.total_jual)}</strong></li>
      <li>Masuk tunai <strong>${rupiah(r.tunai)}</strong>, QRIS <strong>${rupiah(r.qris)}</strong></li>
      <li>Laba PPOB <strong>${rupiah(r.laba_ppob)}</strong></li>
      <li>Laba titipan <strong>${rupiah(r.laba_titipan)}</strong></li>
      <li>Kembalian diikhlaskan <strong>${rupiah(r.ikhlas)}</strong></li>
      <li>Total hutang pelanggan <strong>${rupiah(r.hutang_total)}</strong></li>
    </ul>
    <div class="peringatan-box">
      ${minus ? `<p>Stok minus: ${minus} barang.</p>` : ''}
      ${rendah ? `<p>Stok rendah: ${rendah} barang.</p>` : ''}
      ${!minus && !rendah ? '<p>Stok aman.</p>' : ''}
    </div>
    <h3>Tutup laci hari ini</h3>
    ${r.laci.length
      ? `<ul class="ringkas-list">${r.laci.map((l) => `
          <li>${esc(l.nama)}: hitung ${rupiah(l.hitung)}, selisih
            <strong>${l.selisih === 0 ? 'nol' : rupiah(l.selisih)}</strong></li>`).join('')}</ul>`
      : '<p>Belum ada tutup laci.</p>'}`;
}

async function stok(ctx, isi) {
  const daftar = await rpc('stok_ringkas', { p_token: ctx.token });
  isi.innerHTML = daftar.map((b) => {
    const minus = stokMinus(b.stok);
    const rendah = !minus && stokRendah(b.stok, b.stok_min);
    return `
      <div class="baris ${minus ? 'peringatan' : ''}">
        <span class="grow">${esc(b.nama)} <small>(${esc(b.kategori)})</small></span>
        <span>${Number(b.stok)} ${esc(b.satuan)}${minus ? ' minus' : rendah ? ' rendah' : ''}</span>
        <button class="kecil" data-aksi="opname" data-id="${esc(b.id)}" data-nama="${esc(b.nama)}">Opname</button>
        <button class="kecil" data-aksi="min" data-id="${esc(b.id)}" data-nama="${esc(b.nama)}">Batas min</button>
        <button class="kecil" data-aksi="foto" data-id="${esc(b.id)}" data-nama="${esc(b.nama)}">Foto</button>
      </div>`;
  }).join('') || '<p>Belum ada barang.</p>';

  isi.onclick = async (e) => {
    const b = e.target.closest('[data-aksi]');
    if (!b) return;
    const { aksi, id, nama } = b.dataset;
    try {
      if (aksi === 'opname') {
        const jawab = parseFloat((prompt(`Jumlah fisik ${nama}:`) || '').replace(',', '.'));
        if (Number.isNaN(jawab)) return;
        const alasan = (prompt('Alasan selisih (wajib):') || '').trim();
        if (!alasan) return pesan('Alasan wajib diisi');
        await rpc('opname', { p_token: ctx.token, p_data: { barang_id: id, hitung: jawab, alasan } });
      } else if (aksi === 'min') {
        const min = parseFloat((prompt(`Batas minimum ${nama}:`) || '').replace(',', '.'));
        if (Number.isNaN(min)) return;
        await rpc('set_stok_min', { p_token: ctx.token, p_barang: id, p_min: min });
      } else if (aksi === 'foto') {
        await unggahFoto({ id }, ctx.token);
      }
      stok(ctx, isi);
    } catch (err) {
      pesan(err.message);
    }
  };
}

async function pemasok(ctx, isi) {
  const daftar = await rpc('utang_pemasok_semua', { p_token: ctx.token });
  isi.innerHTML = `
    ${daftar.map((p) => `
      <div class="baris">
        <span class="grow">${esc(p.nama)}</span>
        <span>Utang ${rupiah(p.utang)}</span>
        <button class="kecil" data-aksi="setor" data-id="${esc(p.id)}" data-nama="${esc(p.nama)}">Setor</button>
      </div>`).join('') || '<p>Belum ada pemasok.</p>'}
    <button class="sekunder" data-aksi="tambah">Tambah pemasok</button>`;

  isi.onclick = async (e) => {
    const b = e.target.closest('[data-aksi]');
    if (!b) return;
    try {
      if (b.dataset.aksi === 'tambah') {
        const nama = (prompt('Nama pemasok:') || '').trim();
        if (!nama) return;
        await rpc('tambah_pemasok', { p_token: ctx.token, p_nama: nama });
      } else {
        const jumlah = parseInt((prompt(`Jumlah setoran untuk ${b.dataset.nama}:`) || '').replace(/\D/g, ''), 10);
        if (!(jumlah > 0)) return pesan('Jumlah harus angka lebih dari 0');
        await rpc('catat_setoran', {
          p_token: ctx.token,
          p_data: { id: crypto.randomUUID(), pemasok_id: b.dataset.id, jumlah },
        });
      }
      pemasok(ctx, isi);
    } catch (err) {
      pesan(err.message);
    }
  };
}

async function pengguna(ctx, isi) {
  const daftar = await rpc('daftar_semua_pengguna', { p_token: ctx.token });
  isi.innerHTML = `
    ${daftar.map((u) => `
      <div class="baris">
        <span class="grow">${esc(u.nama)} <small>(${esc(u.peran)}${u.nonaktif ? ', nonaktif' : ''})</small></span>
        <button class="kecil" data-aksi="pin" data-id="${esc(u.id)}" data-nama="${esc(u.nama)}">Reset PIN</button>
        <button class="kecil" data-aksi="selisih" data-id="${esc(u.id)}" data-tampil="${u.tampil_selisih}">
          ${u.tampil_selisih ? 'Sembunyikan selisih' : 'Tampilkan selisih'}
        </button>
      </div>`).join('')}
    <button class="sekunder" data-aksi="tambah">Tambah pengguna</button>
    <p class="pesan">Mengaktifkan kembali akun yang nonaktif dilakukan admin.</p>`;

  isi.onclick = async (e) => {
    const b = e.target.closest('[data-aksi]');
    if (!b) return;
    try {
      const aksi = b.dataset.aksi;
      if (aksi === 'pin') {
        const pin = (prompt(`PIN baru untuk ${b.dataset.nama} (4 sampai 6 angka):`) || '').trim();
        if (!isPinValid(pin)) return pesan('PIN harus 4 sampai 6 angka');
        await rpc('reset_pin', { p_token: ctx.token, p_pengguna: b.dataset.id, p_pin_baru: pin });
        pesan('PIN diganti');
      } else if (aksi === 'selisih') {
        const sekarang = b.dataset.tampil === 'true';
        await rpc('set_tampil_selisih', { p_token: ctx.token, p_pengguna: b.dataset.id, p_nilai: !sekarang });
        pengguna(ctx, isi);
      } else if (aksi === 'tambah') {
        const nama = (prompt('Nama pengguna:') || '').trim();
        if (!nama) return;
        const peran = (prompt('Peran: ketik pegawai atau pemilik', 'pegawai') || '').trim().toLowerCase();
        const pin = (prompt('PIN awal (4 sampai 6 angka):') || '').trim();
        if (!isPinValid(pin)) return pesan('PIN harus 4 sampai 6 angka');
        await rpc('tambah_pengguna', { p_token: ctx.token, p_nama: nama, p_peran: peran, p_pin: pin });
        pengguna(ctx, isi);
      }
    } catch (err) {
      pesan(err.message);
    }
  };
}

// ---------- terima barang (semua peran) ----------
export async function layarTerima(ctx) {
  const [daftarPemasok, barang] = await Promise.all([
    rpc('daftar_pemasok', { p_token: ctx.token }),
    rpc('ambil_barang', { p_token: ctx.token }),
  ]);
  const isi = kerangka('Terima barang', ctx);
  const baris = [];

  isi.innerHTML = `
    <label>Dari pemasok
      <select id="t-pemasok">
        <option value="">Milik warung</option>
        ${daftarPemasok.map((p) => `<option value="${esc(p.id)}">${esc(p.nama)}</option>`).join('')}
      </select>
    </label>
    <label>Barang
      <select id="t-barang">
        ${barang.map((b) => `<option value="${esc(b.id)}">${esc(b.nama)}</option>`).join('')}
      </select>
    </label>
    <div class="dua-kolom">
      <label>Jumlah <input id="t-qty" inputmode="decimal" autocomplete="off"></label>
      <label>Harga pokok per satuan <input id="t-harga" inputmode="numeric" autocomplete="off"></label>
    </div>
    <button class="sekunder" id="t-tambah">Tambah ke daftar</button>
    <ul id="t-daftar" class="keranjang"></ul>
    <button class="besar utama" id="t-simpan">Simpan penerimaan</button>`;

  const gambar = () => {
    document.getElementById('t-daftar').innerHTML = baris.map((r, i) => `
      <li><span>${esc(r.nama)} x ${r.qty}</span><span>${rupiah(r.harga)}</span>
        <button class="kecil" data-hapus="${i}">Hapus</button></li>`).join('') || '<li>Belum ada barang</li>';
  };

  document.getElementById('t-tambah').onclick = () => {
    const id = document.getElementById('t-barang').value;
    const b = barang.find((x) => x.id === id);
    const qty = valDesimal('t-qty');
    const harga = parseInt(valDigits('t-harga'), 10);
    if (!b) return pesan('Pilih barang');
    if (!(qty > 0)) return pesan('Jumlah harus lebih dari 0');
    if (Number.isNaN(harga) || harga < 0) return pesan('Isi harga pokok');
    baris.push({ barang_id: id, nama: b.nama, qty: Math.round(qty * 1000) / 1000, harga });
    document.getElementById('t-qty').value = '';
    document.getElementById('t-harga').value = '';
    pesan('');
    gambar();
  };

  document.getElementById('t-daftar').onclick = (e) => {
    const b = e.target.closest('[data-hapus]');
    if (!b) return;
    baris.splice(Number(b.dataset.hapus), 1);
    gambar();
  };

  document.getElementById('t-simpan').onclick = async () => {
    if (!baris.length) return pesan('Belum ada barang di daftar');
    try {
      await rpc('catat_pengiriman', {
        p_token: ctx.token,
        p_data: {
          id: crypto.randomUUID(),
          pemasok_id: document.getElementById('t-pemasok').value || null,
          items: baris.map((r) => ({ barang_id: r.barang_id, qty: r.qty, harga_pokok: r.harga })),
        },
      });
      baris.length = 0;
      gambar();
      pesan('Penerimaan tersimpan');
    } catch (e) {
      pesan(e.message);
    }
  };
  gambar();
}

// ---------- tutup laci (semua peran) ----------
export function layarTutup(ctx) {
  const isi = kerangka('Tutup laci', ctx);
  isi.innerHTML = `
    <p>Hitung uang tunai di laci, lalu isi jumlahnya.</p>
    <label>Uang tunai di laci <input id="l-hitung" inputmode="numeric" autocomplete="off"></label>
    <label>Modal awal laci (hanya untuk tutup pertama) <input id="l-modal" inputmode="numeric" autocomplete="off"></label>
    <label>Alasan jika ada selisih <input id="l-alasan" autocomplete="off"></label>
    <button class="besar utama" id="l-simpan">Tutup laci</button>`;

  document.getElementById('l-simpan').onclick = async () => {
    const hitungTeks = valDigits('l-hitung');
    if (!hitungTeks) return pesan('Isi jumlah uang di laci');
    try {
      const r = await rpc('tutup_laci', {
        p_token: ctx.token,
        p_data: {
          id: crypto.randomUUID(),
          hitung: parseInt(hitungTeks, 10),
          modal: parseInt(valDigits('l-modal'), 10) || 0,
          alasan: valTeks('l-alasan') || null,
        },
      });
      if (r.selisih === null) pesan('Laci sudah ditutup.');
      else if (r.selisih === 0) pesan('Laci sudah ditutup. Tidak ada selisih.');
      else pesan(`Laci ditutup. Selisih ${rupiah(r.selisih)}.`);
    } catch (e) {
      pesan(e.message);
    }
  };
}

// ---------- pinjam / kembali tabung (semua peran) ----------
export async function layarTabung(ctx) {
  const [pelanggan, barang] = await Promise.all([
    rpc('ambil_pelanggan', { p_token: ctx.token }),
    rpc('ambil_barang', { p_token: ctx.token }),
  ]);
  const isi = kerangka('Pinjam / kembali tabung', ctx);
  const tabung = barang.filter((b) => b.kategori === 'galon' || b.kategori === 'lpg');

  if (!pelanggan.length) {
    isi.innerHTML = '<p>Belum ada pelanggan. Tambah pelanggan dari kasir dulu.</p>';
    return;
  }
  isi.innerHTML = `
    <label>Pelanggan
      <select id="b-pel">${pelanggan.map((p) => `<option value="${esc(p.id)}">${esc(p.nama)}</option>`).join('')}</select>
    </label>
    <label>Galon atau tabung
      <select id="b-barang">${tabung.map((b) => `<option value="${esc(b.id)}">${esc(b.nama)}</option>`).join('')}</select>
    </label>
    <label>Aksi
      <select id="b-arah">
        <option value="pinjam">Dibawa pulang (pinjam)</option>
        <option value="kembali">Dikembalikan</option>
      </select>
    </label>
    <label>Jumlah <input id="b-qty" inputmode="numeric" value="1"></label>
    <button class="besar utama" id="b-simpan">Catat</button>
    <div id="b-daftar" class="ringkas-list"></div>`;

  const muat = async () => {
    const pel = document.getElementById('b-pel').value;
    const daftar = await rpc('pinjaman_pelanggan', { p_token: ctx.token, p_pelanggan: pel });
    document.getElementById('b-daftar').innerHTML = daftar.length
      ? `<p>Masih dipinjam:</p><ul>${daftar.map((d) => `<li>${esc(d.nama)}: ${Number(d.qty)}</li>`).join('')}</ul>`
      : '<p>Tidak ada tabung yang dipinjam.</p>';
  };
  document.getElementById('b-pel').onchange = () => muat().catch((e) => pesan(e.message));
  muat().catch((e) => pesan(e.message));

  document.getElementById('b-simpan').onclick = async () => {
    const qty = parseInt(valDigits('b-qty'), 10);
    if (!(qty > 0)) return pesan('Jumlah harus lebih dari 0');
    const arah = document.getElementById('b-arah').value;
    try {
      await rpc('catat_tabung', {
        p_token: ctx.token,
        p_data: {
          id: crypto.randomUUID(),
          pelanggan_id: document.getElementById('b-pel').value,
          barang_id: document.getElementById('b-barang').value,
          qty: arah === 'pinjam' ? qty : -qty,
        },
      });
      pesan('Tercatat');
      muat();
    } catch (e) {
      pesan(e.message);
    }
  };
}
