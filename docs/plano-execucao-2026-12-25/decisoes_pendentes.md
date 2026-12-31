# Decisões pendentes do dono: D01 a D17

Plano de 200 etapas do Brindes Web V1: [PLANO_200_ETAPAS.md](PLANO_200_ETAPAS.md). Continuação: [decisoes_pendentes_2.md](decisoes_pendentes_2.md). As decisões estão em ordem de impacto: as primeiras destravam mais etapas ou etapas mais urgentes.

### D01 · A Vercel pausou ou bloqueou o site quatro vezes em dezembro e ele está fora do ar desde 28/12. Em qual plano ou time o site deve ficar?

- **Itens:** INF-04, CICD-01, RM-0.6, RM-10-PAUSA-2812
- (A) Subir o plano ou o limite de gasto do time `promo-brindes-2027`, onde o projeto já está (conferido em 31/12): custo mensal ⚠ confirmar no painel; acaba com a pausa automática.
- (B) Ficar no plano atual e só religar o projeto: custo zero; risco de nova pausa sem aviso, como as de dezembro.
- **Recomendação:** (A), depois de ler no painel o motivo da pausa: site comercial não pode depender de plano que pausa sem aviso.
- **Sem resposta:** O site é retomado na primeira etapa e fica no plano atual. Os executores registram cada novo bloqueio e não mudam plano.
- **Etapas bloqueadas:** E105

### D02 · Posso aplicar no banco de produção as correções que impedem uma conta de reescrever mensagem, resposta, pedido, conversa, papel e arquivo de outra?

- **Itens:** DAD-01, DAD-02, DAD-03, DAD-08, DAD-09, AUTZ-02, AUTZ-03
- (A) Autorizar a sequência de 4 migrations, uma por vez, cada uma com teste e SQL de volta; cerca de 1 hora de aplicação no total; risco: recusar gravação legítima, coberto pelos testes positivos
- (B) Autorizar agora só mensagens, perguntas, conversa e papéis; pedidos e arquivos ficam para depois; menos risco no formulário de contato, duas falhas seguem abertas
- (C) Não autorizar agora: as PRs ficam abertas sem custo, e as falhas já publicadas na auditoria continuam ao alcance de qualquer conta gratuita
- **Recomendação:** (A), porque são os itens P0 da auditoria (Top 10, item 4, e decisão 1 da lista do dono); cada migration é pequena, compatível com o site publicado e tem volta pronta.
- **Sem resposta:** Os executores preparam as PRs com teste e SQL de volta e param: nada é aplicado em produção sem o sim.
- **Etapas bloqueadas:** E032, E034, E036, E038

### D03 · Quando podemos trocar as chaves do banco? A troca pede cerca de 1 hora com você no painel e pode deixar o site instável por alguns minutos.

- **Itens:** SEG-01, INF-03, RM-0.2
- (A) Na primeira manhã de fim de semana depois de o site voltar ao ar: menor movimento, 1 h do dono, risco de minutos de instabilidade
- (B) Em duas janelas de 30 min: chave secreta e legadas em uma, senha do banco na outra; menor risco por vez, mais dias com a chave antiga valendo
- (C) Adiar: sem trabalho agora, mas quem copiou a chave até 06/12 segue podendo ler e apagar tudo
- **Recomendação:** (A), porque a exposição durou de 16/08 a 06/12 e a troca é o único conserto. A ordem já está preparada (chave moderna desde a PR #169) e cada passo tem volta, menos a senha do banco.
- **Sem resposta:** Os executores fazem só o inventário e a preparação. Nenhuma chave é trocada sem o dono no painel.
- **Etapas bloqueadas:** E023, E025

### D04 · O repositório é público e traz o relato das falhas ainda abertas. Deixamos público ou tornamos privado?

- **Itens:** OBS-SEG-02, SEG-03
- (A) Tornar privado agora: tira o relato das falhas da vista; varredura de segredos e CodeQL podem passar a ser pagos ⚠ confirmar; conferir Lovable e Vercel
- (B) Manter público até fechar as ondas 1 e 2 e então decidir: sem custo; as falhas abertas seguem publicadas por semanas
- (C) Manter público em definitivo: varreduras gratuitas; exige nunca publicar detalhe de falha aberta
- **Recomendação:** (A), porque a auditoria publicada descreve falhas abertas que valem para qualquer cadastro. Antes, ligar as varreduras e zerar os alertas enquanto são gratuitas. ⚠ confirmar custo no privado
- **Sem resposta:** Fica público. Os executores não detalham falha de segurança em PR, issue ou documento além do que a auditoria já publica.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D05 · Os planos Pro e Premium prometem coisas que o sistema não faz. Tiramos a promessa do ar agora e construímos depois, ou construímos antes de vender?

- **Itens:** NEG-06, NEG-09
- (A) Retirar agora o que não existe e os números sem fonte; vender só selo, vitrine na home e ordem na lista de empresas. Custo: 2 h, sem risco.
- (B) Além de (A), construir prioridade do plano na categoria e na busca. Custo: cerca de 1 dia e uma migration em produção.
- (C) Construir tudo que a página lista (limite 20/100, CSV e gráficos por plano, relatório mensal, kit patrocinado, cancelar pelo painel). Custo: semanas; mexe em cobrança.
- **Recomendação:** (A) já, e (B) quando houver o primeiro cliente pagante: a etapa segura deixa a página verdadeira hoje e a prioridade na busca é o benefício que o cliente pago percebe. (C) só com cobrança automática decidida.
- **Sem resposta:** Os executores fazem só a etapa segura (E011); a prioridade do plano na categoria e na busca fica fora deste plano.
- **Etapas bloqueadas:** nenhuma; o item fica só com esta decisão

### D06 · Em 26/12 a regra passou a ser guardar tudo, mas a página de privacidade promete apagar pedidos em 24 meses e registros em 180 dias. Qual das duas vale?

- **Itens:** NEG-14, NEG-12
- (A) Manter 'guardar tudo' e reescrever a seção 6 de /privacidade dizendo isso. Custo: 1 h; risco jurídico perante a LGPD, pede parecer de advogado.
- (B) Voltar a apagar nos prazos publicados e criar prazo para avisos, conversas, perguntas e carrinhos. Custo: 1 dia e migration; perde o histórico antigo.
- (C) Guardar os registros, mas trocar nome, e-mail e telefone por dado anônimo depois do prazo. Custo: 1 a 2 dias e migration; números seguem auditáveis.
- **Recomendação:** (C), porque cumpre o prazo prometido ao titular sem perder o histórico que a ordem de 26/12 quis preservar. (A) só com parecer jurídico por escrito.
- **Sem resposta:** Os executores só medem e documentam (E003); não mexem na página nem nas rotinas, e a divergência continua publicada.
- **Etapas bloqueadas:** E012, E138

### D07 · Autoriza contratar um serviço de envio de e-mail para avisar o anunciante de cada pedido novo? Qual conta e qual endereço de remetente usar?

- **Itens:** NEG-05, NEG-10, NEG-20
- (A) Contratar serviço de e-mail transacional (ex.: Resend ou equivalente). Custo mensal baixo no volume atual (⚠ confirmar tabela); exige domínio de envio com DNS e uma chave nova na Vercel. Prazo: 2 dias.
- (B) Não enviar e-mail: o aviso fica só no painel e as páginas deixam de prometer e-mail (a etapa segura já faz isso). Custo zero; anunciante que não abre o painel perde pedido.
- **Recomendação:** (A), porque o pedido é o produto do portal e hoje o anunciante só fica sabendo se abrir o painel. Usar um remetente do domínio do portal, com SPF e DKIM.
- **Sem resposta:** A promessa de e-mail sai das páginas pela etapa segura; fila e rota de envio não são construídas, e o contato segue por mailto.
- **Etapas bloqueadas:** E139, E140

### D08 · Se o plano atual da Supabase não tiver backup diário, onde fazemos a cópia de segurança do banco e das fotos?

- **Itens:** INF-01
- (A) Subir o plano da Supabase para um com backup diário: custo mensal ⚠ confirmar; sem manutenção; pode não cobrir os arquivos do Storage ⚠ confirmar
- (B) Cópia diária cifrada em servidor da própria empresa, guardada em armazenamento privado: custo baixo, 1 dia de trabalho, exige vigiar o agendamento
- (C) As duas: backup do plano para o banco e cópia externa incluindo as fotos
- **Recomendação:** (C) se o orçamento permitir; no mínimo (B), porque é a única que cobre as fotos e funciona fora da Supabase. Decidir depois da conferência do painel.
- **Sem resposta:** Os executores só conferem o painel e registram o que existe. Nenhuma cópia nova é agendada.
- **Etapas bloqueadas:** E100

### D09 · Podemos criar um segundo projeto na Supabase só para testes e prévias, para ninguém mais testar no banco real?

- **Itens:** INF-02
- (A) Projeto de teste no plano gratuito: sem custo se houver vaga na organização ⚠ confirmar; pode pausar sozinho se ficar sem uso
- (B) Projeto de teste pago: custo mensal ⚠ confirmar; sempre ligado
- (C) Não criar: custo zero; só a trava da suíte protege e a prévia de PR continua gravando no banco real
- **Recomendação:** (A), porque o banco já sobe do zero no CI e o risco de hoje é um teste gravar pedido falso em produção.
- **Sem resposta:** Os executores fazem só a trava da suíte (E102). As prévias seguem no banco real.
- **Etapas bloqueadas:** E103, E104

### D10 · Posso usar o Sentry da empresa para vigiar se o site está no ar a cada 5 minutos, receber os erros de tela e de servidor e avisar você quando algo cair?

- **Itens:** LOG-01, LOG-03, QUAL-06, LOG-05, OBS-05, OBS-D10-02
- (A) Usar o Sentry da empresa: projeto novo, monitor de 5 min, erros de navegador e servidor, batimento do vigia. Custo depende do plano atual ⚠ confirmar no painel; cerca de 3 dias de trabalho; risco baixo
- (B) Monitor gratuito de outro fornecedor só para queda, e erros gravados no próprio banco. Sem custo; mais código para manter; cerca de 4 dias; risco médio
- (C) Não fazer agora. Sem custo; o site cai e você continua sabendo pelo cliente, e erro de comprador segue invisível
- **Recomendação:** (A), porque a auditoria registra que o Sentry da empresa já oferece o monitor e um só serviço cobre queda, erro e batimento do vigia. Tracing (OBS-D10-02) fica desligado até haver uso que justifique o custo.
- **Sem resposta:** Executores fazem só o que não depende de serviço externo (health honesto, log estruturado, registro de erro de SSR, aviso no carrinho) e param antes de criar projeto, monitor ou DSN.
- **Etapas bloqueadas:** E056, E057, E061, E109

### D11 · As contas de administrador passam a exigir um código do celular (aplicativo autenticador) além da senha?

- **Itens:** AUTN-01
- (A) Obrigatório para administrador e opcional para vendedor. Custo: 1 dia e uma migration; cada admin cadastra o aplicativo antes; precisa de roteiro para admin que perder o celular.
- (B) Só oferecer o cadastro, sem exigir. Custo: meio dia; a senha sozinha continua abrindo o admin.
- (C) Não fazer agora. Custo zero; quem descobrir uma senha de admin aprova empresas, muda planos e concede papéis.
- **Recomendação:** (A), porque é a única barreira entre uma senha vazada e o controle do portal; o risco de travar um admin se resolve com dois admins cadastrados e o roteiro de recuperação.
- **Sem resposta:** Nada é construído; o risco fica registrado em docs/SEGURANCA.md pela área de segurança e a decisão volta na próxima rodada.
- **Etapas bloqueadas:** E049, E050, E051

### D12 · Hoje todo merge vai ao ar pela Vercel mesmo que os testes falhem. Quer que a publicação só aconteça depois de os testes passarem?

- **Itens:** CICD-04, RM-5b-01
- (A) Sim: publicação só pelo robô do GitHub depois do CI verde. Exige você criar no painel da Vercel um token permanente e desligar a publicação automática. Esforço: 1 PR. Risco: token vencido para a publicação.
- (B) Meio-termo: a Vercel segue publicando sozinha e só se exige PR atualizada com a main antes do merge. Sem token. Reduz o risco, não elimina.
- (C) Deixar como está: versão reprovada pelos testes pode chegar ao cliente.
- **Recomendação:** (A), porque é o aceite da auditoria (teste quebrado na main não publica) e o token permanente já é pendência sua no ROADMAP. A parte de (B) entra de qualquer forma pela etapa de proteção da main.
- **Sem resposta:** Fazem só a proteção da main e deixam a PR do workflow aberta; a Vercel segue publicando sozinha a cada merge.
- **Etapas bloqueadas:** E083

### D13 · Quem confere as mudanças de banco, de publicação e de integração antes de entrarem? Hoje a mesma conta escreve e aprova.

- **Itens:** OPS-01
- (A) Criar uma segunda conta no GitHub para um agente revisor com roteiro fixo. Custo: nenhum previsto (⚠ confirmar no plano). PRs dessas áreas passam a esperar a revisão.
- (B) Você mesmo aprova essas PRs por uma conta diferente da que os agentes usam. Sem agente novo; depende do seu tempo.
- (C) Manter como está: engano de agente em banco ou publicação vai direto ao cliente.
- **Recomendação:** (A), porque tira você do caminho crítico e cumpre o aceite da auditoria: PR que altera migration não mescla sem aprovação de outra conta.
- **Sem resposta:** Escrevem o roteiro de revisão e deixam a PR do CODEOWNERS aberta; a proteção da main não muda.
- **Etapas bloqueadas:** E099

### D14 · Que data vale para cada ação que só você pode fazer (troca de chaves, token da Vercel, credencial do Google)?

- **Itens:** OPS-02, RM-5b-01, RM-0.8
- (A) Prazos sugeridos: troca de chaves em 7 dias, token da Vercel em 15 e credencial do Google em 30. Sem custo.
- (B) Você define as datas ao revisar cada issue.
- **Recomendação:** (A), porque a troca de chaves está pendente desde 06/12 e é o item mais grave sem data.
- **Sem resposta:** Criam as issues com os prazos de (A), marcados como "prazo sugerido".
- **Etapas bloqueadas:** E016

### D15 · Autoriza criar um acesso só de leitura ao banco para um robô conferir todo dia se banco e repositório estão iguais?

- **Itens:** OPER-02
- (A) Sim: usuário do banco que só lê a lista de migrations, guardado como segredo no GitHub. Sem custo. Risco baixo: não lê dado de cliente.
- (B) Não: a conferência entra na rotina mensal, feita à mão. Uma divergência pode levar até 30 dias para aparecer.
- **Recomendação:** (A), porque em 27/12 uma migration mesclada ficou sem aplicar e só foi notada pelo sintoma.
- **Sem resposta:** Entregam só o script de comparação com teste e conferem à mão na rotina mensal; o workflow diário não é criado.
- **Etapas bloqueadas:** E068

### D16 · O editor Lovable ainda vai ser usado para mexer neste sistema? Ele mantém um segundo arquivo de versões que diverge do que o CI e a produção usam.

- **Itens:** CICD-06, MAN-01
- (A) Não: remove o segundo arquivo e fica só o do npm. Esforço: 1 PR pequena. Risco: se alguém abrir o Lovable, ele recria o arquivo e o CI acusa.
- (B) Sim: mantém os dois e o CI passa a falhar quando as versões divergirem; toda atualização de dependência exige regerar os dois. Trabalho recorrente.
- **Recomendação:** (A), porque o último commit do editor é de 28/08/2026 e tanto o CI quanto a Vercel já instalam com npm.
- **Sem resposta:** Corrigem só a documentação (o arquivo que vale é o do npm) e não removem nada.
- **Etapas bloqueadas:** E086

### D17 · Quando o site cair, quem recebe o aviso e em quanto tempo deve agir?

- **Itens:** OPER-04, OBS-OPS-01
- (A) Você recebe o aviso e um agente de plantão segue a página de incidente como primeiro passo. Sem custo novo.
- (B) Nomear outra pessoa da empresa como responsável, com você de reserva.
- **Recomendação:** (A), porque as contas (Vercel, Supabase, GitHub) são suas e só você destrava pausa e faturamento.
- **Sem resposta:** Escrevem a página com o papel "dono da conta" e deixam contato e prazo para você preencher fora do repositório.
- **Etapas bloqueadas:** E113
