## Quinta rodada — buckets e cron — 18/12/2026

As rodadas anteriores olharam tabela, função, policy, gatilho e enum. Faltavam
os dois objetos que não aparecem em `information_schema`: **buckets de storage**
e **agendamentos de `pg_cron`**. É ali que estava o trabalho parcial mais caro
desta sessão.

Produção tem **4 buckets** e **15 jobs ativos**. Cruzando os dois:

| Bucket | Objetos | Gatilho de remoção | Varredura de órfãos | Agendada |
| --- | --- | --- | --- | --- |
| `product-images` | 12 | sim | sim | 04:35 dom |
| `company-assets` | 0 | sim | sim | 04:50 dom |
| `kit-assets` | 4 | **não** | **não** | **não** |
| `chat-attachments` | 0 | **não** | **não** | **não** |

`storage_purge_orphans` nasceu **genérica na assinatura e específica no corpo**:
aceita `_bucket text`, e a primeira coisa que faz é
`IF _bucket NOT IN ('product-images','company-assets') THEN RAISE EXCEPTION`.
Outro agente montou o ciclo inteiro — gatilho apaga, `storage_cleanup_enqueue`
guarda o que falhou, worker drena de 5 em 5 minutos, varredura semanal pega o
resto — e aplicou em metade dos buckets.

O custo real de cada metade que faltou:

- **`kit-assets`** — `kits` tem policy "Admins manage kits" com `cmd = ALL`, ou
  seja o admin apaga kit de verdade, e trocar a capa é edição corriqueira. Nos
  dois casos o PNG antigo ficava no bucket. Os 4 objetos de lá nunca teriam como
  sair.
- **`chat-attachments`** — `messages` não tem policy de DELETE, o que à primeira
  vista dispensaria gatilho. Mas `messages_conversation_id_fkey` e
  `messages_sender_id_fkey` são `ON DELETE CASCADE` (`confdeltype = 'c'`), e
  gatilho de linha dispara em cascata: apagar a conversa ou a conta levava a
  mensagem e deixava o anexo. E como o upload acontece **antes** do INSERT, o
  bucket guardava o rastro de toda tentativa falhada — entre 23/07 e 18/12 a
  mensagem só-com-anexo era impossível, então *toda* tentativa falhava.

Fechado em `20261218090000_limpeza_storage_kits_e_anexos.sql`: dois gatilhos
novos espelhando `companies_cleanup_assets`, dois ramos novos na varredura (os
dois existentes ficam **byte a byte intactos**, mesma assinatura `(text, integer)`
— substituição, não sobrecarga) e as duas linhas de `cron.schedule`, porque sem
agendamento a função seria só uma promessa.

### Guarda acrescentada

Todo bucket criado em migration precisa de ramo em `storage_purge_orphans` **e**
de um `cron.schedule` que o cite. Conferida nos dois sentidos: passa com a
correção (144 testes no arquivo, 599 no total) e, sem ela, acusa exatamente
`['chat-attachments', 'kit-assets']`.

> Quarta lição: assinatura genérica não prova cobertura genérica. `(_bucket text)`
> parecia servir para qualquer bucket e servia para dois — a lista estava no
> corpo, e o `RAISE EXCEPTION` só aparece para quem chama com o nome errado.
