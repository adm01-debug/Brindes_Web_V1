<!-- Resgatado em 24/12/2026 de _resgate-agentes/20261224 (branch
origin/resgate/20261223/arquivos-soltos-agentes-20261224). Texto original
preservado; o que mudou desde 02/12/2026 está em "Atualização" no fim. -->

# Passagem — Brindes_Web_V1 (02/12/2026)

Contexto para começar um Project NOVO do Copilot neste sistema. Os chats antigos foram auditados e arquivados;
nada deles se perdeu (detalhe em `~/projetos/_docs/copilot-chats/Brindes_Web_V1/`).

## Regras

- Siga `~/REGRAS-DOS-AGENTES.md` (onde trabalhar, zero perda, Git, banco) e o `AGENTS.md` deste repositório.
- Clone oficial: `~/projetos/Brindes_Web_V1` (não trabalhe nele). Trabalho = worktree em `~/projetos/_worktrees/Brindes_Web_V1/<nome>` a partir de `origin/main`.

## Estado agora

- `main`: eb3ef11 01/12 08:49 fix(deps): cross-spawn 7.1.2 também no bun.lock (#3)
- PRs abertos: 1
  - #4 fix: recupera o portal — backend repontado, backdoor de service_role e 30+ funcionalidades — `claude_juca07/youthful-turing-yh1x7z` — aberto 2026-12-02
- Workflows quebrados na `main`: nenhuma issue [falha-main] aberta

## O que ficou dos chats antigos

- 1 chats auditados (0.00 GB). Branches e PRs deles: todos com destino conhecido no GitHub (entregues, abertos, ou fechados com motivo registrado).
- Tarefas abertas herdadas: 0 de segurança + 0 outras — NÃO VERIFICADAS (podem já estar feitas). Lista completa: `~/projetos/_docs/passagem/Brindes_Web_V1-BACKLOG-HERDADO.md`.

## Primeira mensagem sugerida

```
Leia ~/projetos/_docs/passagem/Brindes_Web_V1.md. Antes de qualquer mudança: confira os PRs abertos e as falhas da main listadas,
depois verifique no código atual os itens de segurança herdados (feito / pendente / obsoleto, com evidência arquivo:linha).
Trabalhe só em worktree, um PR por tarefa, e feche cada resposta com 3 próximos passos.
```


## Atualização — 24/12/2026

O retrato acima é de 02/12/2026 e envelheceu. Estado conferido hoje:

- `main` = `9ffff23` (não `eb3ef11`). O `#4` citado foi entregue; não há PR aberta.
- Branch no remoto: só a `resgate/20261223/arquivos-soltos-agentes-20261224`,
  que trazia estes dois documentos. Conteúdo dela foi movido para cá.
- Sem worktree além do clone oficial, 43 tags `arquivo/*` (backup de branch
  apagada — ver item 0.8 do `docs/ROADMAP.md`).
- Deploy: o congelamento de dezembro não era `VERCEL_TOKEN`, era o *Ignored Build
  Step* do projeto Vercel (item 0.6 do `docs/ROADMAP.md`).
