-- Conserta a geração do slug da empresa no cadastro.
--
-- BUG: `handle_new_user` montava o slug assim
--
--   lower(regexp_replace(unaccent_safe(company_name), '[^a-z0-9]+', '-', 'g'))
--
-- O `lower()` está FORA do regexp, e a classe `[^a-z0-9]` não inclui
-- maiúsculas — então toda letra maiúscula do nome era tratada como separador e
-- apagada antes de a string ser minusculada. O resultado, para nomes reais:
--
--   "Brindes ABC"       -> "rindes"
--   "Promo Gifts Ltda"  -> "romo-ifts-tda"
--   "ACME"              -> "empresa"      (slug inteiro virava vazio)
--   "Gráfica São Paulo" -> "rafica-ao-aulo"
--   "Ñandu Brindes"     -> "andu-rindes"
--
-- Consequências: (1) a URL pública de toda empresa com maiúscula no nome —
-- isto é, praticamente todas — nascia truncada, ruim para marca e para SEO;
-- (2) o formulário de perfil do vendedor ficava impossível de salvar, porque o
-- cliente recalculava o slug com `slugify()` (que minuscula primeiro, e acerta)
-- e a trigger `companies_guard_owner_update` rejeita qualquer mudança de slug.
--
-- Correção: mover o `lower()` para dentro, antes do regexp. Com isso a função
-- passa a produzir exatamente o mesmo slug que `slugify()` em src/lib/portal.ts
-- (paridade verificada caso a caso, incluindo acentos e cedilha).
--
-- Slugs já gravados NÃO são reescritos: slug é URL pública e renomear em massa
-- quebraria links e índice de busca. A decisão de migrar os existentes é do
-- dono do negócio, com redirect 301 planejado.
--
-- De carona, o INSERT passa a ser à prova de corrida. Antes, a unicidade era
-- resolvida com `WHILE EXISTS (SELECT ...)` antes do INSERT — dois cadastros
-- simultâneos com o mesmo nome passavam os dois pelo SELECT e o segundo
-- estourava unique_violation, derrubando o signup inteiro (o trigger é AFTER
-- INSERT em auth.users). Agora o conflito é tratado onde ele acontece.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
  company_name TEXT;
  violated_constraint TEXT;
BEGIN
  company_name := COALESCE(
    NEW.raw_user_meta_data->>'company_name',
    NEW.raw_user_meta_data->>'full_name',
    split_part(NEW.email, '@', 1)
  );

  -- lower() ANTES do regexp. Ver comentário no topo.
  base_slug := trim(
    both '-' from regexp_replace(lower(unaccent_safe(company_name)), '[^a-z0-9]+', '-', 'g')
  );
  IF base_slug = '' THEN
    base_slug := 'empresa';
  END IF;

  final_slug := base_slug;

  LOOP
    BEGIN
      INSERT INTO public.companies (owner_id, slug, name, email, status)
      VALUES (NEW.id, final_slug, company_name, NEW.email, 'pending');
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      GET STACKED DIAGNOSTICS violated_constraint = CONSTRAINT_NAME;

      -- Só o conflito de slug é recuperável aqui. Conflito de owner_id
      -- (empresa já existente para este usuário) tem de estourar, senão o loop
      -- gira trocando um slug que não é o problema.
      IF violated_constraint IS NOT NULL AND violated_constraint NOT LIKE '%slug%' THEN
        RAISE;
      END IF;

      counter := counter + 1;
      IF counter > 50 THEN
        RAISE;
      END IF;

      final_slug := base_slug || '-' || counter;
    END;
  END LOOP;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'company_owner')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;
