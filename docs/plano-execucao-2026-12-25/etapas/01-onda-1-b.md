# Onda 1: Portal no ar e promessa verdadeira na tela (parte 2 de 2): E014 a E015

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E014 · Mostrar a saída do deploy ao vivo, o diagnóstico da Vercel na falha e corrigir os comentários

- **Rastreio:** CICD-02, DOC-03.16, DOC-03.17
- **Onda / ordem:** Onda 1 · depois da preparação (E001 a E005) · paralelizável com E008, E009, E010, E011, E012, E013
- **Objetivo de negócio:** Quando a publicação falhar, o dono vê no log o motivo (projeto pausado, deployment bloqueado) em vez de um X vermelho sem causa.
- **Tipo:** ci · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** `.github/workflows/deploy-producao.yml:138` guarda a saída do `vercel deploy --prod` em variável e só imprime no fim; no estouro dos 15 min (`:111`) nada aparece. O passo "Confirmar que a produção está no ar" (`:157-183`) não tem `if:` e é pulado quando "Publicar" falha. O comentário de `:26-29` promete o contrário. `.github/workflows/deploy-producao.yml:75,104` fala em build local, mas `:138` roda `vercel deploy --prod` sem `--prebuilt` (build remoto, como diz `docs/OPERACAO.md:84`). `:26-27` diz que tudo cabe em 20 min; a checagem leva até 10 (`:46,58`) e o passo Publicar até 15 (`:111`). O CICD-02, de outra área, mexe no mesmo arquivo.
- **Escopo, fazer:**
  1. Em `:138-142`, trocar a captura por `set -o pipefail` e `timeout --signal=INT 12m vercel deploy --prod --yes 2>&1 | tee /tmp/deploy.log`; ler a URL do arquivo.
  2. Criar o passo `Diagnóstico da Vercel` com `if: ${{ failure() }}` que consulta a API e imprime `paused`, `readyState` e o motivo do último deployment.
  3. Manter o `trap restaura EXIT` de `:130-136` como está e corrigir o comentário de `:26-29`.
  4. Depois da etapa do CICD-02, reler os comentários de `:26-29`, `:75` e `:104` contra o comando e os tempos que ficaram
  5. Corrigir para build remoto e para a soma real dos tetos; abrir a PR e deixá-la aberta para o dono por tocar `.github/`
  6. Se a etapa do CICD-02 já tiver corrigido os comentários, fechar DOC-03.16 e DOC-03.17 citando a PR dela
- **Escopo, NÃO fazer:** Não disparar `workflow_dispatch` a partir da branch (publica em produção); não remover o par apaga/restaura do Ignored Build Step. Não alterar comando, tempo limite nem passo do workflow: só comentário.
- **Arquivos/objetos esperados:** `.github/workflows/deploy-producao.yml`
- **Checklist de conclusão:**
  - [ ] Lacuna reconfirmada na `main` do dia (se já estiver resolvida: fechar como `resolvido por terceiros`, com a prova)
  - [ ] `rg -n 'saida=\$\(vercel deploy' .github/workflows/deploy-producao.yml` → 0 linhas
  - [ ] `rg -n 'failure\(\)' .github/workflows/deploy-producao.yml` → 1 linha, no passo de diagnóstico
  - [ ] Trecho do passo rodado local com um `vercel` falso que imprime e dorme: as linhas saem antes do fim e o código de saída é 124
  - [ ] `rg -n "build local" .github/workflows/deploy-producao.yml` → 0 linhas
  - [ ] O comentário do teto cita a soma da checagem com o `timeout-minutes` do passo Publicar do próprio arquivo
  - [ ] `git diff` da PR → só linhas iniciadas por `#`
  - [ ] Aprovação do dono registrada na PR ou na issue da etapa antes do merge ou da aplicação em produção
  - [ ] PR mergeada na `main` com o check "Typecheck, lint e testes" verde
  - [ ] Em produção: Run com falha do workflow `Deploy de produção` mostra no log `paused` e `readyState` do projeto na Vercel
  - [ ] Matriz e CSV atualizados: IDs desta etapa → `resolvido (E014)`, ou o que falta
- **Evidência a anexar no fechamento:** link da PR; link do run do workflow com o resultado.
- **Rollback:** Reverter o commit do workflow; nenhum estado externo muda / Reverter a PR.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.

### E015 · Verificar a onda 1 em produção: portal no ar e promessa verdadeira na tela

- **Rastreio:** IDs tratados na onda 1 (17, ver matriz)
- **Onda / ordem:** Onda 1 · depois de E006 a E014 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que o portal abre, que o pedido chega ao vendedor e que a tela não promete o que o sistema não faz.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 1 vai da E006 à E014. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E006 a E014 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E006) GET /api/public/health → 200 com "db":"ok" em 3 leituras com 10 min de intervalo
  - [ ] (E007) `pg_get_functiondef` de `submit_quote_cart` em produção mostra SECURITY DEFINER e `search_path=public`
  - [ ] (E009) Em produção, a função `leads_rate_limit` é a nova e o trigger está ativo em `public.leads`
  - [ ] (E014) Run com falha do workflow `Deploy de produção` mostra no log `paused` e `readyState` do projeto na Vercel
  - [ ] (E010) O JavaScript publicado de /auth em produção não contém 'já está no ar'
  - [ ] (E011) O HTML de /planos e /vender em produção não contém '+500', 'por e-mail' nem 'Relatórios mensais'
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
