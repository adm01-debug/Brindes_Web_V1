> **Repositório público.** `adm01-debug/Brindes_Web_V1` é público (conferido em 31/12/2026). Não registre aqui nem em `docs/` estado secreto, senha, token, nome novo ou formato de credencial — credencial mora só em variável de ambiente/secret do serviço. Registro de sessão novo vai para `docs/historico/`, não para o `docs/ROADMAP.md`.

## Onde fica o código nesta máquina (regra do dono)

- Clone oficial: `~/projetos/Brindes_Web_V1`. **Não trabalhe nele**: pode ser espelho da `main`, sobrescrito por rotina automática.
- Trabalho local: **worktree em `~/projetos/_worktrees/Brindes_Web_V1/<nome-curto>`**:
  `git -C ~/projetos/Brindes_Web_V1 worktree add ~/projetos/_worktrees/Brindes_Web_V1/<nome> -b <branch> origin/main`
- **Proibido** criar clone ou worktree em `/tmp` (some no reboot), `~/` solto, `~/work`, `~/tmp`,
  `~/hermes-workspaces`, `C:\`, `C:\Temp`, `D:\` ou dentro de pastas de app (`.copilot`, `.codex`).
  Pasta fora do lugar se perde ou faz outro agente refazer o trabalho. No Claude Code um hook recusa
  esses comandos; um vigia diário resgata para o repo oficial o que ficar fora do lugar.
- Ao terminar: push da branch, PR e `git worktree remove <pasta>`. Não deixe commit só local.
- Sessão de nuvem (cada sessão com o próprio clone) não usa esta máquina: branch nova basta.

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Tags de arquivo de branch (`arquivo/`) — formato único

Antes de apagar qualquer branch ou PR, o trabalho dela vira uma tag no remoto
(regra §5 do `~/REGRAS-DOS-AGENTES.md`). O nome é sempre:

```
arquivo/<AAAAMMDD>/<nome-da-branch-sem-o-prefixo-do-agente>
```

Exemplo: branch `claude/fix-view-visitante-261212-1408` →
`arquivo/20261224/fix-view-visitante-261212-1408`.

- A data é a do **dia em que a branch foi arquivada**, não a do commit e não a
  do timestamp que já vem no nome da branch.
- Formato numérico puro (`AAAAMMDD`), sem hífen: `20261224`, nunca
  `2026-12-24`. Só assim a ordenação alfabética das tags coincide com a
  cronológica — que é o único jeito de saber, sem abrir cada tag, qual é a
  mais recente.
- O prefixo do agente (`claude/`, `codex/`, `copilot/`) não entra no nome; ele
  já é identificado pelo sufixo do próprio nome da branch.
- A tag **não substitui** a conferência: antes de apagar, provar que o conteúdo
  está na `main` (`git diff --stat origin/main..<branch>` vazio, ou cada linha
  exclusiva justificada). A tag é a rede de segurança, não a autorização.

As tags anteriores a esta regra não servem de exemplo — leia esta seção, não
as tags existentes. Hoje há **47 no total (45 `arquivo/` + 2 `backup/`)**, todas
no formato canônico `arquivo/<AAAAMMDD>/<nome>`: 5 de `20261206`, 1 de
`20261210`, 21 de `20261212`, 7 de `20261213`, 2 de `20261214`, 4 de `20261223`
e 4 de `20261224` mais 1 de `20261227`. O nome interno (data com hífen dentro dele, ex.:
`sla-261212` no fim) é histórico e **não** se muda.

Em 24 e 25/12/2026 as 21 tags que usavam hífen na pasta (`arquivo/2026-12-12/`,
`2026-12-13/`, `2026-12-14/`) foram **substituídas** pelo nome canônico. Antes
de apagar cada antiga, foi provado byte a byte que a canônica guardava o mesmo
conteúdo: nas leves, `git rev-parse <a>^{commit}` = `git rev-parse <b>^{commit}`;
nas 5 anotadas, o objeto de tag é idêntico linha a linha **exceto** a linha
`tag <nome>` (que obrigatoriamente carrega o nome) e aponta para o mesmo commit.
Resultado: **21 de 21 pares conferidos, 0 divergência**. Nada se perdeu — os
commits continuam no repo, e há duas redes de segurança:
`backup/renomeacao-tags-2026-12-24` e `backup/padronizacao-tags-2026-12-25`
(commits da `main` na data) mais o bundle offline
`~/projetos/_tmp/copilot/brindes-tags-2026-12-25.bundle` (`git bundle --all`).

Se algum dia for preciso mexer em tag existente: **nunca apague antes de provar**
que o substituto tem o mesmo conteúdo.

## Ignored Build Step do Vercel — a saída é invertida

O campo **Ignored Build Step** do projeto Vercel é um script de shell cuja saída
diz o contrário do que a intuição sugere:

| Saída | Efeito |
| --- | --- |
| `exit 0` | **Pula** o build (deploy `CANCELED` com `#ignored-build-step`) |
| `exit 1` | **Builda** |

`exit 0` é "sucesso" para o shell e por isso é o valor que se escreve sem
pensar — e é exatamente o que cancela o deploy. Foi assim que a produção ficou
parada de 23/12 a 24/12: uma regra "não buildar commit só de documentação"
retornava 0 e o Vercel cancelou **todos** os deploys, não só os de documentação.
A causa e a correção estão no item 0.6 do `docs/ROADMAP.md`.

A regra vigente é `doc-only` (só doc = pula; qualquer código = build) e tem uma
consequência que não é óbvia: **o `commandForIgnoringBuildStep` é respeitado
também no caminho de emergência**, quando a integração Git do Vercel não publica
e o workflow `.github/workflows/deploy-producao.yml` cai no
`vercel deploy --prod` via CLI. Um commit que a regra classifique como doc é
cancelado até nesse caminho. Por isso o passo "Publicar" do workflow **apaga o
campo pela API antes do deploy e restaura no `trap EXIT`**. Se for mexer nesse
passo, mantenha esse par: sem ele o fallback volta a ser inútil justamente no
caso em que é necessário.

Antes de gravar ou alterar a regra, teste com pares reais de commits:
`git diff --quiet <commit-anterior> <commit> -- . ':!docs' ':!*.md'` dentro de um
`if`. `git diff --quiet` com um SHA sozinho compara o **worktree**, não o commit
com o pai, e dá resultado enganoso.

## Refs de resgate (`autosave/*`, `prhead/*`) — conferir, nunca apagar no escuro

Guardas automáticos de outros agentes prendem cópia do trabalho em refs que
**existem só no clone de cada máquina** (`refs/autosave/...`,
`refs/autosave-conferido/...`, `refs/autosave-bloqueado/...`,
`refs/prhead/<numero-da-PR>`). Elas não sobem para o GitHub, então **o CI não
as enxerga** — o `vigia-branches.mjs` varre `refs/remotes/origin` e passa longe
delas. Quem as confere é o hook local (abaixo), no único clone onde elas existem.

Medido em 27/12/2026 neste clone: **210 refs, 292 arquivos adicionados**, e
nenhum conteúdo perdido. As 6 exceções aparentes também estavam:

| Arquivo só nas refs | Onde o conteúdo foi absorvido |
| --- | --- |
| `supabase/migrations/20261202150000_storage_rls_por_objeto.sql` | `20261206120000_storage_rls_por_objeto.sql` |
| `supabase/migrations/20261202160000_featured_until_ordenacao.sql` | `20261206120100_featured_until_ordenacao.sql` |
| `supabase/migrations/20261202170000_quote_cart_customer_notes.sql` | `20261218110000_resgata_limite_customer_notes.sql` |
| `src/lib/supabase-env.ts` + `.test.ts` | `src/integrations/supabase/env.server.ts` (os 3 consumidores migraram) |
| `supabase/migrations/20261226235001_volta_salvar_produto_com_faixas.sql` | removido de propósito no `0b7d5ef`, na PR #166 |
| `scripts/sql/ensaio-salvar-produto/*`, `src/lib/preco*` | vivos na branch da PR #166 |

O script confere por **seis** critérios, todos por conteúdo: caminho na `main`,
blob idêntico, blob renomeado, similaridade ≥50% com algum arquivo, branch
remota viva que ainda tem o arquivo, e citação do caminho antigo na `main`
(sucessor declarado). Antes eram dois, e ele alarmava 12 vezes à toa — alarme
que sempre toca ninguém escuta.

Conferir: `node scripts/vigia-refs.mjs` (exit 0 = nada órfão; exit 1 =
lista o arquivo e a ref). O `.githooks/post-merge` roda isso sozinho a cada
`git pull`/`git merge`, porque é o único momento em que a `main` local avança.

Para saber se um arquivo ausente é perda de verdade, **procure o identificador
no código atual** antes de concluir — foi assim que os 4 acima se resolveram:
`storage_object_is_public`, `plan_rank`, `customer_notes` e `serverSupabaseUrl`
todos existem na `main`, em outro arquivo. Comparar por nome de arquivo dá
falso positivo; comparar por conteúdo, não.

**Não apague ref de resgate** para "limpar": a regra §5 vale igual. Ao apagar,
`arquivo/<AAAAMMDD>/<nome>` no remoto primeiro, como qualquer branch.

## Vigia de branches no remoto (`vigia-branches.yml`) — PR fechada não protege

A varredura diária abre ou atualiza a issue "Vigia: branches no remoto que
precisam de conferência". Duas coisas que já deram errado e estão travadas no
script:

1. **Só PR aberta segura a branch.** A versão anterior usava `pr list --state
   all` e tratava PR fechada sem merge (ou já mergeada) como "tem PR". A
   `copilot/fila-204-261226-1617` ficou no remoto com a PR #165 mergeada e o
   conteúdo 100% na `main`, e a vigia nunca a listou.
2. **Squash esconde absorção.** Os commits da branch nunca aparecem como
   ancestrais da `main` depois de um squash, então "N commits fora da main" não
   prova nada. A coluna **Situação** compara arquivo a arquivo o blob da branch
   com o da `main`; tudo igual = "só a ref sobrou", qualquer diferença =
   "precisa de destino".

Medido em 27/12/2026 com `DIAS=0` (é o mesmo script que o workflow roda; o
input `dias: "0"` faz o mesmo pela UI): 1 branch no remoto sem PR aberta, e ela
está absorvida byte a byte nos 5 arquivos.

`DIAS=0` é o teste de sanidade que vale rodar quando desconfiar da vigia: sem
carência, qualquer branch sem PR aberta tem que aparecer. Se não aparecer,
o script está cego.

## Chaves administrativas do Supabase — duas, e o código escolhe uma

O projeto exp?e **duas** chaves de acesso administrativo; em 31/12/2026 a API
da Vercel listava as duas em produ??o (nomes em `docs/OPERACAO.md`, se??o
"Ambientes e credenciais"):

| Variável | Formato | Estado |
| --- | --- | --- |
| `SUPABASE_SECRET_KEY` | `sb_secret_...` (moderna) | **preferida** por `client.server.ts` |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` (legacy) | fallback, usada só se a moderna faltar |

As duas ignoram RLS. `supabaseAdmin` é o único ponto que as lê — quem precisa de
acesso sem RLS importa de lá, nunca lê `process.env` direto.

**Por que a ordem importa:** a chave legacy só pode ser revogada junto com a
`anon`, que vai embutida no bundle do site. Revogá-la derruba o site publicado.
A moderna rotaciona sozinha no painel (Settings › API) e exige apenas atualizar
`SUPABASE_SECRET_KEY` no Vercel. Se alguém trocar a ordem, o
`src/integrations/supabase/client.server.test.ts` acusa.

**Segredo morto a remover:** `SUPABASE_JWT_SECRET` existe no Vercel e **nenhum
código o lê** (`git grep` em toda a `main`: zero). Guardar um segredo sem uso é
superfície de ataque sem contrapartida — apagar do Vercel não muda comportamento.

## Rodar os testes localmente exige o dev server

Oito suítes de `src/lib/` fazem `fetch` em `http://localhost:8080` e conferem
o HTML/HTTP de verdade: `media-route`, `ssr-integrity`, `seo-arquivos`,
`preload-contract`, `performance-budget`, `crawl-coverage`, `image-cls` e
`search-url`. Sem servidor, elas **falham todas** (51 falhas) — e não é defeito:
o `ci.yml` tem o passo **"Subir o dev server"** antes de **"Testes"**, e lá passam.

Pior: se outra coisa estiver escutando na 8080, elas passam ou falham por
motivo alheio. Vi 200 em `/i/bucket-inventado/arquivo.jpg` sem nenhum servidor
deste projeto rodando. Para saber se a falha é real, rode com
`TEST_BASE_URL=http://127.0.0.1:9` **sem** servidor: o que falhar é dependente
de servidor; o que passar é lógica pura e vale como sinal.

Conclusão prática: **falha nessas 8 suítes sem dev server não é bug.** Leia o
`ci.yml` antes de "consertar" teste quebrado.

**Trava contra produção (INF-02).** O `.env` versionado aponta para o projeto
de produção (`styrwgbaiexckidrmnha`). Por isso `src/lib/rls-contract.test.ts`
aborta fora do CI com `suíte apontando para produção` quando a URL cai nesse
projeto — para rodar localmente, exporte `RLS_TEST_SUPABASE_URL` e
`RLS_TEST_ANON_KEY` apontando para um banco de teste. No CI o banco é o
descartável (`supabase start`) e a trava não atua.

Medido na `main` de 28/12/2026 (`a186a6e`): com o dev server no ar, a suíte
inteira d? **697 testes passando, 2 pulados, 0 falhas**. Sem
servidor, as mesmas 8 su?tes falham e o resto passa. A contagem de arquivos e de
testes muda a cada PR: a fonte ? `npx vitest run` (e `npm run docs:numeros` para
os n?meros dos documentos), nunca esta linha. Portanto, se algo estiver vermelho
com o servidor no ar, ? bug de verdade.

**Teste 7 — remoção declarada.** Arquivo apagado de propósito (cache de ferramenta,
artefato gerado) continua existindo nas refs de resgate para sempre. Em vez de
alarme eterno, ele se registra em `scripts/remocoes-declaradas.json` com data e
motivo escrito. O vigia lê esse arquivo e deixa de alarmar o caminho. **Não use
para esconder perda de trabalho:** só para o que foi removido de forma consciente,
com o conteúdo provado obsoleto.

Duas armadilhas que o critério de "sucessor declarado" já caiu, e que custaram
falso positivo:

1. A citação na `main` costuma ser o caminho **relativo** (`lib/supabase-env.ts`),
   não o nome do arquivo sozinho. Procurar só pelo nome achava tudo e "provava"
   sucessor para qualquer coisa.
2. O cache era indexado apenas pelo arquivo conferido, sem o que foi procurado,
   então a resposta de um contaminava a consulta de outro. A chave agora inclui o alvo.

## Migration marcada como aplicada não prova que o SQL rodou

Medido em 27/12/2026 neste projeto (`styrwgbaiexckidrmnha`): a
`20261226233000_limpa_alertas_cron_falsos` estava em `supabase_migrations` como
aplicada, mas os 3.108 eventos que ela apaga já não existiam antes dela — foram
apagados à mão no painel do Supabase. O histórico começa em `20261202120000`,
com carimbos em `12:00:00` redondos e em ordem: é marca de aplicação pelo
dashboard, não de `supabase db push`.

Consequência que engana: **`supabase db push` não re-aplica migration que já
consta como aplicada.** Uma migration de *dado* (DELETE, UPDATE, backfill) pode
estar registrada e nunca ter surtido efeito, e o repo fica parecendo em dia.

Como conferir, sempre que a migration mexer em dado e não só em estrutura:

```sql
DELETE FROM ...   -- na PR: comentar a quantidade que espera remover
```

Depois do deploy, medir em produção (Management API, `SELECT`) e comparar com o
número escrito na PR. Se o registro diz `sim` e o dado continua lá, é o caso
acima: abre PR nova com o `DELETE` que faltou — **não** apague linha de
`supabase_migrations` para forçar o push.

Arquivos: 169/169 batendo em 27/12/2026 (hoje a contagem sai de `npm run docs:numeros`, que l? `supabase/migrations/*.sql`), mas nenhuma diferença *estrutural* foi
medida — só de registro. Migration de DDL também pode ter sido aplicada fora,
então `pg_get_functiondef` / `information_schema` é a fonte da verdade, não a
tabela de histórico.

## Mergear a PR não aplica a migration no banco

Medido em 27/12/2026: **nenhum workflow do repo aplica DDL.** São `ci.yml`,
`deploy-producao.yml` e `vigia-branches.yml`, e nenhum roda `supabase db push`
nem `psql`. O Vercel publica o site, não o banco.

Sintoma que isso causa: mergear uma PR de migration, ver o CI verde, e o banco
continuar com a versão antiga. Aconteceu com a `20261227230000` (retenção do
histórico do cron): a `cron_history_purge` em produção continuou a antiga depois
do merge da #188, e o watchdog seguiu levando 1.000 ms por rodada.

Depois de mergear qualquer migration, **aplique à mão e prove**:

```bash
# db.<ref>.supabase.co é IPv6 e não resolve no WSL; use o pooler
psql "postgresql://postgres.styrwgbaiexckidrmnha:<senha>@aws-0-us-east-2.pooler.supabase.com:5432/postgres" \
  -v ON_ERROR_STOP=1 -f supabase/migrations/<arquivo>.sql

# a prova é o objeto, não a tabela de histórico
psql "$URL" -t -A -c "select pg_get_functiondef('public.cron_problems'::regproc)" | head -30
```

O host `aws-1-us-east-2.pooler.supabase.com` **não existe** (`ENOTFOUND`); é
`aws-0`. E migration que só cria índice em `cron.*` não entra por aqui: essas
tabelas pertencem a `supabase_admin` e `postgres` não tem `CREATE INDEX` nelas.

## `cron.job_run_details.status` não tem estado "em execução"

Medido em 27/12/2026: **78.727 de 78.727** linhas com `status = 'succeeded'`. Não
existe `running` nem `scheduled` — a linha nasce já finalizada, e `end_time` só é
preenchido ao terminar. Consequência prática: **é impossível detectar "está rodando
agora" olhando `status`**. Qualquer campo `em_curso` que exija `status = 'scheduled'`
é código morto: nunca será verdadeiro.

O sintoma que isso já causou: o `cron-watchdog` avalia `cron_problems()` a cada
15 min e, no mesmo segundo em que ele inicia, outros jobs do pg_cron também iniciam
(`:00`, `:15`, `:30`, `:45`). Um run recém-começado tem `end_time IS NULL`, caía no
ramo "interrompido no meio" e alarmava como `stalled`. Em 27/12 as 15:00Z gerou 4
`cron_stalled` falsos, um deles com 165 ms de vida (corrigido na #179 com carência
de 1 minuto).

Regras ao mexer em `cron_problems()`:

- Nunca usar `status` para saber se um run está em curso. Use `end_time IS NULL`
  **com** uma carência (hoje 1 minuto) para não confundir startup com run morto.
- Ao aplicar migration que troca a função ou suas tabelas, evite os minutos
  `:00/:15/:30/:45`: se o watchdog rodar no meio da troca, ele pode avaliar um
  estado transitório e gravar alerta falso. Depois de aplicar, **não** conclua pelo
  `count(*)` do instante — espere a próxima janela do watchdog e confira que
  `security_events` com `event_type LIKE 'cron_%'` não cresceu.
- Não apague os eventos falsos como "limpeza": sem entender a corrida, eles voltam
  na janela seguinte.

## Registro de sessão vai para `docs/historico/`

O `docs/ROADMAP.md` guarda só o que continua aberto e o que depende do dono.
Fechamentos de sessão, rodadas de varredura e histórico ficam em
`docs/historico/`, um arquivo por rodada, **sem reescrever** o que já está lá.
