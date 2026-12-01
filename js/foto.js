// Foto barang: kamera -> kecilkan di browser -> unggah ke Worker -> Worker simpan ke R2.
import { CONFIG } from './config.js';
import { rpc } from './db.js';

function pilihFile() {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.capture = 'environment';
    inp.onchange = () => res(inp.files[0] || null);
    inp.click();
  });
}

async function kecilkan(file, maks = 400) {
  const bmp = await createImageBitmap(file);
  const skala = Math.min(1, maks / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * skala);
  const h = Math.round(bmp.height * skala);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.8));
}

// Mengembalikan URL foto, atau null jika dibatalkan. Butuh koneksi.
export async function unggahFoto(barang, token) {
  const file = await pilihFile();
  if (!file) return null;
  const blob = await kecilkan(file);
  const key = `${barang.id}-${crypto.randomUUID()}.jpg`;
  const res = await fetch(`${CONFIG.FOTO_WORKER_URL}/foto/${key}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/jpeg' },
    body: blob,
  });
  if (!res.ok) throw new Error('Foto gagal diunggah. Cek koneksi.');
  const { url } = await res.json();
  await rpc('set_foto', { p_token: token, p_barang: barang.id, p_url: url });
  return url;
}
