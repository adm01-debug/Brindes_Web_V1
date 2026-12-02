import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      // Leva o destino no `?next=`: o /auth já sabia voltar para ele, mas
      // ninguém setava o parâmetro, então todo login caía em /painel e o
      // usuário perdia a página que tentou abrir (um produto para editar, uma
      // conversa, um lead). O /auth valida o valor com `safeInternalPath`.
      throw redirect({ to: "/auth", search: { next: location.href } });
    }
    return { user: data.user };
  },
  component: () => <Outlet />,
});
