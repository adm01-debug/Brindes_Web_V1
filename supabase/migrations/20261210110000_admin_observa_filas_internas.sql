-- `storage_cleanup_queue` e `facet_counts_state` são tabelas puramente
-- internas por desenho: a primeira tem policy `USING (false)` para
-- `authenticated` ("no direct access"), a segunda não tem nenhuma policy e
-- revoga até o SELECT de `anon`/`authenticated` — nem o admin alcança pela
-- Data API, de propósito (só trigger/cron/`service_role` tocam).
--
-- Auditoria de 10/12/2026 (banco × UI) achou as duas sem nenhum consumidor no
-- app. Não é bug de RLS a corrigir — é o mesmo padrão já usado para
-- `v_slow_queries`/`cron.job` (dados que o `anon key` nunca deveria ler
-- direto): a solução correta é um RPC `SECURITY DEFINER` admin-gated que
-- resume o estado, igual já existe para `get_slow_queries`/`get_cron_problems`.
--
-- `admin_storage_cleanup_queue_stats()`: quantos arquivos aguardam remoção
-- (`pending`) vs. esgotaram as 10 tentativas do índice parcial
-- `idx_storage_cleanup_queue_next` (`stuck` — sinal de que o Storage está
-- rejeitando o delete, vale investigar) e o `next_attempt_at` mais antigo.
--
-- `admin_facet_counts_state()`: a única linha (`id = true`) de
-- `facet_counts_state` — se `dirty` ficar `true` por muito tempo, o cron
-- `refresh-facet-term-counts` (a cada 2 min) parou de rodar e os selos "N
-- produtos" das vitrines de faceta estão desatualizados.

CREATE OR REPLACE FUNCTION public.admin_storage_cleanup_queue_stats()
RETURNS TABLE (pending bigint, stuck bigint, oldest_next_attempt timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    count(*) FILTER (WHERE attempts < 10),
    count(*) FILTER (WHERE attempts >= 10),
    min(next_attempt_at) FILTER (WHERE attempts < 10)
  FROM public.storage_cleanup_queue;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_facet_counts_state()
RETURNS TABLE (dirty boolean, last_refreshed_at timestamptz, updated_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT fcs.dirty, fcs.last_refreshed_at, fcs.updated_at
  FROM public.facet_counts_state fcs
  WHERE fcs.id = true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_storage_cleanup_queue_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_storage_cleanup_queue_stats() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_facet_counts_state() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_facet_counts_state() TO authenticated;
