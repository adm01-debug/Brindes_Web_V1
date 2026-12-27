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
sozinha pelo `npm install` (script `prepare`, que aponta `core.hooksPath` para
`.githooks`). Para ativar sem reinstalar:

```bash
git config core.hooksPath .githooks
```

Ela recusa a mensagem fora do padrao. Tipos aceitos: `feat fix chore infra docs
refactor test perf build ci style revert`.

## Antes de abrir a PR

```bash
npm run check:lockfile   # se mexeu em dependencia
npx tsc --noEmit
npm run lint
npm test
```

Teste que protege o comportamento deve ser **provado nos dois lados**: falha sem
o fix, passa com ele. Sem isso, o teste nao prova nada.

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
