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

As 43 tags anteriores a esta regra convivem com dois formatos antigos
(`2026-12-12/` e `20261223/`) e por isso não servem de exemplo — leia esta
seção, não as tags existentes.
