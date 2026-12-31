# Decisões pendentes do dono: D18 a D34

Plano de 200 etapas do Brindes Web V1: [PLANO_200_ETAPAS.md](PLANO_200_ETAPAS.md). Primeira parte: [decisoes_pendentes.md](decisoes_pendentes.md).

### D18 · Quando alguém pedir para excluir a conta, quantos dias damos para desistir e o que fica guardado dos pedidos que outra empresa já recebeu?

- **Itens:** SEG-08
- (A) 7 dias para desistir; pedido e conversa já recebidos ficam com a outra empresa sem nome, e-mail e telefone do titular
- (B) 30 dias para desistir; o pedido recebido fica como está, com o contato, e some só o cadastro; maior risco de reclamação do titular
- (C) Sem prazo: exclusão imediata, sem volta em caso de clique errado
- **Recomendação:** (A), porque cumpre o aceite da auditoria (nenhum dado pessoal além do prazo) e mantém o registro do negócio para o vendedor. Validar com quem responde pela LGPD na empresa.
- **Sem resposta:** Os executores fazem o mapa de dados e a exportação. A exclusão de conta não é construída.
- **Etapas bloqueadas:** E145, E146, E147

### D19 · Quer poder desligar o pedido de orçamento ou o chat em 1 minuto, sem publicar versão nova, se houver abuso?

- **Itens:** OPER-03
- (A) Sim: 3 etapas (banco, aplicar, tela), cerca de 1 dia. Risco: mexe nas duas funções que geram pedido e conversa; exige os testes delas antes.
- (B) Depois: fica como está; para desligar é preciso SQL em produção ou nova publicação.
- **Recomendação:** (A), mas só depois de existirem os testes de `submit_quote_cart` e `start_conversation`, porque o orçamento já parou em dezembro por mudança nessa função.
- **Sem resposta:** Não fazem as 3 etapas de interruptor; o item fica aberto.
- **Etapas bloqueadas:** E148, E149

### D20 · O site tem duas páginas para a mesma coisa ("Datas comemorativas" e "Brindes por data") e o vendedor marca data em dois lugares. Qual endereço fica valendo?

- **Itens:** ARQ-03, PERF-09
- (A) Fica /brindes-por-data, que já tem paginação; /datas-comemorativas redireciona. Cerca de 2 dias, sem custo. Risco: o menu "Datas" muda de endereço e o Google reindexa.
- (B) Fica o endereço /datas-comemorativas, reescrito para ler o modelo novo; /brindes-por-data redireciona. Cerca de 3 dias, sem custo. Mesmo risco, mais código novo.
- (C) Não unificar agora: custo zero, mas a mesma data segue mostrando produtos diferentes em duas páginas.
- **Recomendação:** (A), porque a página de facetas já tem paginação, SEO e o mesmo componente das outras vitrines; o trabalho vira copiar os vínculos, tirar um campo do formulário e redirecionar.
- **Sem resposta:** Ninguém mexe em banco, formulário ou rota de datas: as 4 etapas de ARQ-03 ficam paradas e a vitrine de datas segue cortada em 24 produtos.
- **Etapas bloqueadas:** E150, E151, E152

### D21 · Os 4 apagamentos automáticos de histórico (pedidos antigos, visitas, auditoria e eventos de segurança) estão pausados desde 26/12. Religamos?

- **Itens:** RM-10-EXPURGOS
- (A) Manter pausados e guardar tudo: não perde histórico; o texto de /privacidade promete prazos que deixam de valer (NEG-14)
- (B) Religar os 4 com os prazos antigos: cumpre a política publicada; apaga dado sem volta, então só depois do backup provado
- (C) Religar só os que a política promete (pedidos em 24 meses e logs em 180 dias), depois do backup provado
- **Recomendação:** (C), depois da etapa E101: o que a página de privacidade promete e o que o sistema apaga precisam bater. Até lá, manter pausado.
- **Sem resposta:** Continuam pausados. Nenhum executor altera esses 4 jobs; o texto de /privacidade é tratado em NEG-14, por outra área.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D22 · Criamos um token de longa duração da Vercel para o GitHub publicar e diagnosticar o site quando a publicação automática falhar?

- **Itens:** RM-5b
- (A) Criar no painel um token com validade de 1 ano, só para o time do projeto, e guardar como secret VERCEL_TOKEN: 5 min do dono; entra na troca anual
- (B) Não criar: a integração Git segue como único caminho; o plano B do workflow e o diagnóstico de pausa param quando o token de sessão vence
- **Recomendação:** (A), mas só depois de a área de CI fixar as actions por SHA (CICD-08), porque o token roda em job com actions de terceiros. Até lá, (B).
- **Sem resposta:** Nada é criado. A publicação oficial continua sendo a integração Git, como registra a seção 5b do ROADMAP.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D23 · O endereço do site e o código do banco estão escritos em 4 pontos do sistema. Tiramos agora ou só quando houver domínio próprio?

- **Itens:** INF-05
- (A) Agora: 1 migration e 1 PR para as rotinas lerem o endereço de uma configuração; meio dia; mexe em rotina agendada de produção
- (B) Só na troca de domínio: custo zero hoje; no dia da troca exige migration e publicação juntas
- **Recomendação:** (B), porque a auditoria não traz ação corretiva para o INF-05 e não há domínio próprio hoje. O impacto só aparece no dia em que o endereço mudar.
- **Sem resposta:** Nada muda. O item fica aberto até existir decisão de domínio próprio.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D24 · O limite de envios por visitante é contado na memória de cada servidor e zera sozinho. Levamos esse controle para a hospedagem ou para o banco?

- **Itens:** OBS-SEG-01
- (A) Regra de limite na borda da Vercel, pelo painel: sem código; disponibilidade e custo dependem do plano ⚠ confirmar
- (B) Contador no banco: 1 migration e mudança nos 4 hooks; 1 dia; uma escrita a mais por requisição
- (C) Deixar como está depois de corrigir o IP (SEG-05): custo zero; limite aproximado
- **Recomendação:** (C) agora e (A) quando o plano de hospedagem estiver decidido. Com o IP confiável o risco cai, e a auditoria trata o contador como lacuna para nota 10, não como ação.
- **Sem resposta:** Só a correção do IP é feita (etapa E028).
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D25 · Há um índice do histórico das rotinas que só você consegue criar, colando 2 comandos no SQL Editor da Supabase. Criamos?

- **Itens:** RM-10-INDICE-CRON, RM-10-01
- (A) Criar: 2 min do dono, sem custo; ganho pequeno hoje, porque a consulta já caiu para cerca de 27 ms com a PR #188
- (B) Não criar agora: nada depende dele; rever se o histórico crescer e a consulta voltar a ficar lenta
- **Recomendação:** (B), porque as PRs #188 e #191 resolveram a lentidão sem o índice. Fica registrado como opção barata.
- **Sem resposta:** Nada é criado. O comando segue documentado em docs/ROADMAP.md:1432-1439.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D26 · Os 12 produtos e as 4 capas de kit usam ilustrações, não fotos. Você tem fotos reais para trocar agora?

- **Itens:** RM-0.3
- (A) Enviar as 12 fotos: um agente sobe pelo formulário do painel, tira o '(imagem ilustrativa)' do texto alternativo e refaz as 4 capas; meio dia
- (B) Aguardar o fornecedor: custo zero; o catálogo segue com ilustração identificada como ilustração
- **Recomendação:** (B) até as fotos existirem: é curadoria do dono, não defeito, e a troca é simples quando chegarem.
- **Sem resposta:** Fica como está. Nenhuma imagem é trocada.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D27 · Contratamos um teste de invasão feito por empresa de fora?

- **Itens:** OBS-SEG-03
- (A) Contratar depois de fechar as ondas 1 e 2: custo de contratação ⚠ orçar; valida as correções com olhar externo
- (B) Não contratar por ora: custo zero; a segurança segue conferida só por agentes e pela auditoria interna
- **Recomendação:** (A), mas só depois das chaves trocadas e das permissões entre lojas fechadas. Antes disso o teste só repetiria o que a auditoria já achou.
- **Sem resposta:** Nada é contratado. O item fica registrado para depois da onda 2.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D28 · Colocamos um teste anti-robô (captcha) no cadastro agora?

- **Itens:** AUTN-04
- (A) Sim, com Cloudflare Turnstile (gratuito, ⚠ confirmar): pede conta na Cloudflare, chave no painel da Supabase e ajuste do formulário e da política de scripts. Custo: 4 h.
- (B) Ainda não: primeiro confirmar e-mail e limite de tentativas no painel; voltar ao assunto se aparecer cadastro em massa. Custo zero.
- **Recomendação:** (B), porque o volume é baixo, a empresa nasce pendente e não aparece sem aprovação, e a conta de comprador já tira da fila quem não vende. Reavaliar se a leitura das travas mostrar abuso.
- **Sem resposta:** Fica sem captcha; a etapa E002 anota o estado no documento de operação.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D29 · A sessão do usuário fica guardada no navegador, como é o padrão da biblioteca. Aceitamos esse risco ou refazemos o login para guardar no servidor?

- **Itens:** AUTN-07
- (A) Aceitar e registrar em docs/SEGURANCA.md: a política de scripts com nonce já reduz o risco. Custo: 15 min.
- (B) Migrar a sessão para cookie protegido no servidor. Custo: vários dias; mexe em todo o login e em todas as telas logadas.
- **Recomendação:** (A), porque a auditoria classifica como risco baixo e a troca custa mais que o risco; revisitar depois do segundo fator e do teste de invasão externo.
- **Sem resposta:** Fica como está, sem etapa; o item segue aberto no inventário como risco conhecido.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D30 · O vendedor pode hoje voltar um pedido de 'ganho' para 'novo'. Travamos essas voltas ou só registramos quem mudou?

- **Itens:** NEG-19
- (A) Travar no banco as voltas para 'novo' depois de 'ganho' ou 'perdido'. Custo: 3 h e migration; vendedor que errar o clique precisa de suporte.
- (B) Deixar livre e gravar histórico de mudança de status. Custo: 3 h e migration.
- (C) Não mexer agora. Custo zero; o funil segue sem garantia.
- **Recomendação:** (C) agora e (B) quando os números do funil forem usados em relatório de plano pago: hoje só o próprio vendedor lê esse status.
- **Sem resposta:** Os executores só corrigem a marcação de lido (E182); a regra de transição não é criada.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D31 · Produto excluído pelo vendedor: guardar fotos e dados para sempre ou apagar de vez depois de um prazo? Qual prazo?

- **Itens:** DAD-05
- (A) Guardar sempre, como a regra de 26/12 ('guardar tudo, sempre auditável'); sem trabalho extra; o armazenamento cresce devagar
- (B) Apagar de vez 30 dias depois da exclusão, como sugere a auditoria; exige rotina nova de expurgo (cerca de 1 dia) e aviso do prazo na tela
- (C) Apagar depois de 90 dias; mesmo trabalho de (B), com mais folga para o vendedor se arrepender
- **Recomendação:** (A) por enquanto: exclusão recuperável e lista de excluídos já resolvem a perda; expurgo por prazo contraria a regra de 26/12 e só se paga com volume maior.
- **Sem resposta:** Vale (A): fotos de produto excluído ficam guardadas e nenhuma rotina de expurgo por prazo é criada.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D32 · Quer guardar os registros técnicos do site por 30 dias para investigar problema do dia anterior? Na Vercel isso pode exigir plano pago ou serviço extra.

- **Itens:** LOG-06
- (A) Contratar envio de log (log drain) para um serviço com 30 dias de retenção. Custo mensal ⚠ confirmar no plano; 1 dia de trabalho; risco baixo
- (B) Ficar com o coletor de erros e o log estruturado. Sem custo extra; perde-se o registro de requisição que não deu erro
- (C) Não fazer nada. Sem custo; investigação no dia seguinte segue impossível
- **Recomendação:** (B) agora, porque o coletor já guarda o que importa para investigar erro; rever (A) junto com a decisão de hospedagem da Vercel (INF-04), depois de medir a retenção real.
- **Sem resposta:** Vale (B): nenhuma contratação. A etapa de medição registra a retenção atual e LOG-06 fica aberto com o número medido.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D33 · Quais metas o portal deve cumprir? A auditoria sugere: 99,5% do tempo no ar, página principal carregando em até 2,5 s para 75% das visitas e mais de 99% dos orçamentos enviados com sucesso.

- **Itens:** OBS-D10-01
- (A) Adotar as 3 metas da auditoria e acompanhar pelo monitor e pelo painel de Web Vitals. Sem custo novo; meio dia para registrar; depende do monitor externo existir
- (B) Definir metas próprias depois de 30 dias de medição real. Sem custo; adia a régua
- (C) Não ter meta. Sem custo; ninguém sabe dizer se o portal está bem ou mal
- **Recomendação:** (B), porque hoje não há medição de disponibilidade (o site está pausado e sem monitor): fixar número antes de medir vira meta decorativa. Começar pelas 3 da auditoria como referência.
- **Sem resposta:** Nenhuma etapa é criada; o monitor externo passa a gerar o histórico que permite escolher as metas depois.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D34 · Vale guardar por 1 minuto, na rede da Vercel, as páginas públicas vistas por quem não está logado, para aguentar pico de robôs e campanha gastando menos?

- **Itens:** PERF-06
- (A) Fazer depois da avaliação técnica: cerca de 2 a 3 dias, sem custo. Risco: troca a proteção de página (nonce por hash) e a página pode ficar até 1 minuto desatualizada.
- (B) Não fazer agora: custo zero; cada visita, inclusive de robô, continua renderizando e consultando o banco, consumindo o plano da Vercel.
- **Recomendação:** (B) até o motivo da pausa da Vercel ser conhecido (E006); se a pausa foi por consumo, mudar para (A).
- **Sem resposta:** Os executores fazem só o teto de JavaScript no CI (E166); nenhuma mudança em cabeçalho, cache ou CSP.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão
