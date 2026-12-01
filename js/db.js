// Lapisan data: panggilan RPC ke Supabase + antrean offline di IndexedDB.
import { CONFIG } from './config.js';

const NAMA_DB = 'kasir-warung';
const STORE = 'antrean';

function buka() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(NAMA_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function jalankan(mode, fn) {
  const db = await buka();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => res(req.result);
    tx.onerror = () => rej(tx.error);
  });
}

export async function rpc(fn, args) {
  const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: CONFIG.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${CONFIG.SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  const teks = await res.text();
  if (!res.ok) {
    let pesan = teks;
    try { pesan = JSON.parse(teks).message || teks; } catch { /* bukan JSON */ }
    throw new Error(pesan);
  }
  return teks ? JSON.parse(teks) : null;
}

// Simpan dulu ke HP, lalu coba kirim. ID dibuat di klien, jadi kirim ulang aman.
export async function antre(fn, args) {
  await jalankan('readwrite', (s) => s.put({ id: crypto.randomUUID(), fn, args, dibuat: Date.now() }));
  return kirimAntrean();
}

export function jumlahAntrean() {
  return jalankan('readonly', (s) => s.count());
}

let sedangKirim = false;

export async function kirimAntrean() {
  if (sedangKirim || !navigator.onLine) return 0;
  sedangKirim = true;
  let terkirim = 0;
  try {
    const daftar = (await jalankan('readonly', (s) => s.getAll())).sort((a, b) => a.dibuat - b.dibuat);
    for (const item of daftar) {
      if (item.err) continue; // sudah ditolak server: tunggu ditinjau, jangan diulang terus
      try {
        await rpc(item.fn, item.args);
        await jalankan('readwrite', (s) => s.delete(item.id));
        terkirim++;
      } catch (e) {
        if (e instanceof TypeError) break; // jaringan putus: coba lagi nanti
        // Ditolak server: tetap di antrean dengan catatan, jangan dibuang diam-diam.
        await jalankan('readwrite', (s) => s.put({ ...item, err: e.message }));
      }
    }
  } finally {
    sedangKirim = false;
  }
  return terkirim;
}
