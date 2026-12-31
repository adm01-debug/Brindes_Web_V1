# Rotina mensal

Processo de dono/agente para olhar todo mês o que envelhece sem ninguém notar.
Cada mês tem um arquivo `AAAA-MM.md` com a execução registrada. O roteiro são
quatro itens; nenhum deles altera dependência ou remove administrador ? a
rotina só **mede e registra**, e o que exigir ação vira decisão à parte.

## Os quatro itens

1. **Dependências** ? rodar `npm outdated` e `npm audit` (só leitura; não
   atualizar nada). Registrar quantos pacotes estão desatualizados, quantos têm
   nova versão major e o resumo de vulnerabilidades do `npm audit`
   (moderate/high/critical/total) e os pacotes afetados.
2. **Restauração de teste** ? só é possível quando houver a prova de backup
   (INF-01, outra frente). Enquanto não existir, registrar como
   **pendente da prova de backup (INF-01)** e não inventar prova.
3. **Administradores** ? conferir quem tem papel `admin` em `public.user_roles`
   (contagem e data da concessão; **nunca gravar nome nem e-mail** ? o
   repositório é público). Uma contagem que muda entre meses é o que dispara
   revisão; não remover ninguém aqui.
4. **Alertas do mês** ? ler `public.security_events` desde o dia 1º
   (`event_type`, `subject`, `created_at`), o `cron_problems()` do banco e o
   último dia em `public.web_vitals_daily`. Registrar o que apareceu e separar
   alerta real de ruído conhecido.

Comandos/consultas (leitura, sem `SUPABASE_SECRET_KEY` no histórico do shell):

```bash
npm outdated --json | jq 'length'
npm audit --json | jq '.metadata.vulnerabilities'
# PostgREST com a secret key só em variável de ambiente:
curl -s "$SUPABASE_URL/rest/v1/security_events?select=event_type,subject,created_at&order=created_at.desc&limit=200" \
  -H "apikey: $SUPABASE_SECRET_KEY" -H "Authorization: Bearer $SUPABASE_SECRET_KEY"
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/cron_problems" -H 'Content-Type: application/json' \
  -H "apikey: $SUPABASE_SECRET_KEY" -H "Authorization: Bearer $SUPABASE_SECRET_KEY" -d '{}'
```

A cada execução, abrir a issue "Rotina mensal AAAA-MM" para o mês seguinte
(ver `2027-01.md`).
