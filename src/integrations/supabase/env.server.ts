/**
 * Ponto único de leitura das credenciais Supabase no servidor.
 *
 * Antes cada rota lia `process.env.SUPABASE_*` direto. Isso amarrava o app a
 * runtimes que injetam `process.env` (Vercel). Quando o mesmo build roda num
 * runtime que só expõe `VITE_*` em tempo de BUILD, as rotas de servidor recebem
 * `undefined` e o banco aparece como "down" — mesmo com o banco no ar, é o que
 * acontece em `/api/public/health` no deploy Lovable.
 *
 * `import.meta.env.VITE_*` é resolvido pelo Vite no build e existe nos dois
 * runtimes; `process.env` fica como preferência para permitir override em
 * runtime (Vercel, Docker, teste). Mesma precedência usada em
 * `src/lib/rls-contract.test.ts` e `src/integrations/supabase/client.ts`.
 */
export function serverSupabaseUrl(): string | undefined {
  return import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
}

export function serverSupabaseKey(): string | undefined {
  return import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
}
