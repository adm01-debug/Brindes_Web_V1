# Como contribuir (vale para gente e para agente de IA)

Regras de onde trabalhar, preservacao de trabalho e seguranca estao em
`~/REGRAS-DOS-AGENTES.md` (regra do dono). Este arquivo cobre o que e especifico
deste repositorio.

## Antes de escrever codigo

1. `git fetch origin` e confira se ja existe PR aberta tocando os mesmos arquivos
   (`gh pr list --state open`). PR aberta no mesmo arquivo: pare e avise.
2. Trabalhe em worktree, nunca no clone de referencia:

   ```bash
   git worktree add ~/projetos/_worktrees/Brindes_Web_V1/<nome> -b copilot/<tipo>-<slug>-<AAMMDD-HHMM> origin/main
   ```

## Commits

Mensagem no formato `tipo(escopo): assunto`, em PT-BR. A guarda é ativada
sozinha pelo `npm ci` (script `prepare`, que aponta `core.hooksPath` para
`.githooks`). Para ativar sem reinstalar:

```bash
git config core.hooksPath .githooks
```

Ela recusa a mensagem fora do padrao. Tipos aceitos: `feat fix chore infra docs
refactor test perf build ci style revert`.

## Antes de gravar o commit (hook pre-commit)

Com o `core.hooksPath` ativo, `.githooks/pre-commit` roda:

- `npx eslint` nos arquivos `.ts` e `.tsx` em stage;
- `npx tsc --noEmit` uma vez, quando ha pelo menos um desses arquivos.

Commit so de `.md`, `.json` ou imagem nao paga nada, e sem `node_modules`
(o hook sai limpo — conferir sem ferramenta instalada nao e possivel).

`--no-verify` e aceitavel em dois casos: commit de WIP que nao vai ser enviado,
ou quando a falha ja existe na `main` e nao tem relacao com o que voce tocou.
Nesse segundo caso, escreva o motivo na PR — commit que passa com `--no-verify`
sem explicacao e o mesmo que desligar a guarda.

Medido em 01/01/2026: commit so de `.md` -> exit 0 (hook nao roda nada);
`.ts` com simbolo sem uso -> exit 1 (lint); `.ts` com erro de tipo -> exit 1
(typecheck); `.ts` limpo -> exit 0.

## Lint com tipos: erro do banco descartado reprova (QUAL-05 / E170)

`eslint.config.js` usa `recommendedTypeChecked` (parser com projeto). Regras que
viram **erro**:

- `@typescript-eslint/no-floating-promises` (com `ignoreVoid: true`): chamada de
  funcao `async` sem `await`, `.catch` ou `void`. Escrever `void qc.invalidateQueries(...)`
  diz "nao espero o retorno"; esquecer `await` em gravacao nao compila mais.
- `no-restricted-syntax`: `await supabase.from(...).delete/update/insert/upsert/rpc(...)`
  usado como instrucao solta, sem ler `error`, e erro de lint.

Demais regras de tipo (`no-unsafe-*`, `no-misused-promises`, `only-throw-error`...)
entram como `warn` (260 avisos herdados em 01/01/2027). `src/components/ui/**`,
`src/integrations/supabase/types.ts` e `vitest.config.ts` ficam fora do lint.

Medido em 01/01/2027: `npx eslint .` -> 0 erros, 260 avisos; `npx tsc --noEmit`
-> 0 erros; prova negativa: `await supabase.from("products").delete()` solto em
`src/lib/favorites-cache.ts` -> erro `no-restricted-syntax` na linha (removido
depois).

## Antes de abrir a PR

```bash
npm run check:lockfile   # se mexeu em dependencia
npx tsc --noEmit
npm run lint
npm test
```

Teste que protege o comportamento deve ser **provado nos dois lados**: falha sem
o fix, passa com ele. Sem isso, o teste nao prova nada.

## Migration nova precisa dizer como voltar

Toda migration em `supabase/migrations/` com timestamp posterior a
`20261227240000` precisa de um cabeçalho com o caminho de volta — exigido por
`src/lib/schema-guards.test.ts` (BD-03, E098):

```sql
-- VOLTA: ALTER TABLE public.exemplo DROP COLUMN exemplo;
```

ou, quando não existe volta possível:

```sql
-- VOLTA: sem volta (apaga linha de histórico; cópia guardada em arquivo/<data>/<nome>)
```

Bloco vazio não passa: bloco `-- VOLTA:` sem SQL e `sem volta` sem motivo são
reprovados. Migration destrutiva (`DROP COLUMN`, `DROP TABLE`, apagar dado) sai
só em PR posterior à publicação do código que deixou de usar o objeto — nunca
na mesma PR que remove o código.

## O que fica para o dono decidir (PR aberta, sem merge)

- DDL / migration em banco de producao
- CI, workflows, segredos, Dockerfile, stack/Swarm, Traefik
- Delecao de dado, mudanca de arquitetura ou custo
- Conflito com PR de outro agente

## Nunca

- Commitar em `main`.
- Commitar em branch que voce nao criou.
- Apagar branch/tag/estado de outro agente.
- Registrar segredo no codigo, no commit ou na PR.
