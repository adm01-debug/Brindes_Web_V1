-- Seis colunas do perfil da empresa eram IMPOSSÍVEIS de salvar em produção.
--
-- Os CHECKs criados em 2026-07 (20260716143036) usam `[^\s]{3,500}` na regex.
-- O motor de regex do Postgres limita a contagem de repetição a 255: `{3,500}`
-- é regex INVÁLIDA. Como os CHECKs entraram como NOT VALID, nada foi avaliado
-- na criação — a expressão só é compilada quando chega um valor não-nulo. Aí
-- o INSERT/UPDATE morre com:
--
--   SQLSTATE 2201B: invalid regular expression: invalid repetition count(s)
--
-- Provado ao vivo em produção (UPDATE por coluna, revertido por exceção):
--   logo_url=FALHA(2201B); banner_url=FALHA(2201B); website=FALHA(2201B);
--   facebook=FALHA(2201B); instagram=FALHA(2201B); linkedin=FALHA(2201B);
--   tagline=OK; description=OK   <- as duas sem regex no CHECK
--
-- Por isso as seis colunas estão NULAS em 100% das linhas: não é que ninguém
-- preencheu, é que o banco recusa. Toda a volta já estava pronta e morta por
-- causa disto — `painel.perfil.tsx` tem o formulário e o upload, a página
-- pública (`empresa.$slug.tsx`) já chama `mediaUrl("company-assets", ...)`, o
-- card da listagem e a imagem de OG (`og.empresa.$slug.ts`) já leem a coluna.
--
-- A correção troca a contagem de repetição por `char_length()`, que não tem
-- esse teto, mantendo a INTENÇÃO de cada regra:
--   * logo_url/banner_url: o app grava o CAMINHO no bucket privado
--     `company-assets` (`<company_id>/<arquivo>`) e quem entrega é o proxy
--     `/i/` — o CHECK antigo exigia `https://`, ou seja, recusava exatamente o
--     formato que o resto do sistema lê. Agora aceita caminho de storage ou
--     URL absoluta (dado legado).
--   * website: continua exigindo URL absoluta http(s), igual ao `isHttpUrl`
--     do cliente.
--   * facebook/linkedin: URL absoluta ou @usuário (até 100 caracteres).
--   * instagram: URL absoluta ou @usuário SEM hífen e até 50 caracteres —
--     regra mais apertada, mantida de propósito porque é a do Instagram.
--     `companySchema` em src/lib/schemas.ts foi ajustado para espelhá-la.
--
-- Entram VALIDATED (sem NOT VALID): as seis colunas estão nulas em todas as
-- linhas, então a validação é instantânea e o CHECK passa a ser confiável, em
-- vez de uma mina que só explode no primeiro valor.

ALTER TABLE public.companies
  DROP CONSTRAINT IF EXISTS companies_logo_url,
  DROP CONSTRAINT IF EXISTS companies_banner_url,
  DROP CONSTRAINT IF EXISTS companies_website_url,
  DROP CONSTRAINT IF EXISTS companies_facebook_fmt,
  DROP CONSTRAINT IF EXISTS companies_instagram_fmt,
  DROP CONSTRAINT IF EXISTS companies_linkedin_fmt;

ALTER TABLE public.companies
  ADD CONSTRAINT companies_logo_url CHECK (
    logo_url IS NULL OR (
      char_length(logo_url) BETWEEN 3 AND 500
      AND logo_url !~ '\s'
      AND (logo_url ~* '^https?://' OR logo_url !~ '^/')
    )
  ),
  ADD CONSTRAINT companies_banner_url CHECK (
    banner_url IS NULL OR (
      char_length(banner_url) BETWEEN 3 AND 500
      AND banner_url !~ '\s'
      AND (banner_url ~* '^https?://' OR banner_url !~ '^/')
    )
  ),
  ADD CONSTRAINT companies_website_url CHECK (
    website IS NULL OR (
      char_length(website) BETWEEN 3 AND 500
      AND website !~ '\s'
      AND website ~* '^https?://'
    )
  ),
  ADD CONSTRAINT companies_facebook_fmt CHECK (
    facebook IS NULL OR (
      char_length(facebook) BETWEEN 1 AND 500
      AND facebook !~ '\s'
      AND (facebook ~* '^https?://' OR facebook ~ '^@?[A-Za-z0-9._-]{1,100}$')
    )
  ),
  ADD CONSTRAINT companies_instagram_fmt CHECK (
    instagram IS NULL OR (
      char_length(instagram) BETWEEN 1 AND 500
      AND instagram !~ '\s'
      AND (instagram ~* '^https?://' OR instagram ~ '^@?[A-Za-z0-9._]{1,50}$')
    )
  ),
  ADD CONSTRAINT companies_linkedin_fmt CHECK (
    linkedin IS NULL OR (
      char_length(linkedin) BETWEEN 1 AND 500
      AND linkedin !~ '\s'
      AND (linkedin ~* '^https?://' OR linkedin ~ '^@?[A-Za-z0-9._-]{1,100}$')
    )
  );
