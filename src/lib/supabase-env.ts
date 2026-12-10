/**
 * Credenciais PÚBLICAS do Supabase, resolvidas igual no cliente e no servidor.
 *
 * Por que isto existe: as rotas de servidor leiam `process.env.SUPABASE_URL` /
 * `process.env.SUPABASE_PUBLISHABLE_KEY`, que NÃO existem no runtime de
 * produção — lá só as variáveis `VITE_*` chegam, embutidas no bundle pelo Vite
 * em tempo de build. O efeito era silencioso e grave:
 *
 *   - todos os sitemaps saíam VAZIOS no site publicado (medido: 32 URLs no
 *     build local, 0 em produção) — a estratégia de SEO inteira do projeto
 *     entregando nada;
 *   - `/api/public/health` reportava `"db":"down"` permanentemente;
 *   - relatórios de CSP e eventos de Web Vitals nunca foram gravados;
 *   - a imagem OG caía sempre no placeholder;
 *   - o proxy `/i/` responderia "Storage indisponível" assim que houvesse foto.
 *
 * As páginas renderizavam porque o SSR usa o cliente compartilhado
 * (`src/integrations/supabase/client.ts`), que já fazia essa resolução.
 *
 * Embutir a chave PUBLICÁVEL no bundle é o uso previsto dela (ela já vai para o
 * navegador). A `service_role` NUNCA passa por aqui: continua exclusivamente em
 * `process.env`, lida só por `client.server.ts`.
 */

export type SupabasePublicEnv = { url: string; key: string };

export function supabasePublicEnv(): SupabasePublicEnv | null {
  const url = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}

/** Igual a `supabasePublicEnv`, mas lança — para quem não tem o que fazer sem. */
export function requireSupabasePublicEnv(): SupabasePublicEnv {
  const env = supabasePublicEnv();
  if (!env) {
    throw new Error(
      "Supabase indisponível: defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY " +
        "(ou SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY no runtime do servidor).",
    );
  }
  return env;
}
