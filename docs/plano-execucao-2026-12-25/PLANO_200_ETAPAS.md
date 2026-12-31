# Plano de execução em 200 etapas: Brindes Web V1

Plano escrito para ser executado por agentes de IA, uma etapa por vez. Este documento não executa nada: só organiza o que a auditoria registrou como planejado e não executado.

## 1. Cabeçalho

| Campo | Valor |
|---|---|
| Sistema | Brindes Web V1 (BrindesHub), portal de fornecedores de brindes |
| Repositório | `adm01-debug/Brindes_Web_V1`, branch base `main` (repositório público) |
| Fonte do escopo | `docs/AUDITORIA-2026-12.md`: auditoria técnica de 25/12/2026, feita sobre o commit `62629a9`, 20 dimensões, nota 4,9 de 10, com nota de atualização de 26/12 |
| Fonte complementar | `docs/ROADMAP.md`: pendências do dono (seções 0, 2.7 e 5b) e rodadas de correção até 28/12/2026 |
| Por que esta fonte | O repositório não tem documento chamado "Planejado × Não executado". `docs/passagem/Brindes_Web_V1-BACKLOG-HERDADO.md` está vazio e manda usar a auditoria, que é o inventário mais completo e mais recente de pendências |
| Código reconferido | `main` em `a1e25b7` (29/12/2026, PR #185). Entre a auditoria e esse commit entraram 51 commits |
| Data do plano | 31/12/2026 |
| Pasta | `docs/plano-execucao-2026-12-25/` |

**Arquivos lidos por inteiro:** `docs/AUDITORIA-2026-12.md` (1.898 linhas, 181 KB), `docs/ROADMAP.md` (1.531 linhas, 136 KB), `AGENTS.md` (306 linhas), `docs/passagem/` (2 arquivos), `.github/CODEOWNERS`, `.github/pull_request_template.md` e os 3 workflows. `docs/OPERACAO.md` e `docs/SEGURANCA.md` foram lidos nos trechos citados pelas etapas.

**Como cada item foi reconferido:** por leitura do código da `main` em `a1e25b7` (arquivo e linha citados na matriz). Nenhum teste, build ou migration foi executado para escrever este plano.

**Medido em 31/12/2026:**

- O site responde **503 `DEPLOYMENT_PAUSED`** em `https://brindes-web-v1.vercel.app/api/public/health`. O projeto `brindes-web-v1` (time `promo-brindes-2027`) aparece como não publicado; as 8 últimas publicações de produção estão `BLOCKED` (de 28/12 a 29/12) e a última `READY` é a do commit `e7b3afa` (27/12).
- Nenhuma PR aberta no repositório.
- Proteção da `main`: 1 check obrigatório ("Typecheck, lint e testes"), sem exigir branch atualizada, sem valer para administradores e sem revisão obrigatória.

**Não verificado (e por quê):**

- Banco de produção (`styrwgbaiexckidrmnha`): nenhum conector disponível em 31/12 listava o projeto. Tudo o que depende de produção (migrations aplicadas, permissões reais, rotinas, dados fora das regras) está marcado como `não verificável` e vira leitura nas etapas E002 a E005.
- Painéis da Supabase, da Vercel e do GitHub (backup, travas de login, variáveis, varreduras de segurança): não lidos; a própria auditoria registra o mesmo limite na seção "O que não deu para auditar".
- Comportamento em navegador: não testado, e o site está fora do ar.

**Números:**

- Itens lidos da fonte: **225** (170 abertos, 20 parciais, 8 não verificáveis sem produção ou painel, 21 que dependem só do dono, 6 resolvidos).
- Em aberto: **218**. Com etapa: **197**. Só com decisão do dono: **13**. Adiados para a próxima leva: **8**. Excluídos: **7**.
- Gravidade dos itens em aberto: 5 críticos, 43 altos, 97 médios, 73 baixos.
- Etapas: **200** (5 de preparação, 185 de execução em 8 ondas, 10 de fechamento). Risco R3, com aprovação humana: **85**. Etapas que nascem bloqueadas por decisão: **35**.
- Decisões pendentes do dono: **34**.

## 2. Resumo para o dono

1. O portal está fora do ar desde 28/12 (projeto pausado na Vercel). A E006 religa o site e depende de você no painel; a decisão D01 evita a próxima pausa.
2. As correções de 25 e 26/12 que religaram pedido, foto e kit estão no código, mas a do carrinho não tem confirmação em produção (E005 e E007).
3. Carrinho com 6 ou mais itens da mesma loja é recusado inteiro, e o anunciante não recebe e-mail de pedido novo (E008, E009 e D07).
4. A troca das chaves pedida em 06/12 segue sem registro, e as falhas em que uma conta altera dado de outra continuam abertas (onda 2; decisões D03 e D02).
5. A página de privacidade promete prazos que o banco não cumpre desde a pausa dos expurgos em 26/12 (E012 e D06).
6. Não há prova de backup nem de restauração, e só existe o ambiente de produção (D08 e D09).
7. Das 200 etapas, 85 mexem em banco, chave, esteira ou custo e só andam com o seu sim; 35 esperam uma das 34 decisões da seção 3.
8. As 5 decisões mais urgentes: D01, D02, D03, D04 e D05.

## 3. Decisões pendentes

Cada decisão traz as opções, a recomendação e o que os executores fazem se não houver resposta. O detalhe está em [decisoes_pendentes.md](decisoes_pendentes.md) e [decisoes_pendentes_2.md](decisoes_pendentes_2.md). Etapa bloqueada por decisão vai para o fim da fila da onda.

| Nº | Pergunta ao dono | Etapas bloqueadas |
|---|---|---|
| D01 | A Vercel pausou ou bloqueou o site quatro vezes em dezembro e ele está fora do ar desde 28/12. Em qual plano ou time o site deve ficar? | E105 |
| D02 | Posso aplicar no banco de produção as correções que impedem uma conta de reescrever mensagem, resposta, pedido, conversa, papel e arquivo de outra? | E032, E034, E036, E038 |
| D03 | Quando podemos trocar as chaves do banco? A troca pede cerca de 1 hora com você no painel e pode deixar o site instável por alguns minutos. | E023, E025 |
| D04 | O repositório é público e traz o relato das falhas ainda abertas. Deixamos público ou tornamos privado? | nenhuma (item só com a decisão) |
| D05 | Os planos Pro e Premium prometem coisas que o sistema não faz. Tiramos a promessa do ar agora e construímos depois, ou construímos antes de vender? | nenhuma (item só com a decisão) |
| D06 | Em 26/12 a regra passou a ser guardar tudo, mas a página de privacidade promete apagar pedidos em 24 meses e registros em 180 dias. Qual das duas vale? | E012, E138 |
| D07 | Autoriza contratar um serviço de envio de e-mail para avisar o anunciante de cada pedido novo? Qual conta e qual endereço de remetente usar? | E139, E140 |
| D08 | Se o plano atual da Supabase não tiver backup diário, onde fazemos a cópia de segurança do banco e das fotos? | E100 |
| D09 | Podemos criar um segundo projeto na Supabase só para testes e prévias, para ninguém mais testar no banco real? | E103, E104 |
| D10 | Posso usar o Sentry da empresa para vigiar se o site está no ar a cada 5 minutos, receber os erros de tela e de servidor e avisar você quando algo cair? | E056, E057, E061, E109 |
| D11 | As contas de administrador passam a exigir um código do celular (aplicativo autenticador) além da senha? | E049, E050, E051 |
| D12 | Hoje todo merge vai ao ar pela Vercel mesmo que os testes falhem. Quer que a publicação só aconteça depois de os testes passarem? | E083 |
| D13 | Quem confere as mudanças de banco, de publicação e de integração antes de entrarem? Hoje a mesma conta escreve e aprova. | E099 |
| D14 | Que data vale para cada ação que só você pode fazer (troca de chaves, token da Vercel, credencial do Google)? | E016 |
| D15 | Autoriza criar um acesso só de leitura ao banco para um robô conferir todo dia se banco e repositório estão iguais? | E068 |
| D16 | O editor Lovable ainda vai ser usado para mexer neste sistema? Ele mantém um segundo arquivo de versões que diverge do que o CI e a produção usam. | E086 |
| D17 | Quando o site cair, quem recebe o aviso e em quanto tempo deve agir? | E113 |
| D18 | Quando alguém pedir para excluir a conta, quantos dias damos para desistir e o que fica guardado dos pedidos que outra empresa já recebeu? | E145, E146, E147 |
| D19 | Quer poder desligar o pedido de orçamento ou o chat em 1 minuto, sem publicar versão nova, se houver abuso? | E148, E149 |
| D20 | O site tem duas páginas para a mesma coisa ("Datas comemorativas" e "Brindes por data") e o vendedor marca data em dois lugares. Qual endereço fica valendo? | E150, E151, E152 |
| D21 | Os 4 apagamentos automáticos de histórico (pedidos antigos, visitas, auditoria e eventos de segurança) estão pausados desde 26/12. Religamos? | nenhuma (item só com a decisão) |
| D22 | Criamos um token de longa duração da Vercel para o GitHub publicar e diagnosticar o site quando a publicação automática falhar? | nenhuma (item só com a decisão) |
| D23 | O endereço do site e o código do banco estão escritos em 4 pontos do sistema. Tiramos agora ou só quando houver domínio próprio? | nenhuma (item só com a decisão) |
| D24 | O limite de envios por visitante é contado na memória de cada servidor e zera sozinho. Levamos esse controle para a hospedagem ou para o banco? | nenhuma (item só com a decisão) |
| D25 | Há um índice do histórico das rotinas que só você consegue criar, colando 2 comandos no SQL Editor da Supabase. Criamos? | nenhuma (item só com a decisão) |
| D26 | Os 12 produtos e as 4 capas de kit usam ilustrações, não fotos. Você tem fotos reais para trocar agora? | nenhuma (item só com a decisão) |
| D27 | Contratamos um teste de invasão feito por empresa de fora? | nenhuma (item só com a decisão) |
| D28 | Colocamos um teste anti-robô (captcha) no cadastro agora? | nenhuma (item só com a decisão) |
| D29 | A sessão do usuário fica guardada no navegador, como é o padrão da biblioteca. Aceitamos esse risco ou refazemos o login para guardar no servidor? | nenhuma (item só com a decisão) |
| D30 | O vendedor pode hoje voltar um pedido de 'ganho' para 'novo'. Travamos essas voltas ou só registramos quem mudou? | nenhuma (item só com a decisão) |
| D31 | Produto excluído pelo vendedor: guardar fotos e dados para sempre ou apagar de vez depois de um prazo? Qual prazo? | nenhuma (item só com a decisão) |
| D32 | Quer guardar os registros técnicos do site por 30 dias para investigar problema do dia anterior? Na Vercel isso pode exigir plano pago ou serviço extra. | nenhuma (item só com a decisão) |
| D33 | Quais metas o portal deve cumprir? A auditoria sugere: 99,5% do tempo no ar, página principal carregando em até 2,5 s para 75% das visitas e mais de 99% dos orçamentos enviados com sucesso. | nenhuma (item só com a decisão) |
| D34 | Vale guardar por 1 minuto, na rede da Vercel, as páginas públicas vistas por quem não está logado, para aguentar pico de robôs e campanha gastando menos? | nenhuma (item só com a decisão) |

## 4. Regras globais de execução

1. Uma etapa por vez por agente. Antes de começar, marque no CSV `em andamento`, com o seu nome, a data e a hora. Não pegue etapa já marcada por outro.
2. Liste as PRs abertas. Se houver PR aberta nos mesmos arquivos, pare e reporte; não trabalhe em cima dela.
3. Branch nova a partir da `main` atualizada: `claude/<tipo>-P200-E<NNN>-<slug>-<AAMMDD-HHMM>` (tipo: fix, feat, chore, infra ou docs). Nunca commit na `main` nem em branch de outro agente.
4. Diff mínimo: só o que a etapa pede. Outro problema vai para "Achados fora de escopo" (seção 9), sem correção.
5. Commits curtos em português, com prefixo do tipo. A PR traz a etapa (`P200 E<NNN>`), os IDs, o que mudou e o que foi verificado de verdade.
6. Risco R3 (DDL, deleção, RLS e permissão, segredo, CI, infraestrutura, custo, arquitetura): abrir a PR e não mergear nem aplicar sem aprovação humana registrada.
7. Nunca afirme ter testado o que não rodou. Item não verificado recebe `não verificado: motivo`.
8. Ao concluir: marque os itens, anexe as evidências, atualize a matriz e o status no CSV (`concluída`, `bloqueada: motivo` ou `revertida`).
9. As restrições do dono valem acima deste plano: nunca commitar na `main`; sempre PR; merge na `main` é produção (a integração Git da Vercel publica o site); DDL em produção, CI, segredos, deleção, arquitetura e custo só com a aprovação dele; segredo nunca em código, commit ou resposta; escrita no GitHub pelo conector `GITHUB - MCP - FOREVER`.
10. Primeiro item de toda etapa: reconfirmar a lacuna na `main` do dia. O código muda depressa: as linhas citadas são de `a1e25b7`. Se já foi resolvida, feche como `resolvido por terceiros`, com a prova.
11. Travou: registre o bloqueio na etapa e pare. Não pule para outra, não amplie o escopo, não contorne regra.
12. A preparação (E001 a E005) fecha antes da onda 1. Uma onda só começa quando as dependências das anteriores fecharam. Etapa bloqueada por decisão vai para o fim da fila da onda.
13. Migration: nenhum workflow aplica migration. Depois do merge ela é aplicada à mão no banco de produção e provada pelo objeto (definição da função, `information_schema`, `pg_policies`), como manda o `AGENTS.md`. Toda migration tem de ser compatível com o site que já está no ar. PR com migration ou com `.github/` fica aberta para o dono (`.github/CODEOWNERS`).
14. Só existe o ambiente de produção: desenvolvimento e prévia de PR usam o banco real. Teste que grava roda no banco local do CI, nunca apontado para produção.
15. Enquanto a E006 não fechar, o site está fora do ar: etapa de tela ou de rota pode ser mergeada, mas o item "Em produção" do checklist fica aberto até a publicação voltar.
16. O repositório é público: não descreva falha de segurança em PR, commit ou issue além do ID e do que a auditoria já publica; o detalhe vai ao dono em particular. Nunca escreva valor de segredo, senha ou chave, nem dado pessoal de cliente.
17. O repositório é ligado ao Lovable: não reescreva o histórico da `main`.

Classes de risco: **R0** documento ou código morto, sem efeito em execução; **R1** tela ou lógica reversível por revert; **R2** rota de servidor, integração ou rotina agendada; **R3** exige aprovação humana.

## 5. Mapa de ondas

| Onda | Etapas | Qtde | R3 | Bloqueadas por decisão | Critério de saída |
|---|---|---|---|---|---|
| Preparação | E001 a E005 | 5 | 0 | 0 | `main`, acessos e estado real de produção conhecidos e registrados |
| 1. Portal no ar e promessa verdadeira na tela | E006 a E015 | 10 | 5 | 1 | E015: Provar que o portal abre, que o pedido chega ao vendedor e que a tela não promete o que o sistema não faz |
| 2. Dado de um não pode ser lido, forjado ou apagado por outro | E016 a E054 | 39 | 24 | 10 | E054: Provar que uma conta não lê, não forja e não apaga dado de outra, e que as chaves trocadas valem |
| 3. Avisos, rotinas e alarmes que deveriam rodar | E055 a E069 | 15 | 12 | 4 | E069: Provar que os avisos e as rotinas rodam e que o alarme avisa quando param |
| 4. Ligar ou remover o que ficou solto | E070 a E081 | 12 | 3 | 0 | E081: Provar que o que estava solto foi ligado ou removido, sem sobra |
| 5. Base: esteira, testes com papel real, ambiente de teste e volta de versão | E082 a E116 | 35 | 18 | 9 | E116: Provar que a esteira barra erro antes de publicar, que os testes usam papel real e que a volta de versão funciona |
| 6. Funcionalidades parciais de maior impacto | E117 a E137 | 21 | 7 | 0 | E137: Provar que as funcionalidades completadas funcionam para quem compra e para quem vende |
| 7. Funcionalidades não iniciadas que dependem do dono | E138 a E153 | 16 | 8 | 11 | E153: Provar que as funcionalidades novas aprovadas pelo dono estão no ar e as não aprovadas seguem bloqueadas |
| 8. Desempenho, limpeza e documentação | E154 a E190 | 37 | 8 | 0 | E190: Provar que as melhorias de desempenho e a limpeza não mudaram o que o visitante vê e que os documentos dizem a verdade |
| Fechamento | E191 a E200 | 10 | 0 | 0 | todo ID resolvido, bloqueado, adiado ou descartado com motivo; relatório entregue |

### Dependências por onda

Só as dependências dentro da mesma onda aparecem no desenho. Dependência de etapa de onda anterior está na linha "Onda / ordem" de cada etapa e na coluna `depende_de` do CSV. A última etapa de cada onda (verificação) depende de todas as outras.

**Onda 1** (E006 a E015)

```mermaid
graph LR
  E008 --> E009
  E006 --> E010
  E006 --> E011
  E006 --> E012
  LIVRES["sem dependência na onda: 3 etapas"] --> E015
  E009 --> E015
  E010 --> E015
  E011 --> E015
  E012 --> E015
```

Sem dependência dentro da onda: E007, E013, E014.

**Onda 2** (E016 a E054)

```mermaid
graph LR
  E017 --> E018
  E017 --> E020
  E019 --> E020
  E020 --> E021
  E022 --> E023
  E022 --> E024
  E024 --> E025
  E023 --> E025
  E023 --> E027
  E025 --> E027
  E026 --> E027
  E021 --> E031
  E030 --> E031
  E031 --> E032
  E021 --> E033
  E030 --> E033
  E033 --> E034
  E021 --> E035
  E035 --> E036
  E021 --> E037
  E037 --> E038
  E021 --> E040
  E040 --> E041
  E021 --> E043
  E043 --> E045
  E044 --> E045
  E049 --> E050
  E050 --> E051
  LIVRES["sem dependência na onda: 10 etapas"] --> E054
  E018 --> E054
  E027 --> E054
  E032 --> E054
  E034 --> E054
  E036 --> E054
  E038 --> E054
  E041 --> E054
  E045 --> E054
  E051 --> E054
```

Sem dependência dentro da onda: E016, E028, E029, E039, E042, E046, E047, E048, E052, E053.

**Onda 3** (E055 a E069)

```mermaid
graph LR
  E055 --> E056
  E058 --> E059
  E056 --> E061
  E064 --> E065
  LIVRES["sem dependência na onda: 7 etapas"] --> E069
  E059 --> E069
  E061 --> E069
  E065 --> E069
```

Sem dependência dentro da onda: E057, E060, E062, E063, E066, E067, E068.

**Onda 4** (E070 a E081)

```mermaid
graph LR
  E070 --> E073
  E072 --> E073
  E077 --> E078
  LIVRES["sem dependência na onda: 6 etapas"] --> E081
  E073 --> E081
  E078 --> E081
```

Sem dependência dentro da onda: E071, E074, E075, E076, E079, E080.

**Onda 5** (E082 a E116)

```mermaid
graph LR
  E093 --> E094
  E094 --> E095
  E095 --> E096
  E082 --> E096
  E103 --> E104
  E108 --> E109
  E111 --> E112
  LIVRES["sem dependência na onda: 23 etapas"] --> E116
  E096 --> E116
  E104 --> E116
  E109 --> E116
  E112 --> E116
```

Sem dependência dentro da onda: E083, E084, E085, E086, E087, E088, E089, E090, E091, E092, E097, E098, E099, E100, E101, E102, E105, E106, E107, E110, E113, E114, E115.

**Onda 6** (E117 a E137)

```mermaid
graph LR
  E117 --> E118
  E120 --> E121
  E121 --> E122
  E121 --> E123
  E126 --> E127
  E117 --> E129
  E129 --> E130
  E132 --> E133
  E131 --> E133
  E133 --> E136
  LIVRES["sem dependência na onda: 6 etapas"] --> E137
  E118 --> E137
  E122 --> E137
  E123 --> E137
  E127 --> E137
  E130 --> E137
  E136 --> E137
```

Sem dependência dentro da onda: E119, E124, E125, E128, E134, E135.

**Onda 7** (E138 a E153)

```mermaid
graph LR
  E139 --> E140
  E141 --> E142
  E142 --> E143
  E144 --> E145
  E145 --> E146
  E146 --> E147
  E148 --> E149
  E150 --> E151
  E150 --> E152
  LIVRES["sem dependência na onda: 1 etapas"] --> E153
  E140 --> E153
  E143 --> E153
  E147 --> E153
  E149 --> E153
  E151 --> E153
  E152 --> E153
```

Sem dependência dentro da onda: E138.

**Onda 8** (E154 a E190)

```mermaid
graph LR
  E154 --> E155
  E157 --> E158
  E160 --> E161
  E162 --> E165
  E163 --> E165
  E161 --> E165
  E155 --> E168
  E154 --> E173
  E178 --> E179
  E179 --> E180
  LIVRES["sem dependência na onda: 22 etapas"] --> E190
  E158 --> E190
  E165 --> E190
  E168 --> E190
  E173 --> E190
  E180 --> E190
```

Sem dependência dentro da onda: E156, E159, E164, E166, E167, E169, E170, E171, E172, E174, E175, E176, E177, E181, E182, E183, E184, E185, E186, E187, E188, E189.

## 6. Etapas e matriz

As 200 etapas estão em arquivos por onda, na pasta `etapas/`, todas no mesmo formato.

| Arquivo | Etapas |
|---|---|
| [etapas/00-preparacao.md](etapas/00-preparacao.md) | E001 a E005 |
| [etapas/01-onda-1-a.md](etapas/01-onda-1-a.md) | E006 a E013 |
| [etapas/01-onda-1-b.md](etapas/01-onda-1-b.md) | E014 a E015 |
| [etapas/02-onda-2-a.md](etapas/02-onda-2-a.md) | E016 a E022 |
| [etapas/02-onda-2-b.md](etapas/02-onda-2-b.md) | E023 a E028 |
| [etapas/02-onda-2-c.md](etapas/02-onda-2-c.md) | E029 a E034 |
| [etapas/02-onda-2-d.md](etapas/02-onda-2-d.md) | E035 a E040 |
| [etapas/02-onda-2-e.md](etapas/02-onda-2-e.md) | E041 a E047 |
| [etapas/02-onda-2-f.md](etapas/02-onda-2-f.md) | E048 a E054 |
| [etapas/03-onda-3-a.md](etapas/03-onda-3-a.md) | E055 a E060 |
| [etapas/03-onda-3-b.md](etapas/03-onda-3-b.md) | E061 a E066 |
| [etapas/03-onda-3-c.md](etapas/03-onda-3-c.md) | E067 a E069 |
| [etapas/04-onda-4-a.md](etapas/04-onda-4-a.md) | E070 a E076 |
| [etapas/04-onda-4-b.md](etapas/04-onda-4-b.md) | E077 a E081 |
| [etapas/05-onda-5-a.md](etapas/05-onda-5-a.md) | E082 a E088 |
| [etapas/05-onda-5-b.md](etapas/05-onda-5-b.md) | E089 a E096 |
| [etapas/05-onda-5-c.md](etapas/05-onda-5-c.md) | E097 a E103 |
| [etapas/05-onda-5-d.md](etapas/05-onda-5-d.md) | E104 a E110 |
| [etapas/05-onda-5-e.md](etapas/05-onda-5-e.md) | E111 a E116 |
| [etapas/06-onda-6-a.md](etapas/06-onda-6-a.md) | E117 a E124 |
| [etapas/06-onda-6-b.md](etapas/06-onda-6-b.md) | E125 a E130 |
| [etapas/06-onda-6-c.md](etapas/06-onda-6-c.md) | E131 a E137 |
| [etapas/07-onda-7-a.md](etapas/07-onda-7-a.md) | E138 a E144 |
| [etapas/07-onda-7-b.md](etapas/07-onda-7-b.md) | E145 a E150 |
| [etapas/07-onda-7-c.md](etapas/07-onda-7-c.md) | E151 a E153 |
| [etapas/08-onda-8-a.md](etapas/08-onda-8-a.md) | E154 a E161 |
| [etapas/08-onda-8-b.md](etapas/08-onda-8-b.md) | E162 a E170 |
| [etapas/08-onda-8-c.md](etapas/08-onda-8-c.md) | E171 a E177 |
| [etapas/08-onda-8-d.md](etapas/08-onda-8-d.md) | E178 a E182 |
| [etapas/08-onda-8-e.md](etapas/08-onda-8-e.md) | E183 a E189 |
| [etapas/08-onda-8-f.md](etapas/08-onda-8-f.md) | E190 a E190 |
| [etapas/09-fechamento.md](etapas/09-fechamento.md) | E191 a E200 |
| [matriz_rastreabilidade.md](matriz_rastreabilidade.md) | matriz de rastreabilidade: itens ARQ-01 a DOC-05, com as etapas que os tratam |
| [matriz_rastreabilidade_2.md](matriz_rastreabilidade_2.md) | matriz de rastreabilidade: itens DOC-06 a OBS-TST-01, com as etapas que os tratam |
| [matriz_rastreabilidade_3.md](matriz_rastreabilidade_3.md) | matriz de rastreabilidade: itens OPER-01 a VAL-11, com as etapas que os tratam |
| [decisoes_pendentes.md](decisoes_pendentes.md) e [decisoes_pendentes_2.md](decisoes_pendentes_2.md) | as decisões do dono, com opções e recomendação |
| [plano_200_etapas.csv](plano_200_etapas.csv) | controle: status, agente, PR, deploy e data de cada etapa |

## 7. Apêndice: excluídos

Itens da fonte que não geram etapa, com o motivo.

| ID | Item | Motivo |
|---|---|---|
| VAL-02 | Preço em formato brasileiro ('1.500' virava R$ 1,50) | resolvido, src/lib/preco.ts:20-71 usado em preço, faixas e variações (PRs #166 e #175) |
| OBS-DAD-03 | Sem controle de versão na edição (último a salvar vence) | sem achado nem aceite; cada empresa tem um só dono (owner_id único), o caso reproduzido é DAD-12 |
| BD-01 | Índice funcional impedia gravar foto e kit | resolvido, PR #146 (migration 20261225160000:70-76; aplicada em 26/12 segundo a auditoria:983-989) |
| QUAL-01 | Formulário de produto apagava dados se a carga falhasse | resolvido, PRs #149 (63f8af3) e #151 (a82d296); resíduo da remoção de foto em OBS-QUAL-01 |
| QUAL-02 | Observação do carrinho não aceitava espaço | resolvido, PR #148 (69ca21b); gravação por tecla segue em PERF-05; teste por regex é TST-03 |
| QUAL-03 | Indicadores do painel viravam zero quando a consulta falhava | resolvido, PR #150 (4b7bdcb) |
| QUAL-04 | Cartão "Visualizações (30 dias)" usava 7 dias | resolvido, PR #150 (4b7bdcb) |

Também não geram etapa própria os itens que a auditoria repete em duas dimensões: na matriz eles aparecem com "via <ID>" e são fechados pelas etapas do item dono.

## 8. Apêndice: adiados para a próxima leva

Itens reais, de gravidade baixa, que ficaram fora das 200 etapas para não fundir etapas de risco alto. Não foram descartados: entram na próxima leva.

| ID | Item | Por que ficou para depois |
|---|---|---|
| OBS-D07-01 | 8 rotas públicas de API sem contrato escrito | BAIXA: contrato escrito das 8 rotas públicas de API; documento novo, sem falha associada. |
| TST-07 | 3 casos de edge-security percorrem lista vazia | BAIXA: 3 casos de teste que percorrem lista vazia; sem efeito no cliente. |
| OPS-04 | Mensagem de commit sem trava no servidor | BAIXA, parcial: o hook local de mensagem de commit já existe; falta só a trava no servidor. |
| PERF-08 | Canal de mensagens do painel recriado a cada navegação | BAIXA: canal de mensagens recriado a cada navegação; custo pequeno com o volume de hoje. |
| PERF-10 | Cron de embeddings sem cursor e reindex manual sem paginação | BAIXA: rotina de embeddings sem cursor; só pesa com catálogo grande. |
| OBS-QUAL-01 | Remoção de foto do produto ignora a falha sem avisar o vendedor | BAIXA: resíduo de QUAL-01 (remoção de foto não avisa a falha). |
| TIP-05 | 96 asserções `!`, concentradas nas páginas de kit e de produto | BAIXA: 96 asserções `!` nas páginas de kit e produto; limpeza de tipagem sem efeito visível. |
| TIP-06 | Funções exportadas de src/lib sem tipo de retorno | BAIXA: funções de `src/lib` sem tipo de retorno; limpeza de tipagem sem efeito visível. |

Itens tratados em parte, com um resto fora das 200:

- **OBS-OPS-03**: a E001 só mede; a correção do número em `AGENTS.md` é feita na E192.
- **TST-08**: a medição de cobertura no CI fica adiada (BAIXA).
- **NEG-06**: a prioridade do plano na categoria e na busca fica com a decisão dos planos.
- **PERF-06**: o cache de HTML para visitante fica com a decisão própria.

## 9. Achados fora de escopo

Vazio. Os executores registram aqui o que encontrarem fora do escopo da etapa, sem corrigir: data, etapa em que apareceu, arquivo e o que foi visto.

| Data | Etapa | Onde | O que foi visto |
|---|---|---|---|
