# ADR 0004 — Lockfile: npm no CI (estado medido), escolha final em MAN-01

- **Estado:** registrado o estado medido; a escolha definitiva é do item MAN-01 (CICD-06), de outra área
- **Data do registro:** 2026-12-31

## Contexto

O repositório tem dois lockfiles: `package-lock.json` e `bun.lock`. Os dois não
são mantidos iguais por ninguém.

## Estado medido (não é a decisão final)

- O CI instala com `npm ci --no-audit --no-fund` (`.github/workflows/ci.yml:35`).
- `bun.lock` está parado desde 2026-12-06.
- Nada no CI usa bun.

## Decisão provisória

O caminho verificado é o do npm (`package-lock.json`). O item MAN-01 (CICD-06)
decide se o `bun.lock` é removido ou se o CI migra para bun; este ADR só
registra o que o código faz hoje e não decide o lockfile.

## Consequências

- Quem instala localmente deve usar `npm ci` para reproduzir o CI.
- Trocar de gerenciador é decisão de MAN-01, com a prova dela.

## Onde está no código

- `.github/workflows/ci.yml` (passo `npm ci`)
- `package-lock.json`, `bun.lock`
