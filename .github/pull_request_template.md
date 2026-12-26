<!--
Titulo = o que muda (nao "implementei X"). Corpo = causa e evidencia.
Apague as secoes que nao se aplicam; deixe "NAO VERIFICADO" onde nao rodou.
-->

## Causa / por quê

<o defeito ou a lacuna, com arquivo:linha. Se for funcionalidade nova: o que o usuario nao conseguia fazer antes.>

## O que muda

<comportamento antes -> depois>

## Verificado de verdade

- [ ] typecheck: `<comando>` ->
- [ ] lint: `<comando>` ->
- [ ] testes: `<comando>` -> `<N passed>`
- [ ] testado nos dois lados? (falha sem o fix, passa com o fix)
- [ ] precisa de DDL / migration? **SIM -> PR fica aberta para o dono**
- [ ] mexe em CI, segredos, Dockerfile, infra ou custo? **SIM -> PR fica aberta para o dono**

## Deploy

<rota alterada, se houver; confirmação do deploy após o merge>
