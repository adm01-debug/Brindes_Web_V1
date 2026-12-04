import { createFileRoute, Outlet } from "@tanstack/react-router";

/**
 * Rota de layout de `/orcamento`.
 *
 * Existe apenas para renderizar `<Outlet />`. Antes, `orcamento.tsx` era a
 * própria página do formulário e, por ser o pai de `/orcamento/enviado` no
 * roteamento por arquivos, engolia o filho: sem `<Outlet />`, nenhum conteúdo
 * de rota filha aparece. O efeito era grave e silencioso — depois de enviar o
 * pedido, o `navigate({ to: "/orcamento/enviado" })` trocava a URL e o título
 * da aba, mas o corpo renderizado continuava sendo o do formulário. O
 * comprador nunca via a confirmação, nem quantas empresas receberam o pedido.
 *
 * O formulário foi movido para `orcamento.index.tsx` (`/orcamento/`), que é o
 * padrão do TanStack para "página exata do segmento", deixando este arquivo
 * como layout e preservando as duas URLs.
 */
export const Route = createFileRoute("/orcamento")({
  component: () => <Outlet />,
});
