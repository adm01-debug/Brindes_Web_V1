-- Relatório de CSP podia ser gravado por NINGUÉM.
--
-- O endpoint `/api/public/hooks/csp-report` tenta `service_role` e, sem ela,
-- cai para a chave publicável — mas `security_events` não tinha policy de
-- INSERT para `anon`, então o fallback nunca funcionou. E o runtime de
-- produção não tem `SUPABASE_SERVICE_ROLE_KEY` (medido: `/api/public/health`
-- reportava `db: down`, porque até as variáveis públicas faltavam lá). Ou seja:
-- a telemetria de CSP nunca gravou uma linha, e o `catch {}` vazio escondia
-- isso. Zero linhas de `csp_violation` na tabela confirmam.
--
-- Isso importa agora: a política de CSP passou a ser nonce + strict-dynamic
-- APLICADA (sem 'unsafe-inline' em script-src). Se ela quebrar algo num browser
-- que não testamos, o relatório é o único aviso que teríamos.

-- INSERT anônimo restrito ao tipo de evento do CSP. Nenhum outro
-- `event_type` pode ser escrito por anon — em particular, os de rate limit e
-- de cron, que são sinal de segurança/operação.
DROP POLICY IF EXISTS security_events_insert_csp_anon ON public.security_events;
CREATE POLICY security_events_insert_csp_anon
  ON public.security_events FOR INSERT TO anon, authenticated
  WITH CHECK (event_type LIKE 'csp_violation:%');
GRANT INSERT ON public.security_events TO anon, authenticated;

-- Teto global por minuto para esses eventos, pela mesma razão do web vitals:
-- não há identidade confiável (o IP só o app conhece), e sem teto um navegador
-- em loop — ou alguém chamando o PostgREST direto — enche a tabela que guarda
-- o sinal de segurança do projeto.
CREATE OR REPLACE FUNCTION public.csp_report_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_count integer;
BEGIN
  IF NEW.event_type NOT LIKE 'csp_violation:%' THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.security_events
  WHERE event_type LIKE 'csp_violation:%'
    AND created_at > date_trunc('minute', now());

  IF v_count >= 300 THEN
    -- Descarta em silêncio em vez de lançar: o browser não faz nada com o erro
    -- e o endpoint responde 204 de qualquer forma. Lançar só encheria o log.
    RETURN NULL;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.csp_report_rate_limit() IS
  'Teto global de 300 relatórios de CSP por minuto. Protege a tabela de sinal de segurança.';

DROP TRIGGER IF EXISTS csp_report_rate_limit_trg ON public.security_events;
CREATE TRIGGER csp_report_rate_limit_trg
  BEFORE INSERT ON public.security_events
  FOR EACH ROW EXECUTE FUNCTION public.csp_report_rate_limit();
