-- Cria os buckets de storage que o portal usa.
--
-- Nenhuma das migrations anteriores criava bucket algum, embora 40 policies em
-- `storage.objects` já se refiram a eles por nome (`bucket_id = '...'`) e o
-- código faça upload e assinatura nos três. O efeito num banco provisionado a
-- partir das migrations é que o schema "sobe" sem erro e, mesmo assim:
--
--   - o vendedor não consegue subir logo nem banner (painel/perfil);
--   - não consegue subir foto de produto (o produto é criado sem imagem);
--   - anexo de mensagem falha no chat;
--   - as policies ficam sem efeito prático, porque não há bucket para casar.
--
-- Os buckets são PRIVADOS de propósito: as imagens são servidas pelo proxy
-- `/i/<bucket>/<path>` (src/routes/i.$.ts), que assina a URL no servidor. Isso
-- é o que permite a <img> já sair no HTML do SSR (indexável) em vez de depender
-- de `createSignedUrl` no cliente.
--
-- Limites e tipos espelham exatamente o que o cliente valida, para a rejeição
-- acontecer antes do upload e com mensagem boa, e o storage ser a segunda
-- barreira:
--   product-images / company-assets -> 5 MB   (MAX_UPLOAD_BYTES, src/lib/portal.ts)
--   chat-attachments                -> 10 MB  (MAX_ATTACHMENT_BYTES, painel.mensagens.$id.tsx)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'product-images',
    'product-images',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
  ),
  (
    'company-assets',
    'company-assets',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
  ),
  (
    'chat-attachments',
    'chat-attachments',
    false,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
  )
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
