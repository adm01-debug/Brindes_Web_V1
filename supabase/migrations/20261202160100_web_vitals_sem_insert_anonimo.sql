-- `web_vitals_events` aceitava INSERT anônimo ILIMITADO.
--
-- O endpoint `/api/public/hooks/web-vitals` tem rate limit por IP, mas ele era
-- contornável: a policy dava INSERT a anon e a chave publicável está no bundle
-- do navegador, então qualquer um podia chamar o PostgREST direto e inflar a
-- tabela sem passar pelo limite.
--
-- Por que o INSERT anônimo CONTINUA permitido: a escrita por `service_role`
-- exige `SUPABASE_SERVICE_ROLE_KEY` no ambiente, e não há garantia de que ela
-- esteja configurada em produção — medido: revogar o INSERT do anon derrubou a
-- ingestão do site publicado na hora, porque o código em produção usa a chave
-- publicável. Trocar coleta de métricas por nada não é endurecer, é quebrar.
--
-- O que fecha a brecha sem depender de configuração: um teto GLOBAL por minuto
-- no próprio banco. Não existe identidade confiável para limitar por origem
-- (o IP só o app conhece, e um hash enviado pelo cliente é forjável), então o
-- limite é de volume total. Ele não impede abuso pontual; impede que a tabela
-- cresça sem fronteira, que é o dano real. O limite por IP do endpoint
-- continua valendo para o caminho normal.

DROP POLICY IF EXISTS wv_events_insert_public ON public.web_vitals_events;
CREATE POLICY wv_events_insert_public
  ON public.web_vitals_events FOR INSERT TO anon, authenticated
  WITH CHECK (true);
GRANT INSERT ON public.web_vitals_events TO anon, authenticated, service_role;

-- Teto global por minuto. 2.000 é ~30x o pico plausível deste site (5 métricas
-- por pageview x ~130 pageviews/min), então tráfego real nunca encosta nele.
CREATE OR REPLACE FUNCTION public.web_vitals_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count
  FROM public.web_vitals_events
  WHERE created_at > date_trunc('minute', now());

  IF v_count >= 2000 THEN
    -- Registra uma vez por minuto para o incidente ser visível, sem virar
    -- outra fonte de flood.
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM public.security_events
        WHERE event_type = 'web_vitals_rate_limit'
          AND created_at > date_trunc('minute', now())
      ) THEN
        INSERT INTO public.security_events (event_type, subject, metadata)
        VALUES ('web_vitals_rate_limit', 'global',
                jsonb_build_object('eventos_no_minuto', v_count));
      END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
    RAISE EXCEPTION 'Limite de eventos de Web Vitals por minuto atingido.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.web_vitals_rate_limit() IS
  'Teto global de eventos de Web Vitals por minuto. Protege o volume da tabela, já que não há identidade confiável para limitar por origem.';

DROP TRIGGER IF EXISTS web_vitals_rate_limit_trg ON public.web_vitals_events;
CREATE TRIGGER web_vitals_rate_limit_trg
  BEFORE INSERT ON public.web_vitals_events
  FOR EACH ROW EXECUTE FUNCTION public.web_vitals_rate_limit();

COMMENT ON TABLE public.web_vitals_events IS
  'Eventos de Web Vitals. Escrita preferencialmente via /api/public/hooks/web-vitals (que limita por IP); teto global por minuto no banco como rede de proteção.';
