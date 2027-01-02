# Segurança

## Ações que dependem do dono

### 1. Rotacionar a `service_role` key e a senha do banco — URGENTE

O repositório continha a edge function `supabase/functions/migrate-helper` com:

- `verify_jwt = false` no `config.toml`, isto é, **chamável por qualquer um na
  internet**, sem sessão;
- autenticação por uma `ACCESS_KEY` de 48 caracteres **escrita no próprio
  arquivo versionado** — portanto conhecida por todo mundo com acesso ao repo,
  presente para sempre no histórico do git e exposta a qualquer ferramenta ou
  log que leia o código;
- a ação `?action=credentials`, que devolvia em texto puro
  `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL` e `SUPABASE_DB_URL`;
- `Access-Control-Allow-Origin: *` combinado com autenticação por header, então
  qualquer página web podia chamá-la do navegador da vítima.

A `service_role` **ignora RLS por completo**: com ela se lê, altera e apaga
tudo — empresas, leads, mensagens privadas, usuários. Com a `SUPABASE_DB_URL`,
conecta-se direto no Postgres.

O cabeçalho do próprio arquivo dizia _"Edge function temporária para migração de
banco. Após a migração, remova esta função."_ Ela ficou.

> **Estado real em 06/12/2026.** Este documento dizia "foi removida", mas isso
> valia só para o arquivo no repositório: a função continuava **ACTIVE** em
> produção e a backdoor estava viva. Confirmado por requisição real —
> `GET /functions/v1/migrate-helper?action=ping` com a `ACCESS_KEY` do arquivo
> respondia `HTTP 200 {"ok":true}`. Removida de produção no mesmo dia pela API de
> gestão do Supabase; o endpoint agora responde `404 NOT_FOUND`, inclusive nas
> duas ações (`ping` e `credentials`).

O segredo deve ser considerado vazado:

1. No painel do Supabase, gerar nova `service_role` key e nova senha do banco.
2. Atualizar onde a antiga estiver configurada (variáveis do Lovable, de CI, de
   qualquer integração).
3. Guardar a nova **fora do repositório**.

`src/lib/edge-security.test.ts` passa a recusar esse padrão: nenhuma edge
function pode citar `SUPABASE_SERVICE_ROLE_KEY` ou `SUPABASE_DB_URL`, usar
segredo hex fixo no código, ou combinar CORS `*` com autenticação por header; e
`verify_jwt = false` é proibido no `config.toml`.

### 2. Nunca colocar segredo no `.env` do repositório

O `.env` é versionado (é gerenciado pelo Lovable) e hoje tem **só chaves
públicas**: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e os equivalentes
`VITE_`. A chave publicável vai embutida no bundle do navegador por definição —
não é segredo.

Mas `src/integrations/supabase/client.server.ts` exige
`SUPABASE_SERVICE_ROLE_KEY` em `process.env`. Essa chave **não pode** ir para o
`.env` do repo. O `.gitignore` já barra `.env.local`, `.env.production` e
afins, para o arquivo criado para guardá-la não escapar.

## Falhas já fechadas

| Falha                                    | O que permitia                                                                                                                                                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Guarda sem `plan`/`featured_until`       | Dono de empresa se promovia a `premium` com um UPDATE e ia ao topo da home, de `/empresas` e dos comparativos — comprando de graça o que o portal vende                                                            |
| `video_url` validado com `.url()` do Zod | `.url()` aceita `javascript:`, `data:`, `vbscript:` e `file:`. O valor ia a um `<a href>` na página pública: XSS armazenado, gravado uma vez pelo vendedor e executado no navegador de cada comprador que clicasse |
| `?next=` com `startsWith("/")`           | Redirect aberto: `/auth?next=//site-falso.tld` é link do domínio real, a vítima entra de verdade e cai num clone pedindo a senha                                                                                   |
| Rate limit por `X-Forwarded-For[0]`      | O primeiro elemento do XFF é escrito pelo CLIENTE: trocá-lo dava cota infinita, e dava para queimar a cota de um IP escolhido                                                                                      |
| Guarda de path traversal antes do decode | `%252e%252e%252f` passava pela checagem e chegava ao storage como `../`. De carona, `%` no nome do arquivo derrubava a rota com 500                                                                                |
| `/api/public/hooks/indexnow` aberto      | Duas consultas de até 5.000 linhas e submissão de até 5.000 URLs a terceiro, com a janela escolhida por quem chama, repetível em laço                                                                              |
| Prompt de chat no HTML público           | Um `<div id="master-prompt-hardening">` injetava o texto de um prompt do dono em toda página servida — confirmado em produção                                                                                      |

### Assinatura de arquivo no upload (E042)

O upload sai do navegador direto para o Storage. A tela confere os primeiros
bytes (`src/lib/assinatura-arquivo.ts`: JPEG, PNG, WebP, AVIF, GIF e PDF) e
recusa quando o conteúdo não bate com nome/MIME. Depois do envio, a função de
servidor `verificarArquivoEnviado` (`src/lib/upload.functions.ts`) baixa os
primeiros bytes com a sessão do usuário e confirma que o objeto guardado é do
tipo aceito pelo bucket; se divergir, o objeto é removido e a tela mostra erro.

Limite que sobra: um objeto enviado direto à API do Storage, sem passar pela
função de servidor e sem nenhuma linha apontando para ele, só sai pela
varredura de órfãos (cron de limpeza do Storage). Isto não é barreira de
segurança contra quem chama a API com o próprio token — é a conferência que
impede conteúdo disfarçado de entrar pelo fluxo normal e ficar referenciado.

## Onde a sanitização de HTML acontece (e por que não no cliente)

Na **escrita, no banco**. Sete triggers chamam `strip_dangerous_html` antes de
gravar: `companies_sanitize`, `products_sanitize`, `product_variants_sanitize`,
`company_reviews_sanitize`, `kits_sanitize`, `facet_terms_sanitize` e
`leads_sanitize`. É o lugar certo: vale para qualquer caminho de escrita,
inclusive um que ainda não existe.

Havia também `src/lib/sanitize.ts` (com `isomorphic-dompurify`), documentado
como "sempre use antes de `dangerouslySetInnerHTML`" — e com **zero call
sites**. Foi removido. Os dois únicos sinks de `dangerouslySetInnerHTML` do app
são dado próprio e não de usuário: o CSS de tema do componente de gráfico e o
JSON-LD do `__root.tsx`.

Módulo morto com nome de segurança é pior que a ausência dele: dá a impressão de
que existe uma proteção em uso. Se um dia o app precisar renderizar HTML de
terceiro, a sanitização volta — junto com o sink que a exige, e não antes.

## Modelo de segurança, em resumo

- **Autorização no banco, não na UI.** Esconder botão não é controle de acesso.
  Toda regra vive em policy de RLS + grant + trigger de guarda.
- **O cliente valida para dar boa mensagem; o banco valida porque é a verdade.**
  As duas validações devem espelhar-se — e isso é testado: os 6 casos inválidos
  que a UI recusa foram exercitados contra o banco de produção, que recusa
  todos.
- **Papel do servidor nunca chega ao cliente.** `client.server.ts` só pode ser
  importado dentro de handler de servidor, via `await import()`.
- **Escopo explícito, não implícito.** O painel do vendedor filtra por
  `company_id` mesmo tendo RLS: a RLS libera tudo para o admin, e uma tela que
  diz "Meus produtos" não pode listar o portal inteiro.

## O que incomodava e foi resolvido

Esta seção listava CSP em `Report-Only` e RLS de Storage por bucket como
"ainda incomoda". Ficou desatualizada: as duas foram fechadas e confirmadas em
produção — ver `ROADMAP.md` 2.1 e 2.2. Registro aqui o estado atual, não o
antigo, para agente novo não perseguir fantasma.

- **CSP.** `script-src` é nonce + `strict-dynamic`, **sem** `unsafe-inline`,
  enforçada (não `Report-Only`) desde 06/12/2026 — `src/lib/security-headers.ts`,
  com teste de regressão em `src/lib/csp-policy.test.ts`. Confirmado no header
  de produção.
- **RLS do Storage por objeto.** `storage_object_is_public()` decide por
  objeto (produto ativo + aprovado + empresa aprovada), não por bucket inteiro;
  o proxy `/i/` só assina objeto público. Despublicar ou reprovar um produto
  revoga o acesso ao arquivo na mesma hora.
- **Sessão do Supabase em `localStorage`.** Continua sendo o padrão do SDK —
  isso não mudou e não é o tipo de coisa que se resolve por código. Mas o risco
  que isso trazia ("combinado com `unsafe-inline`, injeção de HTML vira roubo
  de conta") caiu bastante: sem `unsafe-inline`, HTML injetado não executa
  script para ler o `localStorage` em primeiro lugar.

## Ação do dono que ainda falta

- **Rotacionar `service_role` key e senha do banco** (item 0.2 do `ROADMAP.md`).
  A backdoor que expunha essas credenciais foi removida de produção, mas as
  credenciais em si nunca foram trocadas — devem ser tratadas como vazadas.
  Isso não pode ser feito por um agente: rotacionar a `service_role` é uma
  mudança de credencial, e a via disponível para um agente é o painel do
  Supabase → Project Settings → API. **Listar** as chaves atuais é possível
  desde 12/12/2026 (`GET /v1/projects/<ref>/api-keys`, que devolve quatro:
  `anon` e `service_role` legacy, mais `publishable default` e
  `secret default`) — listar não resolve nada, porque a rotação não existe no
  Management API. Trocar a legacy sozinha também não basta: a
  `secret default` (`sb_secret_…`) ignora RLS igual a ela. Atualize as duas
  onde estiverem configuradas (Vercel, CI) ao gerar as novas.

## Duas pendências operacionais que deixaram de existir

A versão anterior desta seção listava duas ações "que um agente de IA não pode
executar". As duas foram medidas de novo em 12/12/2026 e **não valem mais** —
ficam aqui registradas para ninguém reintroduzir a trava.

- **Mesclar PR em `main` — não é exclusivo do dono.** O que era verdade em
  02/12/2026 (o agente abria o PR e o `Merge pull request` era um clique do
  dono) mudou: mesclar é rotina de agente quando o PR é seu, o CI está verde e
  não há conflito. Ficam abertos aguardando decisão do dono apenas os casos de
  `.github/workflows/`, segredos, `Dockerfile`/infra, DDL/migration em
  produção, deleção de dado, custo e conflito com PR de outro agente. A #76 é
  o exemplo vivo: código pronto em 11/12/2026, mergeada só em 12/12/2026 por
  ser workflow. Um PR parado esperando "aprovação" que já existe é trabalho
  perdido.
- **`git stash drop` — o stash já não existe.** `git stash list` no clone
  principal volta vazio em 12/12/2026. O conteúdo do stash
  `claude_juca07/youthful-turing-yh1x7z` já tinha sido auditado arquivo por
  arquivo e estava integralmente na `main`, e continua preservado na tag
  `arquivo/20261206/claude_juca07_youthful-turing-yh1x7z`. Nada a recuperar e
  nada bloqueado.
