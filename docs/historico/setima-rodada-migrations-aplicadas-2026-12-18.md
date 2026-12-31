## Sétima rodada — as migrations aplicadas em produção, e a regressão que isso revelou

As sete migrations pendentes (`20261218030000` a `20261218090000`) foram aplicadas em produção
e registradas em `supabase_migrations.schema_migrations`. Cada uma foi verificada ao vivo no
catálogo e, mais importante, por teste de comportamento dentro de um bloco que termina em
`RAISE EXCEPTION`, de modo que toda escrita de teste é revertida. Oito comportamentos conferidos,
oito corretos: o perfil da empresa volta a gravar (e lixo continua recusado), mensagem só com
anexo entra, mensagem vazia continua recusada, `leads` aceita `archived` (e recusa status
inventado), `search_products` aceita o recorte por ids, e a varredura de órfãos aceita os quatro
buckets. O mute foi testado em três estados — sem mute notifica, com mute silencia, mute expirado
volta a notificar — e o preview de uma mensagem só com anexo mostra o nome do arquivo.
Ao final, uma consulta confirmou zero resíduo de teste em produção.

### A lição cara: o banco não pode chegar antes do frontend

A migration `20261218050000` trocou o CHECK de `messages.body` por
`body IS NULL OR length(btrim(body)) BETWEEN 1 AND 4000`. Correto para a UI corrigida, que envia
`NULL`. Mas a UI **publicada** envia `body: ""` ao anexar arquivo
(`painel.mensagens.$id.tsx`, `body: trimmed.length > 0 ? trimmed : ""`), e `btrim('')` tem
comprimento 0 — fora do intervalo. Como o banco foi migrado antes de o PR do frontend ser
mesclado e publicado, anexar arquivo no chat quebrou em produção com `check_violation`.
A falha foi reproduzida ao vivo, com o payload exato da UI publicada, antes de qualquer correção.

O erro de raciocínio não foi o CHECK: foi tratar migration e frontend como se fossem publicados
juntos. Eles não são. **Toda migration tem de ser compatível com o frontend que já está no ar,
não só com o que vai subir junto dela.** O CHECK corrigido (`20261218100000`) expressa a regra de
negócio literal — texto de verdade (1..4000) **ou** anexo — e por isso aceita as duas formas de
corpo vazio, `NULL` e `''`, desde que haja anexo. Não existe mais janela de regressão entre
aplicar o banco e publicar o código.

Três guardas novas em `schema-guards.test.ts` fecham a classe inteira do erro: o CHECK de
`messages.body` precisa citar `attachment_url` (sem isso ele não distingue "vazio com anexo" de
"vazio sem nada", e necessariamente proíbe um ou libera o outro), precisa tolerar string vazia e
não só `NULL`, e precisa aceitar o corpo que a tela de chat de fato atribui — esta última lê o
`src/` e compara com a última definição do CHECK nas migrations. Verificadas nos dois sentidos:
sem a migration corretiva as três falham; com ela, 147/147 no arquivo e 602/602 na suíte.

### Compatibilidade das demais migrations com o frontend publicado, conferida uma a uma

Depois dessa falha, as outras seis foram reexaminadas sob o mesmo critério:

- `030000` (CHECKs de `companies`) — estritamente mais permissiva: antes **nenhuma** gravação de
  perfil com link passava, porque a regex excedia o teto de repetição do Postgres. Só corrige.
- `040000` (validações server-side) — `start_conversation` passa a recusar acima de 4000
  caracteres. A UI publicada não tem contador (vem no PR do chat), então um texto gigante recebe
  erro em vez de passar. É a regra de negócio correta e o caso é raro; não quebra fluxo normal.
- `060000` (política de leitura do autor da pergunta) — só adiciona SELECT: mais permissiva.
- `070000` (`leads` aceita `archived`) — só remove um CHECK conjuntivo redundante: mais permissiva.
- `080000` (`search_products` com `_ids`) — o parâmetro novo tem `DEFAULT NULL`. As **cinco**
  formas de chamada presentes no código publicado foram testadas contra a nova assinatura de 15
  argumentos, e as cinco resolvem. Confirmado também de ponta a ponta pelo PostgREST, que já
  reconhece a assinatura nova: HTTP 200 com linhas reais, inclusive no recorte por ids.
- `090000` (limpeza de `kit-assets` e `chat-attachments`) — só adiciona gatilhos e agendamentos
  que removem arquivo órfão. Nenhum caminho do frontend depende de o arquivo continuar lá.

Os atributos de segurança de todas as funções tocadas foram reconferidos: as de gatilho e de cron
(`kits_cleanup_cover`, `messages_cleanup_attachment`, `storage_purge_orphans`, `on_message_insert`,
`handle_new_user`) são `SECURITY DEFINER` com `search_path` fixo e **sem** permissão para `anon`
nem `authenticated`; `search_products` e `submit_quote_cart` seguem executáveis por `anon`, como a
parte pública exige; `start_conversation` só por `authenticated`. Nenhum `GRANT` se perdeu no
`DROP FUNCTION` de `080000`.
