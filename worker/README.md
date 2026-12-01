# Worker foto (R2)

1. Buat bucket R2 bernama `kasir-foto`. Aktifkan akses publik (custom domain atau r2.dev) untuk membaca foto.
2. Isi `wrangler.toml`: URL Supabase, anon key, URL publik R2, dan origin Pages.
3. Deploy: `npx wrangler deploy` dari folder `worker/`.
4. Salin URL Worker ke `FOTO_WORKER_URL` di `js/config.js`.

Worker hanya menerima PUT ke `/foto/<nama>.jpg` dengan header `Authorization: Bearer <token sesi>`.
