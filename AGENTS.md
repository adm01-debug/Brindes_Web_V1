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
as tags existentes. Hoje há **66 no total (65 `arquivo/` + a tag `backup/`)**: 44
já no formato canônico (`20261206/`, `20261210/`, `20261212/`, `20261213/`,
`20261214/`, `20261223/`, `20261224/`) e 21 ainda com hífen (`2026-12-12/`,
`2026-12-13/`, `2026-12-14/`). Em 24 e 25/12/2026 as **21** tags com hífen
foram **duplicadas** para o formato canônico — mesmo commit, mesma mensagem nas
anotadas — sem apagar as originais; a paridade foi conferida par a par contra o
remoto e o resultado é **21 de 21 pares no mesmo commit**. (As 2 de
`2026-12-14/`, `capa-kit-assets` e `icone-tipos`, ficaram fora da primeira
passada e foram completadas em 25/12.) Se algum dia houver divergência entre o
par, a canônica não pode ser apagada antes de comparar com a antiga.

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
