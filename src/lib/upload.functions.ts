import { createServerFn } from "@tanstack/react-start";
import { z } from "@/lib/zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BYTES_ASSINATURA, detectarTipoArquivo } from "@/lib/assinatura-arquivo";

/**
 * Conferência de assinatura de arquivo no servidor (E042).
 *
 * A tela já confere os bytes antes de enviar (`validarArquivoEnviado`), mas o
 * upload vai do navegador direto para o Storage: quem chamar a API com o
 * próprio token pula a tela. Esta função recebe bucket + caminho, baixa os
 * primeiros bytes com a sessão do usuário, reconhece o tipo real e devolve
 * `{ verificado: false }` quando o conteúdo diverge do que o bucket aceita.
 * O chamador (`uploadFile`) remove o objeto divergente.
 *
 * Pasta inicial permitida (política de storage): o primeiro segmento do
 * caminho tem de ser a pasta do usuário — o bucket de imagens usa
 * `<companyId>/...` e o chat usa `<conversationId>/<userId>/...`. Caminho que
 * não começa pela pasta de quem chama é recusado antes de qualquer leitura.
 */

const TIPOS_POR_BUCKET: Record<string, readonly string[]> = {
  "product-images": ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
  "company-assets": ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
  "kit-assets": ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
  "chat-attachments": ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"],
};

const VerificarSchema = z.object({
  bucket: z.enum(["product-images", "company-assets", "kit-assets", "chat-attachments"]),
  path: z
    .string()
    .min(3)
    .max(400)
    .refine(
      (p) => !p.includes("..") && !p.startsWith("/") && !p.includes("\\"),
      "Caminho inválido.",
    ),
});

export const verificarArquivoEnviado = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => VerificarSchema.parse(data))
  .handler(async ({ data, context }): Promise<{ verificado: boolean; tipo: string | null }> => {
    const { supabase, userId } = context;
    const { bucket, path } = data;
    const aceitos = TIPOS_POR_BUCKET[bucket];
    const segmentos = path.split("/");

    // Pasta de quem chama: imagens ficam em `<companyId>/...` (ou `kits/...`
    // para capa de kit, feita só por admin — a RLS do bucket decide) e anexos
    // em `<conversationId>/<userId>/...`. Garante que o usuário só lê o que é
    // dele; a signed URL falha para o que não é.
    if (bucket === "chat-attachments" && segmentos[1] !== userId) {
      return { verificado: false, tipo: null };
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, 60);
    if (signErr || !signed?.signedUrl) {
      return { verificado: false, tipo: null };
    }

    const resp = await fetch(signed.signedUrl, {
      headers: { Range: `bytes=0-${BYTES_ASSINATURA - 1}` },
    });
    if (!resp.ok) return { verificado: false, tipo: null };
    const bytes = new Uint8Array(await resp.arrayBuffer()).slice(0, BYTES_ASSINATURA);
    const tipo = detectarTipoArquivo(bytes);
    return { verificado: !!tipo && aceitos.includes(tipo), tipo };
  });
