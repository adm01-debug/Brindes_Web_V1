# P?gina de incidente ? Portal BrindesHub

Uma p?gina, para ser lida no meio do problema. Passo a passo t?cnico completo em
[`RUNBOOK.md`](./RUNBOOK.md).

## Quem recebe

- **Papel:** dono da conta (Vercel, Supabase, GitHub). ? quem destrava pausa de
  deploy, faturamento e chave. Enquanto a decis?o D17 n?o for respondida, o
  papel ? este ? n?o h? plant?o nomeado.
- **Contato e prazo:** ficam fora do reposit?rio, no local indicado pelo dono.
  Nada de telefone, e-mail ou nome de pessoa dentro do projeto.

## 10 primeiros minutos

1. **O site responde?** `curl -s -o /dev/null -w "%{http_code}\n" https://brindes-web-v1.vercel.app/`
   - `200` ? siga para o passo 3.
   - `503` com `X-Vercel-Error: DEPLOYMENT_PAUSED` ? ? pausa de faturamento,
     n?o ? c?digo. V? para o cen?rio "site fora do ar" do runbook.
   - `500` ou HTML de erro da Cloudflare ? v? para o mesmo cen?rio.
2. **O banco responde?** `curl -s -o /dev/null -w "%{http_code}\n" https://brindes-web-v1.vercel.app/api/public/health`
   - `200` com banco `ok` ? o problema ? de uma tela ou de dados, n?o do servi?o.
   - diferente de `200` ? banco, chave ou cota.
3. **Qu? vers?o est? no ar?** compare o ?ltimo merge da `main` com o deploy do
   painel da Vercel. Se o site est? numa vers?o antiga, o deploy falhou.
4. **O que mudou por ?ltimo?** as 3 PRs mais recentes mergeadas na `main`
   (`gh pr list --state merged --limit 3`). Se o sintoma come?ou depois de uma
   delas, o caminho ? voltar vers?o, n?o corrigir no escuro.
5. **Anote** hora, c?digo HTTP, `X-Vercel-Error` (se houver) e o ?ltimo commit.

## Quando pedir ajuda

- Pausa ou bloqueio de conta na Vercel, Supabase ou GitHub ? s? o dono da conta
  resolve.
- Suspeita de chave vazada, acesso indevido ou dado de cliente exposto ? pare o
  acesso (cen?rio "trocar chave" do runbook) antes de qualquer outra coisa.
- Mais de 30 minutos sem causa identificada, ou perda de dado ? chame o dono e
  registre o que j? foi tentado.

## Corre??o urgente

O caminho normal ? sempre o mesmo, com pressa tamb?m:

1. Branch nova a partir da `main` (`copilot/fix-<assunto>-<AAMMDD-HHMM>`), nunca
   na `main`.
2. PR com o check **Typecheck, lint e testes** verde; sem ele n?o mescla.
3. Quem mescla ? quem abriu a PR; mudan?a de banco, chave, CI ou custo passa
   antes pelo dono.
4. **Volte vers?o em vez de corrigir** quando a causa for desconhecida, o
   impacto for em p?ginas p?blicas ou a janela passar de 15 minutos. Reverter
   ? [`OPERACAO.md`](./OPERACAO.md) "Desfazer um deploy"; restaurar banco ?
   INF-01, agendado no [`ROADMAP.md`](./ROADMAP.md).
