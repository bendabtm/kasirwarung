// Cloudflare Worker: terima foto barang dan simpan ke R2.
// Hanya sesi valid (cek_token di Supabase) yang boleh mengunggah.
export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOW_ORIGIN,
      'Access-Control-Allow-Methods': 'PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    const url = new URL(req.url);
    if (req.method !== 'PUT' || !url.pathname.startsWith('/foto/')) {
      return new Response('Tidak ditemukan', { status: 404, headers: cors });
    }

    const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
    if (!token) return new Response('Tidak diizinkan', { status: 401, headers: cors });

    const cek = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/cek_token`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_token: token }),
    }).then((r) => r.json()).catch(() => false);
    if (cek !== true) return new Response('Sesi tidak valid', { status: 401, headers: cors });

    const body = await req.arrayBuffer();
    if (body.byteLength === 0 || body.byteLength > 300_000) {
      return new Response('Ukuran foto tidak valid', { status: 413, headers: cors });
    }

    const key = url.pathname.slice('/foto/'.length).replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!key.endsWith('.jpg')) return new Response('Nama file tidak valid', { status: 400, headers: cors });

    await env.FOTO.put(key, body, { httpMetadata: { contentType: 'image/jpeg' } });
    return Response.json({ url: `${env.FOTO_PUBLIC_URL}/${key}` }, { headers: cors });
  },
};
