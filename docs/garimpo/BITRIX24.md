# Substituição do Bitrix24 — auditoria de dependências

Varredura feita em 02/01/2027 sobre a `main` em `f15d550` (`docs/garimpo/INVENTARIO.md` tem o método).
Pergunta: o que hoje depende do Bitrix24 e precisa de equivalente nos nossos sistemas?

## Resultado: zero dependências

O repositório **não tem nenhuma dependência do Bitrix24** — nem no código, nem no banco, nem no histórico.

| Fonte varrida | Comando | Resultado |
|---|---|---|
| Código (`src/`, `scripts/`) | `grep -rn -i -E 'bitrix\|b24'` | 0 ocorrências |
| Banco (`supabase/migrations/`, 182 arquivos) | mesma busca | 0 ocorrências |
| APIs do Bitrix (`crm.lead`, `crm.deal`, `crm.contact`, `crm.company`, `rest.new`, `b24_*`) | mesma busca | 0 ocorrências |
| Variáveis de ambiente (`.env`, `OPERACAO.md:68-88`, `import.meta.env`) | só Supabase e Vercel | 0 variáveis Bitrix |
| Webhooks / automações | `grep -rn -i -E 'webhook\|n8n\|zapier\|make\.com'` | 0 chamadas a terceiros com Bitrix |
| Edge Functions | `supabase/functions/` não existe | 0 |
| Workflows (`.github/workflows/`) | 3 arquivos: `ci`, `deploy-producao`, `vigia-branches` | 0 |
| Histórico completo (`git log --all --grep=bitrix -i`) | todos os commits | 0 commits |
| Arquivos já removidos (`--diff-filter=D`) | `git log --all -- '*bitrix*' '*b24*'` | 0 arquivos |

## Única menção no repositório

`docs/AUDITORIA-2026-12.md:26` registra explicitamente o contrário:
> Backend Supabase (PostgreSQL, Auth, Storage, Realtime, `pg_cron`, `pg_net`). **Sem Edge Functions, n8n ou Bitrix24**.

## Por que não há nada a substituir

O sistema nasceu como portal de brindes com Supabase e nunca teve CRM externo:

- **Anunciantes** (empresas): cadastro, catálogo, orçamentos, mensagens e planos vivem nas tabelas
  `companies`, `products`, `quotes`, `conversations`, `messages`, `plans` — tudo em Supabase.
- **Compradores**: busca, comparação, orçamento, favoritos, contato direto (WhatsApp/e-mail do anunciante)
  — tudo lido do próprio banco.
- **Back-office**: `painel.admin.*` (categorias, facetas, leads, produtos, empresas, planos) opera direto
  nas tabelas via RLS e funções `SECURITY DEFINER`, sem intermediação externa.
- **Automações**: `pg_cron` + `pg_net` dentro do próprio Postgres (`cron_watchdog`, retenção de histórico);
  nenhum workflow mora fora do banco.

Logo, nada passa pelo Bitrix24; nenhuma funcionalidade corre risco de regressão ou perda de dado ao
"desligar" algo — não existe o que desligar, nem integração a manter.

## Regra para o futuro

Como o repositório hoje não depende do Bitrix24, qualquer código novo que o citasse seria dependência
nova — o que a ordem do dono proíbe. Não há guarda automatizada para isso porque não há nada a guardar;
o teste `src/lib/edge-security.test.ts` já protege o ponto equivalente (webhook de terceiro, se algum dia
existir, tem de validar sua origem — comentário `src/lib/edge-security.test.ts:46`).
