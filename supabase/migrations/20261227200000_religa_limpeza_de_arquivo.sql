-- Religa somente os jobs de Storage que removem ARQUIVO, mantendo pausados os que
-- removem HISTORICO. Pode rodar mais de uma vez.
--
-- A `20261226210000_pausa_rotinas_de_expurgo.sql` desligou nove jobs de uma vez,
-- com a regra "guardar tudo, sempre auditavel". A medicao de 27/12/2026 mostrou
-- que os cinco abaixo nao apagam linha de negocio: chamam
-- `storage_purge_orphans(bucket)` e `storage_cleanup_worker`, que fazem DELETE em
-- `storage.objects` e so quando o arquivo nao e referenciado por
-- `product_images`, `companies`, `kits` ou `messages` (`20261218120000_limpeza_storage_volta_a_apagar.sql`).
--
-- Medido em producao em 27/12/2026, rodando a condicao exata de cada ramo:
--   product-images 12 objetos / 0 orfaos;  company-assets 0 / 0;
--   kit-assets 4 / 0 (sao as capas dos 4 kits ativos);  chat-attachments 0 / 0;
--   storage_cleanup_queue 0 e `storage_cleanup_gave_up` 0.
-- Religar hoje nao tem o que apagar. Sem religar, arquivo orfao passa a acumular
-- para sempre quando alguem troca uma capa ou apaga um kit.
--
-- Continuam PAUSADOS (esses apagam historico): audit-log-purge-monthly,
-- leads_purge_job, product-views-daily-purge, security_events_purge_job.

DO $religa$
DECLARE
  r record;
BEGIN
  IF to_regclass('cron.job') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                     WHERE n.nspname = 'cron' AND p.proname = 'alter_job')
     OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('cron.job') AND attname = 'active') THEN
    RETURN;
  END IF;
  FOR r IN
    SELECT jobid FROM cron.job
     WHERE NOT active AND jobname IN (
       'storage-cleanup-worker',
       'storage-purge-orphans-product-images',
       'storage-purge-orphans-company-assets',
       'storage-purge-kit-assets',
       'storage-purge-chat-attachments'
     )
  LOOP
    PERFORM cron.alter_job(r.jobid, active := true);
  END LOOP;
END
$religa$;