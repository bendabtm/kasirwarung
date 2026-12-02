-- Jalankan SETELAH 02-lengkap.sql.
-- Memasang barcode ke barang yang sudah ada, supaya scan saat belanja bisa menemukannya.
create or replace function set_barcode(p_token text, p_barang uuid, p_barcode text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c record; bc text := nullif(trim(p_barcode), '');
begin
  select * into c from ctx_dari_token(p_token);
  if not found then raise exception 'Sesi habis. Masuk lagi.'; end if;
  if bc is null then raise exception 'Barcode tidak boleh kosong'; end if;
  if exists (select 1 from barang where warung_id = c.warung_id and barcode = bc and id <> p_barang) then
    raise exception 'Barcode ini sudah dipakai barang lain';
  end if;
  update barang set barcode = bc where id = p_barang and warung_id = c.warung_id;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function set_barcode(text, uuid, text) to anon;
