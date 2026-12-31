import { createFileRoute, Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Activity,
  ArrowLeft,
  Gauge,
  Inbox,
  LayoutDashboard,
  Layers,
  LogOut,
  MessageCircle,
  MessageSquare,
  Package,
  Package2,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { useMyCompanyId } from "@/hooks/use-my-company";

export const Route = createFileRoute("/_authenticated/painel")({
  component: PainelLayout,
});

type NavItem = { to: string; label: string; icon: React.ElementType; exact?: boolean };
const BASE_NAV: NavItem[] = [
  { to: "/painel", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { to: "/painel/produtos", label: "Produtos", icon: Package },
  { to: "/painel/leads", label: "Pedidos de orçamento", icon: Inbox },
  { to: "/painel/perguntas", label: "Perguntas", icon: MessageSquare },
  { to: "/painel/mensagens", label: "Mensagens", icon: MessageCircle },
  { to: "/painel/perfil", label: "Perfil da empresa", icon: User },
];
const ADMIN_NAV: NavItem[] = [
  { to: "/painel/admin", label: "Admin: dashboard", icon: Gauge, exact: true },
  { to: "/painel/admin/empresas", label: "Admin: empresas", icon: ShieldCheck },
  { to: "/painel/admin/produtos", label: "Admin: produtos", icon: Package },
  { to: "/painel/admin/categorias", label: "Admin: categorias", icon: Tag },
  { to: "/painel/admin/facetas", label: "Admin: vitrines", icon: Layers },
  { to: "/painel/admin/kits", label: "Admin: kits", icon: Sparkles },
  { to: "/painel/admin/avaliacoes", label: "Admin: avaliações", icon: Star },
  { to: "/painel/admin/observabilidade", label: "Admin: observabilidade", icon: Activity },
  { to: "/painel/admin/usuarios", label: "Admin: usuários", icon: Users },
];

function PainelLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: isAdmin } = useIsAdmin();
  const NAV = isAdmin ? [...BASE_NAV, ...ADMIN_NAV] : BASE_NAV;
  const queryClient = useQueryClient();

  const { data: me } = useQuery({
    queryKey: ["auth-uid"],
    queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null,
    staleTime: Infinity,
  });

  const { companyId } = useMyCompanyId();
  const { data: unreadLeads = 0 } = useQuery({
    queryKey: ["leads-unread-count", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        // Mesmo motivo do escopo em /painel/leads: sem o filtro, o admin via no
        // menu o total de leads não lidos de TODAS as empresas.
        .eq("company_id", companyId!)
        .is("read_at", null);
      // Falha de consulta virava badge "0" e escondia lead/mensagem sem ler.
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    refetchInterval: 60_000,
  });

  const { data: unreadMessages = 0 } = useQuery({
    queryKey: ["messages-unread-count", me],
    enabled: !!me,
    queryFn: async () => {
      if (!me) return 0;
      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .neq("sender_id", me)
        .is("read_at", null);
      // Falha de consulta virava badge "0" e escondia lead/mensagem sem ler.
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    refetchInterval: 60_000,
  });

  useEffect(() => {
    // Sem empresa resolvida não há escopo: assinar agora criaria um canal com
    // `company_id=eq.undefined`, que não casa com nada e some depois.
    if (!companyId) return;
    const channel = supabase
      .channel("leads-nav")
      // `filter` por empresa, não só a RLS: para o admin a RLS libera os leads
      // de TODAS as empresas, então sem o filtro o toast "Novo pedido de
      // orçamento" disparava por lead de empresa alheia.
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "leads",
          filter: `company_id=eq.${companyId}`,
        },
        (payload) => {
          void queryClient.invalidateQueries({ queryKey: ["leads-unread-count"] });
          const lead = payload.new as { name?: string } | null;
          toast.success("Novo pedido de orçamento", {
            description: lead?.name ? `De ${lead.name}` : "Confira em Pedidos de orçamento.",
            action: {
              label: "Abrir",
              onClick: () => navigate({ to: "/painel/leads" }),
            },
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "leads",
          filter: `company_id=eq.${companyId}`,
        },
        () => queryClient.invalidateQueries({ queryKey: ["leads-unread-count"] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, navigate, companyId]);

  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel("messages-nav")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (payload) => {
        void queryClient.invalidateQueries({ queryKey: ["messages-unread-count", me] });
        if (payload.eventType !== "INSERT") return;
        const msg = payload.new as { sender_id?: string; conversation_id?: string } | null;
        if (!msg || msg.sender_id === me) return;
        if (location.pathname.startsWith("/painel/mensagens")) return;
        toast.message("Nova mensagem", {
          description: "Você recebeu uma nova mensagem.",
          action: {
            label: "Abrir",
            onClick: () =>
              msg.conversation_id
                ? navigate({ to: "/painel/mensagens/$id", params: { id: msg.conversation_id } })
                : navigate({ to: "/painel/mensagens" }),
          },
        });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [me, queryClient, navigate, location.pathname]);

  /**
   * Perguntas aguardando resposta.
   *
   * Não havia nenhum sinal: a pergunta de um comprador ficava esperando até o
   * vendedor abrir a aba por conta própria. A RLS resolve o escopo — para quem
   * não é dono, as policies só expõem `answered`, então o filtro `pending`
   * devolve 0.
   */
  const { data: pendingQuestions = 0 } = useQuery({
    queryKey: ["questions-pending-count", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("product_questions")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId!)
        .eq("status", "pending");
      // Falha de consulta virava badge "0" e escondia lead/mensagem sem ler.
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    refetchInterval: 60_000,
  });

  const badgeFor = (to: string) => {
    if (to === "/painel/leads" && unreadLeads > 0) return unreadLeads;
    if (to === "/painel/mensagens" && unreadMessages > 0) return unreadMessages;
    if (to === "/painel/perguntas" && pendingQuestions > 0) return pendingQuestions;
    return null;
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    void navigate({ to: "/" });
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r bg-card md:flex md:flex-col">
        <Link to="/" className="flex items-center gap-2 border-b p-4 font-semibold">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Package2 className="h-5 w-5" />
          </div>
          <span>BrindesHub</span>
        </Link>
        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => {
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            const Icon = item.icon;
            const badge = badgeFor(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1">{item.label}</span>
                {badge !== null && (
                  <span
                    className={cn(
                      "ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
                      active
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-primary text-primary-foreground",
                    )}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-3 space-y-1">
          <Button variant="ghost" className="w-full justify-start" asChild>
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Ver portal
            </Link>
          </Button>
          <Button
            variant="ghost"
            className="w-full justify-start text-destructive hover:text-destructive"
            onClick={handleSignOut}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sair
          </Button>
        </div>
      </aside>

      {/* Content */}
      <main id="conteudo" className="flex-1 overflow-x-hidden">
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b bg-card p-4 md:hidden">
          <Link to="/painel" className="flex items-center gap-2 font-semibold">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Package2 className="h-4 w-4" />
            </div>
            Painel
          </Link>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        {/* Mobile bottom nav */}
        <nav className="fixed bottom-0 left-0 right-0 z-30 flex border-t bg-card md:hidden">
          {NAV.map((item) => {
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            const Icon = item.icon;
            const badge = badgeFor(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "relative flex flex-1 flex-col items-center gap-1 py-2 text-xs",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label.split(" ")[0]}
                {badge !== null && (
                  <span className="absolute right-3 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 pb-20 sm:p-6 md:pb-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
