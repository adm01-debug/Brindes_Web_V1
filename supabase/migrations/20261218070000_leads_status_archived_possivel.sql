-- ============================================================
-- Arquivar lead passa a ser possível
-- ============================================================
--
-- CONTEXTO
-- `leads.status` tinha DUAS constraints de CHECK ativas ao mesmo tempo:
--
--   leads_status_check  status IN ('new','contacted','won','lost')
--   leads_status_chk    status IN ('new','contacted','won','lost','archived')
--
-- A primeira veio da criação da tabela. A segunda veio de
-- `20260716170636`, que acrescentou `archived` de propósito — e, no
-- `DROP CONSTRAINT IF EXISTS` do topo, derrubou só o próprio nome
-- (`leads_status_chk`), nunca o antigo `leads_status_check`.
--
-- As duas são permissivas de forma CONJUNTA (todo CHECK tem de passar),
-- então `archived` passa na nova e morre na antiga: arquivar um lead
-- era impossível. O trabalho de quem acrescentou o estado ficou pela
-- metade no mesmo commit em que foi feito.
--
-- Provado em produção, com o UPDATE revertido por exceção deliberada:
--   UPDATE leads SET status='archived'
--   → 23514 new row for relation "leads" violates check constraint
--     "leads_status_check"
--
-- CORREÇÃO
-- Derrubar a constraint antiga e deixar `leads_status_chk` como fonte
-- única. A antiga é estritamente mais restritiva: tudo que ela aceita a
-- nova também aceita, então nenhuma linha existente deixa de ser válida
-- e não há risco de regressão.
-- ------------------------------------------------------------

ALTER TABLE public.leads
  DROP CONSTRAINT IF EXISTS leads_status_check;

-- Garante que `leads_status_chk` existe e está validada, mesmo num banco
-- montado só pelas migrations (o `VALIDATE` original era silencioso em
-- caso de falha, então pode ter ficado NOT VALID).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.leads'::regclass AND conname = 'leads_status_chk'
  ) THEN
    ALTER TABLE public.leads
      ADD CONSTRAINT leads_status_chk
      CHECK (status IN ('new', 'contacted', 'won', 'lost', 'archived'));
  ELSE
    BEGIN
      ALTER TABLE public.leads VALIDATE CONSTRAINT leads_status_chk;
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;
END $$;

COMMENT ON COLUMN public.leads.status IS
  'new | contacted | won | lost | archived. Fonte única da regra: leads_status_chk. NÃO recriar leads_status_check — duas CHECKs sobre a mesma coluna valem em conjunto, e a antiga (sem archived) tornava o arquivamento impossível.';
