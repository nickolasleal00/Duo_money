-- Comprovantes passam a ser privados: só o dono acessa, por link temporário (signed URL).
-- As políticas de storage.objects "Users can view/upload/delete their own receipts"
-- (pasta = auth.uid()) já existem e passam a valer também para leitura.
UPDATE storage.buckets
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'receipts';
