# Runbook ? os tr?s incidentes que exigem passo a passo

S? os cen?rios que j? aconteceram ou que param o site. Cada um tem os passos,
`Tempo esperado` e `?ltimo ensaio`. A triagem de 10 minutos est? em
[`INCIDENTE.md`](./INCIDENTE.md). Voltar vers?o e restaurar banco ficam em
[`OPERACAO.md`](./OPERACAO.md); aqui s? o link, sem duplicar.

## Cen?rios

## 1. Site fora do ar

Sintoma: `/` responde `5xx` ou o `curl` nem conecta.

1. Leia o cabe?al `X-Vercel-Error` antes de qualquer coisa:
   `curl -sI https://brindes-web-v1.vercel.app/ | grep -i 'x-vercel'`
   - `DEPLOYMENT_PAUSED` ? faturamento do time `juca1`; s? o dono reativa no
     painel da Vercel. O c?digo est? correto, n?o mexa nele.
   - `DEPLOYMENT_NOT_FOUND` ? o deploy sumiu (projeto renomeado ou removido).
   - sem cabe?al e HTML da Cloudflare ? origem fora do ar; v? ao passo 4.
2. Confira o ?ltimo deploy: `vercel ls brindes-web-v1 --prod`. O primeiro item
   deve estar `? Ready` em `Production`.
3. Confira o banco: `/api/public/health`. Sem banco, o site responde 500 mesmo
   com deploy bom.
4. Se a integra??o Git estiver em rate limit (coment?rio de commit com
   `Deployment rate limited`), publique pelo CLI: se??o "Deploy quando a
   integra??o Git do Vercel est? em rate limit" de [`OPERACAO.md`](./OPERACAO.md).
5. Ainda fora, com deploy `Ready`? **volte vers?o** (link em OPERACAO) e siga a
   investiga??o em branch nova.

`Tempo esperado:` 15 minutos at? a primeira decis?o.
`?ltimo ensaio:` nunca ensaiado.

## 2. Trocar uma chave

Quando a chave vazou ou precisa ser trocada por idade.

1. Gere a chave nova onde ela mora (painel do Supabase ou da Vercel). Nunca no
   reposit?rio e nunca numa mensagem de chat.
2. Grave a chave nova **s?** no cofre indicado pelo dono e no `.env` local; o
   `.env` nunca vai para o git.
3. Atualize a vari?vel no servi?o (Vercel ? Settings ? Environment Variables) e
   publique um deploy novo ? vari?vel nova s? vale no pr?ximo deploy.
4. Revogue a chave antiga **depois** que o deploy novo estiver `Ready` e o
   `/api/public/health` voltar a `200`.
5. Confira o efeito: um login, uma busca e o envio de um or?amento de teste.

`Tempo esperado:` 10 minutos mais o tempo do deploy (~1 min).
`?ltimo ensaio:` nunca ensaiado.

## 3. Desligar uma rotina agendada

Quando um job do pg_cron est? apagando ou gravando o que n?o devia.

1. Liste os jobs e o estado: `select jobid, jobname, schedule, active from cron.job order by jobid;`
   (SQL Editor do Supabase, leitura).
2. Desligue sem apagar: `select cron.alter_job(<jobid>, active => false);`
3. Prove que parou: `select jobid, start_time, status from cron.job_run_details where jobid = <jobid> order by start_time desc limit 5;`
   ? nenhuma execu??o depois da hora em que voc? desligou.
4. Registre em `security_events` por que desligou (a rotina de mensal l? esse
   hist?rico): tipo `manual`, assunto `<jobname> desligado`. O que fazer com o
   job (religar corrigido ou aposentar) vira PR; n?o religue no painel.

`Tempo esperado:` 5 minutos.
`?ltimo ensaio:` nunca ensaiado.
