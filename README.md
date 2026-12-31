# Brindes Online Hub ? `Brindes_Web_V1`

Portal de divulga??o de brindes corporativos: empresas anunciam o cat?logo,
o comprador navega, compara, favorita, monta um carrinho de or?amento e envia o
pedido para v?rias empresas de uma vez; h? painel da empresa e painel
administrativo. A especifica??o original do produto est? preservada, sem
edi??o, em [`docs/ESPECIFICACAO-ORIGINAL.md`](./docs/ESPECIFICACAO-ORIGINAL.md).

**Produ??o:** https://brindes-web-v1.vercel.app (Vercel).

## Rodar e testar

Node.js 22 e npm; a instala??o ? uma s? e a mesma da esteira (`npm ci`):

```bash
npm ci
npx vite dev --port 8080
```

- `npm test` ? `vitest run`. A su?te completa exige o dev server em
  `localhost:8080` **com banco de p?** (detalhes e o que roda offline em
  [`docs/OPERACAO.md`](./docs/OPERACAO.md)).
- `npm run build`, `npx tsc --noEmit`, `npm run lint`.

## Documenta??o

[`docs/`](./docs/) ? a fonte de verdade sobre como o sistema funciona e o que
falta:

| Arquivo                                                  | Para qu?                                                 |
| -------------------------------------------------------- | -------------------------------------------------------- |
| [`docs/README.md`](./docs/README.md)                     | ?ndice da documenta??o e tamanho do sistema              |
| [`docs/ARQUITETURA.md`](./docs/ARQUITETURA.md)           | Stack, rotas, SSR, dados, imagens, erros                 |
| [`docs/BANCO-DE-DADOS.md`](./docs/BANCO-DE-DADOS.md)     | Tabelas, RLS, guardas, RPCs, storage, cron, realtime     |
| [`docs/SEGURANCA.md`](./docs/SEGURANCA.md)               | Modelo de seguran?a e a??es pendentes                    |
| [`docs/OPERACAO.md`](./docs/OPERACAO.md)                 | Rodar, testar, aplicar migrations, ambientes             |
| [`docs/ROADMAP.md`](./docs/ROADMAP.md)                   | S? o que falta, com "depende do dono" no topo            |
| [`docs/historico/`](./docs/historico/)                   | Registros de sess?o e rodadas de revis?o (o que passou)  |
| [`docs/AUDITORIA-2026-12.md`](./docs/AUDITORIA-2026-12.md) | Auditoria completa, com evid?ncia e situa??o dos achados |

Para contribuir (checklist de PR): [`CONTRIBUTING.md`](./CONTRIBUTING.md).
