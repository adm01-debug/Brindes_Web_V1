# ADR 0002 — Proxy de imagem em `/i/<bucket>/<path>`

- **Estado:** aceito (é o que o código já faz)
- **Data do registro:** 2026-12-31

## Contexto

Os buckets de mídia são privados. Assinar no cliente com `createSignedUrl` em
`useEffect` deixava a `<img>` fora do HTML de SSR, atrasava o LCP e gerava N
assinaturas por grade.

## Decisão

A rota `src/routes/i.$.ts` serve `/i/<bucket>/<path>` assinando no servidor com
a chave **publicável** (nunca `service_role`), com allow-list de buckets
(`product-images`, `company-assets`, `kit-assets`) e de larguras (`?w=`), e
cache de borda abaixo do TTL da assinatura. O RLS de `storage.objects` é por
objeto (`storage_object_is_public()`): o que o anônimo não pode ver, a rota
também não assina (404 com `no-store`).

## Consequências

- O HTML já sai com `src="/i/..."`; a assinatura acontece uma vez por imagem.
- Bucket novo só passa a ser servido depois de entrar na allow-list.
- O proxy não amplia privilégio: quem decide é o RLS.

## Onde está no código

- `src/routes/i.$.ts`
- `src/lib/media-path.ts` (`isSafeObjectPath`)
- `supabase/migrations/20261206120000_storage_rls_por_objeto.sql` (antes `20261202150000_...`, renomeada)
