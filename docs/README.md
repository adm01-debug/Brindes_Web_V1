# Documentação — Portal BrindesHub (`Brindes_Web_V1`)

Esta pasta é a fonte de verdade sobre **como o sistema funciona**, **o que já está
pronto** e **o que falta**. Foi escrita para duas plateias: o dono do negócio
(que não é desenvolvedor) e qualquer agente ou pessoa que pegue o projeto
depois.

> Antes de 02/12/2026 esta pasta não existia. O que havia de "plano" era o
> `README.md` da raiz, que descreve o produto desejado, mais o `AGENTS.md` com
> as regras da casa. Tudo aqui foi levantado lendo o código, as 113 migrations
> e o banco de produção, e cada afirmação foi conferida.

## Por onde começar

| Arquivo                                          | Para quê                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------- |
| [`ARQUITETURA.md`](./ARQUITETURA.md)             | Como o portal é construído: stack, rotas, SSR, dados, imagens, erros  |
| [`BANCO-DE-DADOS.md`](./BANCO-DE-DADOS.md)       | Tabelas, RLS, triggers de guarda, RPCs, storage, cron, realtime       |
| [`SEGURANCA.md`](./SEGURANCA.md)                 | Modelo de segurança, o que já foi fechado e o que exige ação do dono  |
| [`OPERACAO.md`](./OPERACAO.md)                   | Rodar, testar, aplicar migrations, ambientes e o incidente do backend |
| [`AUDITORIA-2026-12.md`](./AUDITORIA-2026-12.md) | A auditoria completa: cada achado, com evidência e situação           |
| [`ROADMAP.md`](./ROADMAP.md)                     | O que falta, em ordem de prioridade, com o porquê                     |

## O que o portal é

Um portal onde empresas de brindes corporativos anunciam seus produtos. Cada
empresa tem painel próprio para gerenciar catálogo e perfil; o comprador
navega, compara, favorita, monta um carrinho de orçamento e envia o pedido para
várias empresas de uma vez. Há um painel administrativo para moderar empresas,
produtos e avaliações.

## Tamanho do sistema (02/12/2026)

|                                    |                          |
| ---------------------------------- | ------------------------ |
| Rotas públicas                     | 42                       |
| Rotas do painel (vendedor + admin) | 18                       |
| Endpoints de API e sitemaps        | 6 + 7                    |
| Componentes próprios               | 41 (+46 de UI do shadcn) |
| Hooks                              | 10                       |
| Módulos de lógica (`src/lib`)      | 29                       |
| Migrations                         | 113                      |
| Testes automatizados               | 388, em 23 arquivos      |

## Estado em uma linha

O sistema está funcional e validado: `tsc` limpo, ESLint sem erros, 388 testes
passando contra o banco real. O que falta está em [`ROADMAP.md`](./ROADMAP.md),
e o que depende de uma ação do dono está em [`SEGURANCA.md`](./SEGURANCA.md) e
no topo do [`ROADMAP.md`](./ROADMAP.md).
