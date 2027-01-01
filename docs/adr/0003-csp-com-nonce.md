# ADR 0003 — CSP com nonce por resposta

- **Estado:** aceito (é o que o código já faz)
- **Data do registro:** 2026-12-31

## Contexto

`script-src 'unsafe-inline'` abre a porta para script injetado. Mas um
`script-src` com nonce bloqueia a hidratação se algum script da resposta não
levar o nonce (issue conhecida do TanStack com streaming).

## Decisão

Cada resposta recebe um nonce novo (`ensureCspNonce`). O `script-src` usa
`'nonce-<valor>' 'strict-dynamic'` e **não** tem `'unsafe-inline'`. O nonce é
entregue ao roteador por `router.options.ssr.nonce`, e o React o repassa aos
scripts que emite ao resolver boundaries de streaming.

## Consequências

- Todo script novo na resposta precisa receber o nonce do contexto.
- Violação real de CSP aparece no relatório (`/api/public/hooks/csp-report`).
- Mudar a política é mexer em `src/lib/security-headers.ts` e provar a hidratação.

## Onde está no código

- `src/lib/security-headers.ts` (`baseDirectives`, `script-src` com nonce)
- `src/lib/csp-nonce.ts` (`ensureCspNonce`)
- `src/router.tsx` (`ssr: { nonce: ensureCspNonce() }`)
