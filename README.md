# Brindes Online Hub

## Documentação

A pasta [`docs/`](./docs/) é a fonte de verdade sobre como o sistema funciona, o
que está pronto e o que falta:

| Arquivo                                                    | Para quê                                                    |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| [`docs/ARQUITETURA.md`](./docs/ARQUITETURA.md)             | Stack, rotas, SSR, dados, imagens, erros                    |
| [`docs/BANCO-DE-DADOS.md`](./docs/BANCO-DE-DADOS.md)       | Tabelas, RLS, guardas, RPCs, storage, cron, realtime        |
| [`docs/SEGURANCA.md`](./docs/SEGURANCA.md)                 | Modelo de segurança e ações pendentes                       |
| [`docs/OPERACAO.md`](./docs/OPERACAO.md)                   | Rodar, testar, aplicar migrations, ambientes                |
| [`docs/AUDITORIA-2026-12.md`](./docs/AUDITORIA-2026-12.md) | Auditoria completa, com evidência e situação de cada achado |
| [`docs/ROADMAP.md`](./docs/ROADMAP.md)                     | O que falta, em ordem de prioridade                         |

O texto abaixo é a especificação original do produto, mantida como referência de
intenção.

# Criação de Portal de Divulgação para Empresas de Brindes

## Objetivo

Desenvolver um portal online onde centenas de empresas de brindes possam anunciar seus produtos. Cada empresa terá um painel de controle administrativo acessível via login e senha para gerenciar seu catálogo de produtos e informações.

## Funcionalidades Principais

1.  **Cadastro e Gerenciamento de Empresas:**

    - Sistema de registro para novas empresas de brindes.

    - Cada empresa terá um perfil único.

    - Login e senha individuais para acesso ao painel administrativo da empresa.

2.  **Gerenciamento de Produtos por Empresa:**

    - Funcionalidade para adicionar, editar e remover produtos.

    - Campos para descrição detalhada do produto (nome, material, dimensões, cores, etc.).

    - Upload de imagens de alta qualidade para cada produto.

    - Categorização de produtos.

    - Definição de preços e opções de personalização (se aplicável).

3.  **Exibição Pública de Produtos:**

    - Página principal com listagem de empresas anunciantes.

    - Páginas dedicadas para cada empresa, exibindo seus produtos.

    - Funcionalidade de busca e filtros para os usuários encontrarem produtos (por categoria, empresa, tipo de brinde, etc.).

    - Página de detalhes do produto com todas as informações e imagens.

4.  **Painel Administrativo da Empresa:**

    - Dashboard intuitivo para gerenciamento de produtos.

    - Visualização de estatísticas básicas (visualizações de produtos, etc.).

    - Gerenciamento de informações do perfil da empresa.

## Requisitos Técnicos

- **Tecnologia:** A ser definida (sugestões: framework web moderno como React/Vue/Angular no frontend e Node.js/Python/PHP no backend, ou uma solução CMS robusta com customizações).

- **Banco de Dados:** Adequado para gerenciar um grande volume de dados de produtos e empresas.

- **Design Responsivo:** O portal deve ser totalmente adaptável a diferentes tamanhos de tela (desktops, tablets, smartphones).

- **Performance:** Otimização para carregamento rápido das páginas e imagens.

- **Segurança:** Implementação de medidas de segurança para proteger dados de login e informações das empresas.

## Referência de Modelo

O portal deve se inspirar na estrutura e funcionalidades do site: [https://www.freeshop.com.br/](https://www.freeshop.com.br/)

## Próximos Passos

1.  Definição da stack tecnológica.

2.  Modelagem detalhada do banco de dados.

3.  Wireframing e prototipagem das interfaces.

4.  Desenvolvimento do backend (APIs, lógica de negócios).

5.  Desenvolvimento do frontend (interface do usuário).

6.  Implementação do painel administrativo para empresas.

7.  Testes rigorosos (funcionais, de usabilidade, de performance, de segurança).

8.  Deploy e lançamento.

9.  Manutenção e atualizações futuras.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://brinde-gallery.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/78b7e667-bcd8-4577-837a-7c7fb6d1b006).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
