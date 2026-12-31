## Nona rodada — a revisão adversarial das migrations, e o que ela provou

As oito migrations de 18/12 foram aplicadas em produção e verificadas pelo catálogo e por teste
comportamental. Isso não bastava, porque verificar uma migration contra o código da **branch**
responde a pergunta errada: banco e frontend não sobem juntos. Depois de a correção do CHECK de
`messages.body` ter revelado exatamente esse erro de raciocínio, cada migration foi revista por um
agente comparando o efeito no banco contra o código que está **publicado** (`origin/main`), com um
segundo agente tentando refutar cada achado.

Resultado: **seis achados confirmados, dois refutados, uma migration limpa**. Os confirmados foram
reverificados à mão contra produção antes de qualquer correção.

### O achado maior: o storage parou de apagar em agosto

Em 16/08/2026 a plataforma instalou a trigger `storage.protect_objects_delete` (linha 55 de
`storage.migrations`, `prevent-direct-deletes`), que recusa `DELETE` direto em `storage.objects`
com `42501` a menos que a GUC `storage.allow_delete_query` esteja em `'true'`. **Nenhuma das seis
funções de limpeza define essa GUC.** O `EXCEPTION WHEN OTHERS` engolia o erro e só enfileirava o
arquivo, e o `storage_cleanup_worker` falhava do mesmo jeito — então a fila nunca drenava. Desde
agosto, nenhum arquivo foi apagado de fato.

O mecanismo e a correção foram provados com teste protegido por rollback: sem a GUC, `RECUSADO`;
com `set_config('storage.allow_delete_query','true',true)`, `APAGOU(1 linha)`; e, o que decide o
caso, chamado como `authenticated` através de uma função `SECURITY DEFINER`, `APAGOU(1 linha)` com
`guc_apos=[false]`. `ALTER FUNCTION ... SET` não serve: o banco recusa com `42501 permission denied
to set parameter`. O reset vai **depois** do `GET DIAGNOSTICS`, porque `PERFORM` sobrescreve
`ROW_COUNT` — a primeira versão do gerador errava isso e faria a função concluir o contrário do que
aconteceu.

### Os outros cinco

- **`submit_quote_cart` estourava `leads.message`.** A função validava `v_msg` em 10..2000 mas
  gravava `v_full_msg`, que soma nome do item, quantidade, observação e até 500 caracteres de
  `customer_notes`. Os três CHECKs conjuntivos de `leads.message` dão teto efetivo de 2000, então
  a mensagem passava na validação e o `INSERT` morria com `23514` **no fim do envio**, depois de o
  comprador ter preenchido tudo. Corrigido em `20261218130000`: aplicado, registrado e provado em
  produção com rollback — mensagem longa agora devolve `22023` dizendo quantos caracteres cortar e
  nomeando o item, e a mensagem curta segue gravando (`leads_created=1`).

- **A tela de leads morria inteira por causa de um lead.** `20261218070000` liberou `archived`,
  que o frontend publicado não sabe desenhar: `STATUS_META[lead.status].className` virava
  `undefined.className` e, como o router define `defaultErrorComponent` sem `errorComponent` por
  rota, a página inteira era trocada pela tela de erro. O dono consegue gravar `archived` por
  PATCH com o próprio token — o `WITH CHECK` da policy não restringe coluna nem valor, e
  `trg_leads_sanitize` não toca em status. `statusMeta()` recebe `string`, não o union, de
  propósito: com o union o TypeScript apaga justamente o caso que quebra.

- **Os campos de URL da empresa aprovavam o que o banco recusa.** Os CHECKs julgam o texto
  **literal** gravado; `isHttpUrl` julga pelo construtor `URL`, que normaliza antes de julgar.
  Medido: `https:/exemplo.com.br`, `https:exemplo.com.br` e `https://exemplo.com/a b` passavam na
  tela. Como o painel envia as 13 colunas num único `.update()`, o perfil **inteiro** era perdido
  com `23514` e `pgErrorMessage` só sabia dizer "Valor não atende às regras de validação.", sem
  dizer qual campo. `type="url"` não salva: o Chrome não canonicaliza o valor do campo e o
  formulário não usa `pattern` nem desliga a validação nativa. Nota honesta: antes de
  `20261218030000` **qualquer** site não nulo morria com `2201B`, então aquela migration estreitou
  a falha em vez de criá-la.

- **A fila de perguntas passou a caber pergunta de outra empresa.** A tela dependia só do RLS.
  Desde que `20261218060000` deu ao autor o direito de ler a própria pergunta, a pergunta que o
  dono fez na loja de outra empresa cabia no `SELECT` dele e apareceria na fila de moderação dele,
  sem que ele pudesse respondê-la. Agora a consulta recorta por `company_id`.

- **`20261218080000` saiu limpa**: nenhum overload sobrando, `GRANT`s reemitidos, lista e ordem das
  colunas do `RETURNS TABLE` inalteradas.

### O que isso muda no jeito de trabalhar

A lição não é sobre nenhum CHECK em particular: é que **uma migration tem que ser verificada contra
o código publicado, não contra a branch**. Toda correção desta rodada ganhou guarda de regressão,
cada uma provada nos dois sentidos — sem a correção ela falha, com a correção passa. Uma delas lê o
`src/` e compara com a última definição do CHECK nas migrations, para que a próxima divergência
entre banco e tela apareça no commit em que nasce.
