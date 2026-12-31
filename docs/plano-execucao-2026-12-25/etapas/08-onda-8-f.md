# Onda 8: Desempenho, limpeza e documentação (parte 6 de 6): E190 a E190

Plano de 200 etapas do Brindes Web V1. Regras de execução, decisões e mapa de ondas: [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md). Rastreio por item: [matriz_rastreabilidade.md](../matriz_rastreabilidade.md).

### E190 · Verificar a onda 8 em produção: desempenho, limpeza e documentação

- **Rastreio:** IDs tratados na onda 8 (47, ver matriz)
- **Onda / ordem:** Onda 8 · depois de E154 a E189 · fecha a onda, não corre em paralelo
- **Objetivo de negócio:** Provar que as melhorias de desempenho e a limpeza não mudaram o que o visitante vê e que os documentos dizem a verdade.
- **Tipo:** verificação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** A onda 8 vai da E154 à E189. "Mergeado" não prova que está no ar: nenhum workflow aplica migration, e a publicação da Vercel já ficou bloqueada sem aviso (28/12). Esta etapa repete, depois de tudo fechado, as provas de produção das etapas da onda.
- **Escopo, fazer:**
  1. Conferir no CSV se todas as etapas da onda estão concluídas ou bloqueadas com motivo.
  2. Executar, só com leitura e conta de teste, cada item do checklist abaixo e colar a saída.
  3. Se um item falhar, reabrir a etapa que o entregou, com a saída; não corrigir aqui.
- **Escopo, NÃO fazer:** Não corrigir código nem banco nesta etapa; não enviar pedido de teste a empresa real.
- **Arquivos/objetos esperados:** `docs/plano-execucao-2026-12-25/plano_200_etapas.csv`; `docs/plano-execucao-2026-12-25/matriz_rastreabilidade.md`
- **Checklist de conclusão:**
  - [ ] No CSV, as etapas E154 a E189 estão `concluída` ou `bloqueada: motivo`; nenhuma `pendente`
  - [ ] (E160) A função de contagem por categoria existe em produção e não é executável por anon
  - [ ] (E175) `/sitemap-produtos.xml` mantém o `lastmod` de um produto depois de uma visita à página dele
  - [ ] (E177) Em transação revertida, INSERT de lead com apóstrofo no e-mail como `anon` passa
  - [ ] (E179) Home, busca, /kits, contato, login e os dois painéis respondem sem erro 401, 403 ou 500 depois de aplicar
  - [ ] (E180) pg_policies em produção sem auth.uid() solto e catálogo público respondendo 200
  - [ ] (E181) Em /buscar de produção, produto em promoção aparece na faixa do preço promocional
  - [ ] Resultado registrado no CSV; cada falha reabriu a etapa que a entregou
- **Evidência a anexar no fechamento:** saída de cada consulta, request ou leitura de painel, com data e hora.
- **Rollback:** Nada muda em produção.
- **Se travar:** registrar `bloqueada: motivo` no CSV e parar (regra 11); não pular para outra etapa nem contornar regra.
