-- Corrige o CHECK de `messages.body` introduzido em 20261218050000.
--
-- O QUE DEU ERRADO: aquele CHECK exigia `body IS NULL OR length(btrim(body)) BETWEEN 1 AND 4000`.
-- A UI publicada em produção envia `body: ""` ao anexar um arquivo (painel.mensagens.$id.tsx),
-- e `btrim('') = ''` tem comprimento 0, fora do intervalo. Resultado: enquanto a UI corrigida
-- (que envia NULL) não estiver publicada, anexar arquivo no chat falha com check_violation.
--
-- A REGRA DE NEGÓCIO CORRETA, que este CHECK passa a expressar literalmente:
-- uma mensagem precisa ter texto de verdade (1 a 4000 caracteres) OU um anexo.
-- Mensagem sem texto e sem anexo continua recusada; texto acima de 4000 continua recusado.
-- Tanto `body = ''` (UI publicada) quanto `body = NULL` (UI corrigida) são aceitos quando há anexo,
-- então este CHECK vale para as duas versões do frontend e não cria janela de regressão no deploy.
ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_body_check;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_body_check CHECK (
    (body IS NOT NULL AND char_length(btrim(body)) BETWEEN 1 AND 4000)
    OR (char_length(btrim(coalesce(body, ''))) = 0 AND attachment_url IS NOT NULL)
  );

COMMENT ON CONSTRAINT messages_body_check ON public.messages IS
  'Mensagem precisa de texto (1..4000) ou de anexo. Aceita body NULL e body = '''' quando há anexo, '
  'porque as duas formas são enviadas por versões diferentes do frontend. NÃO voltar a exigir '
  'apenas NULL: isso quebra a UI publicada, que envia string vazia ao anexar arquivo.';
