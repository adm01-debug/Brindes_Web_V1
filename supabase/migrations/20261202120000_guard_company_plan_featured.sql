-- Fecha escalada de privilégio comercial em public.companies.
--
-- A guarda `companies_guard_owner_update` foi criada bloqueando status,
-- rejection_reason, owner_id e slug. Depois disso, uma migration posterior
-- adicionou as colunas `plan` (company_plan) e `featured_until` — e a guarda
-- nunca foi estendida. A policy de UPDATE do dono
-- ("Company owners can update their company") só fixa `status` no WITH CHECK,
-- então o dono de uma empresa aprovada podia simplesmente rodar
--
--   update companies set plan = 'premium', featured_until = '2099-01-01'
--   where id = <sua empresa>
--
-- e comprar, de graça, o que o portal vende: `plan` e `featured_until` são
-- exatamente os campos que o ranking público usa para colocar a empresa no
-- topo (src/lib/home-queries.ts, /empresas, /comparar e os selos de plano).
--
-- Mudança de plano é operação de billing/admin; passa a exigir papel admin,
-- como já acontece com status e moderação.

CREATE OR REPLACE FUNCTION public.companies_guard_owner_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Alteração de status não permitida';
  END IF;
  IF NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    RAISE EXCEPTION 'Alteração de rejection_reason não permitida';
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'Alteração de owner_id não permitida';
  END IF;
  IF NEW.slug IS DISTINCT FROM OLD.slug THEN
    RAISE EXCEPTION 'Alteração de slug não permitida';
  END IF;
  IF NEW.plan IS DISTINCT FROM OLD.plan THEN
    RAISE EXCEPTION 'Alteração de plano não permitida';
  END IF;
  IF NEW.featured_until IS DISTINCT FROM OLD.featured_until THEN
    RAISE EXCEPTION 'Alteração de featured_until não permitida';
  END IF;

  RETURN NEW;
END;
$$;

-- CREATE OR REPLACE preserva o trigger e os grants já aplicados; os REVOKE
-- abaixo são idempotentes e repetidos de propósito, para o caso de a função ser
-- recriada num banco novo a partir do zero.
REVOKE ALL ON FUNCTION public.companies_guard_owner_update() FROM PUBLIC, anon, authenticated;
