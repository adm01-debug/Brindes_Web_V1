## Quarta rodada — deriva entre produção e as migrations — 18/12/2026

As três primeiras rodadas perguntaram "o que está no banco e não tem tela?". Esta
pergunta é a inversa e vale mais para o seu medo de perder trabalho: **existe no
banco de produção algum objeto que nenhuma migration declara?** Se existir, foi
alguém mexendo direto no painel do Supabase, e some na primeira reconstrução do
banco — inclusive na que a CI faz a cada PR.

| Dimensão | Produção | Declarado nas migrations | Veredito |
| --- | --- | --- | --- |
| Edge Functions | 0 implantadas | 0 (não há `supabase/functions/`) | nada a perder; nenhuma chamada `functions.invoke` no código |
| Triggers | 54 (53 em `public` + `on_auth_user_created` em `auth.users`) | 55 | **paridade total** |
| Policies de RLS | 91 em `public` | 91 citadas pelo nome | **paridade total** |

Dois nomes aparecem nas migrations sem par em produção, e os dois são esperados:

- `metrics_daily_set_updated_at` — ficava em `metrics_daily`, tabela derrubada de
  propósito em `20261212140100_dropa_tabela_metrics_daily.sql`.
- `on_auth_user_created` — **falso positivo da primeira consulta**, que filtrava
  `nspname = 'public'`. O gatilho vive em `auth.users` (é ele que chama
  `handle_new_user`) e está ativo (`tgenabled = 'O'`). Conferido antes de
  reportar: um gatilho de cadastro ausente derrubaria todo signup, e teria sido
  um alarme falso grave.

> Terceira lição: consulta de catálogo com filtro de schema não prova ausência,
> prova ausência *naquele schema*. O objeto mais crítico do sistema mora fora do
> `public`.
