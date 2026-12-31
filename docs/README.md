# Documentação — Portal BrindesHub (`Brindes_Web_V1`)

Esta pasta é a fonte de verdade sobre **como o sistema funciona**, **o que já está
pronto** e **o que falta**. Foi escrita para duas plateias: o dono do negócio
(que não é desenvolvedor) e qualquer agente ou pessoa que pegue o projeto
depois.

> Antes de 02/12/2026 esta pasta não existia. O que havia de "plano" era o
> `README.md` da raiz, que descreve o produto desejado, mais o `AGENTS.md` com
> as regras da casa. Tudo aqui foi levantado lendo o código, as 147 migrations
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

## Tamanho do sistema (14/12/2026)

> Números de 02/12 ficam no histórico do git; esta tabela é reconferida a cada
> rodada de auditoria, não à mão a cada PR — por isso "Módulos de lógica" e
> "Hooks" só mudam quando alguém reconta.

|                               |                     |
| ----------------------------- | ------------------- |
| Migrations                    | 147                 |
| Hooks                         | 11                  |
| Módulos de lógica (`src/lib`) | 45                  |
| Testes automatizados          | não copiar número — ver `docs/OPERACAO.md` |

## Estado em uma linha

O sistema está funcional e validado: `tsc` limpo, ESLint sem erros em código
próprio (0 avisos; restam 6 avisos de `react-refresh` nos arquivos
vendorizados do shadcn/ui, que ficam como estão — ver `ROADMAP.md` ?4), com a su?te completa passando contra o banco real (o mesmo
que o CI exige ? a contagem de testes est? em `docs/OPERACAO.md`, n?o aqui).
O que falta est? em [`ROADMAP.md`](./ROADMAP.md) ? na data da auditoria: a
rota??o de credencial e o habilitar do provider Google no Supabase (ambos a??o
do dono, ver [`SEGURANCA.md`](./SEGURANCA.md)) e o que estiver em PR aberto
aguardando o dono. O hist?rico (rodadas antigas, se??o 5) est? em
[`historico/`](./historico/).
