## Oitava rodada — as 19 branches remotas, uma a uma

Até aqui a varredura olhou PRs abertos. Esta rodada olhou **todas as 19 branches remotas**,
inclusive as sem PR e as de PR fechado sem merge — o caso que mais ameaça perder trabalho.

Contagem de commits não prova nada: merge por squash deixa a branch "à frente" da `main` mesmo
com o conteúdo já incorporado. O teste usado foi `git cherry` (equivalência por patch-id) e,
onde ele acusou divergência, comparação de conteúdo arquivo a arquivo contra a `main`.

**Sete branches com zero commits não incorporados** (`fix-pendentes-261206-1730`,
`fix-cross-spawn-critico-261201-0748`, `fix-cross-spawn-bunlock-261201-0810`,
`fix-company-skeleton-2612081820`, `feat-busca-semantica-261206-2030`,
`feat-backfill-facetas-261208-1430`, `docs-regra-pastas-locais-261130-1000`) e
**duas idênticas à `main`** (`docs-numeros-migracoes-e-testes-261214-2320`, `computador_local`).
**Duas de PR mesclado**: #52 (`a11y-dedup-e-correcoes-261209`) e #53 (`admin-gestao-papeis-261210`).

### O PR #54 foi fechado SEM merge — e levava correções de segurança reais

`claude/resgate-stash-form-validation-261210` tinha 32 commits não incorporados por patch-id e
onze arquivos que não existem na `main`, entre eles cinco migrations com peso de verdade: RLS do
Storage **por objeto** em vez de por bucket (sem ela, foto de produto reprovado e logo de empresa
ainda `pending` ficam acessíveis a quem tem a chave publicável, que vai no bundle do navegador),
`featured_until` valendo na ordenação (destaque vencido continuava à frente para sempre), teto de
escrita anônima em `web_vitals_events`, policy que finalmente deixa o relatório de CSP gravar, e a
coluna `customer_notes` do carrinho.

Verificado item a item contra a produção: **os efeitos das cinco estão todos lá** —
`storage_object_is_public`, `plan_rank`, `web_vitals_rate_limit`, `customer_notes`, a policy de
Storage por objeto, a policy `security_events_insert_csp_anon` e o `search_companies` já usando
`plan_rank`. E, olhando as migrations da `main`, o motivo: outro agente **já havia resgatado**
esse trabalho sob outros nomes — `20261206120000_storage_rls_por_objeto`,
`20261206120100_featured_until_ordenacao`, `20261206120300_reconcilia_150000_160000` e
`20261208210000_restaura_objetos_fora_de_migration`. O PR foi fechado porque virou redundante,
não porque o trabalho foi jogado fora.

Os demais arquivos da branch estão **superados, não perdidos**: `robots.txt`, `opensearch.xml` e
`security.txt` estáticos deram lugar a rotas dinâmicas na `main` (`src/routes/robots[.]txt.ts`,
`opensearch[.]xml.ts`, `security[.]txt.ts` e `src/lib/security-txt.ts`) — melhores, e o arquivo
estático ainda apontava para o domínio antigo da Lovable. O `src/lib/supabase-env.ts` resolvia
sitemap vazio e `db: down` em produção; os dois estão resolvidos na `main` por outro caminho,
confirmado hoje com navegador real: `/api/public/health` devolve `db: ok` e `/sitemap.xml` sai
com URLs absolutas.

### O fragmento que de fato tinha ficado para trás

Uma peça escapou do resgate: a constraint `qci_customer_notes_len` existe em produção e
**nenhuma migration da `main` a criava**. A coluna, a UI e o contrato entre `notes` (automática,
guarda a referência de preço de tabela) e `customer_notes` (texto livre do comprador) chegaram
todos à `main` — só o teto de 500 caracteres ficou órfão no banco.

Isso não aparecia em produção justamente porque lá a constraint existe. Aparece em qualquer banco
recriado a partir das migrations: a CI monta um banco limpo a cada execução, e uma restauração,
um ambiente novo ou um preview nasceriam **sem teto** num campo de texto livre preenchido por
visitante anônimo. `20261218110000_resgata_limite_customer_notes.sql` fecha isso de forma
idempotente e sem `DROP`, então em produção não faz nada.

Duas guardas novas amarram as camadas: alguma migration precisa criar a constraint, e o teto do
banco precisa ser **o mesmo número** do `maxLength` do campo no drawer do carrinho (hoje 500 nos
dois). Se o campo aceitar mais que o banco, o comprador recebe erro cru do Postgres ao salvar; se
aceitar menos, o teto do banco vira letra morta. Verificadas nos dois sentidos.

### As duas branches sem PR nenhum

`claude_juca07/youthful-turing-yh1x7z` é **ancestral** de `resgate-stash-form-validation-261210`,
então seu conteúdo está contido no que já foi auditado acima. `autosave-tmp-test` não é ancestral
e difere em 46 arquivos da `main` e da outra branch, o que à primeira vista parece trabalho único —
mas é defasagem: é de 06/12 e a `main` andou muito desde então. Seus cinco commits foram
conferidos um a um **pelo conteúdo da `main`**, não pela mensagem: as versões do TanStack são
idênticas (`react-router` 1.170.41, `react-start` 1.168.60), `@tanstack/zod-adapter` não existe
em nenhuma das duas, `product_images.alt_text` é usado no card e na página do produto,
`isomorphic-dompurify` já saiu do `package.json`, e `/buscar` tem `loader` com `ensureQueryData`
(o SSR que o commit prometia). Tudo incorporado.

**Conclusão: nenhuma das 19 branches guarda trabalho que a `main` não tenha**, feito o resgate do
teto de `customer_notes`. As branches de PR fechado ou mesclado e as idênticas à `main` podem ser
apagadas com segurança; as cinco de PR aberto, só depois do merge.

### PRs fechados sem merge cuja branch já sumiu

Branch apagada é o caso em que trabalho some sem deixar rastro na lista de branches, então os
PRs fechados foram varridos à parte. São **dois** no repositório inteiro: o #54, auditado acima,
e o **#57** (`claude/infra-ci-banco-descartavel-261210-1230`), cuja branch não existe mais no
remoto — "infra: CI roda a suíte num banco montado pelas migrations".

Ele mexeu em um único arquivo, `.github/workflows/ci.yml` (+27/−0). Cada linha que o PR
adicionou foi comparada com a `ci.yml` da `main`: **todas estão lá**, e a `main` ainda foi além,
com nova tentativa de `supabase start` quando ele falha de forma transitória. Trabalho
incorporado e melhorado, não descartado. É por causa desse PR que uma CI verde hoje prova que as
migrations aplicam limpas e em ordem num banco do zero — a garantia que sustentou todas as
decisões de banco desta sessão.
