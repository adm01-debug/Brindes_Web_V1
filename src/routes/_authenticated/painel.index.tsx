import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Package,
  Eye,
  Building2,
  Plus,
  ArrowRight,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { useMyCompany } from "@/hooks/use-my-company";

export const Route = createFileRoute("/_authenticated/painel/")({
  component: DashboardPage,
});

function DashboardPage() {
  const { data: company } = useMyCompany();

  const {
    data: stats,
    isError: statsErro,
    error: statsError,
  } = useQuery({
    queryKey: ["dashboard-stats", company?.id],
    enabled: !!company?.id,
    queryFn: async () => {
      // Agregação no banco, não no cliente.
      //
      // Antes esta função baixava até 5.000 linhas de `product_views` e 2.000
      // de `leads` e contava em JavaScript — até 7.000 linhas trafegadas a cada
      // abertura do painel para virarem 30 números. E os totais exibidos eram
      // `views.length` e `leads.length`, ou seja TRUNCADOS pelos próprios
      // `.limit()`: uma empresa com mais de 5.000 visualizações em 30 dias via
      // exatamente "5.000", para sempre, sem saber que era um teto do código.
      //
      // A RPC `get_company_daily_series` devolve a série já agregada (e com os
      // dias sem movimento preenchidos com zero), e os contadores de produto e
      // de leads novos continuam como `count` exato, que é barato.
      const [
        { count: totalProducts, error: produtosErro },
        { count: activeProducts, error: ativosErro },
        { count: newLeads, error: leadsErro },
        serieRes,
      ] = await Promise.all([
        supabase
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("company_id", company!.id)
          .is("deleted_at", null),
        supabase
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("company_id", company!.id)
          .eq("is_active", true)
          .is("deleted_at", null),
        supabase
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("company_id", company!.id)
          .eq("status", "new"),
        supabase.rpc("get_company_daily_series", { _company_id: company!.id, _days: 30 }),
      ]);

      // `count ?? 0` mostrava "0 produtos" quando a consulta falhava, sem
      // distincao de empresa vazia. O erro agora sobe.
      const falha = produtosErro ?? ativosErro ?? leadsErro;
      if (falha) throw new Error(falha.message);
      if (serieRes.error) throw serieRes.error;
      const serie = serieRes.data ?? [];

      return {
        totalProducts: totalProducts ?? 0,
        activeProducts: activeProducts ?? 0,
        totalViews: serie.reduce((acc, d) => acc + Number(d.views), 0),
        totalLeads: serie.reduce((acc, d) => acc + Number(d.leads), 0),
        newLeads: newLeads ?? 0,
        series: serie.map((d) => ({
          date: d.day,
          views: Number(d.views),
          leads: Number(d.leads),
        })),
      };
    },
  });

  /**
   * Totais ACUMULADOS, da materialized view `mv_company_stats`.
   *
   * Os cartões acima são de 30 dias, calculados ao vivo. Estes são de toda a
   * vida da empresa e vêm de um snapshot que o cron atualiza a cada 30 min —
   * até aqui a view era atualizada 48 vezes por dia e NINGUÉM lia (`
   * get_company_stats` não tinha nenhum call site). Em vez de descartar o
   * trabalho, ele passa a mostrar o que de fato mede, com a hora do snapshot
   * exposta para o número não parecer ao vivo.
   */
  const {
    data: totais,
    isError: totaisErro,
    error: totaisError,
  } = useQuery({
    queryKey: ["company-stats-mv", company?.slug],
    enabled: !!company?.slug && company?.status === "approved",
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_company_stats", { _slug: company!.slug });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  if (!company) return null;
  // Consulta falhando virava "0 visualizações" e "0 leads" na tela — o dono da
  // empresa lia queda de tráfego onde havia queda de banco. Erro vai para o
  // boundary de rota.
  if (statsErro) throw statsError;
  if (totaisErro) throw totaisError;

  const statusBadge = {
    pending: { label: "Aguardando aprovação", variant: "secondary" as const, icon: Clock },
    approved: { label: "Aprovada e ativa", variant: "default" as const, icon: CheckCircle2 },
    rejected: { label: "Rejeitada", variant: "destructive" as const, icon: XCircle },
    suspended: { label: "Suspensa", variant: "destructive" as const, icon: XCircle },
  }[company.status];
  const StatusIcon = statusBadge.icon;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Olá, {company.name}!</h1>
        <p className="mt-1 text-muted-foreground">Bem-vindo ao painel da sua empresa.</p>
      </div>

      {/* Status banner */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status da empresa</p>
              <Badge variant={statusBadge.variant} className="mt-1 gap-1">
                <StatusIcon className="h-3 w-3" />
                {statusBadge.label}
              </Badge>
            </div>
          </div>
          {company.status === "pending" && (
            <p className="text-sm text-muted-foreground sm:max-w-md sm:text-right">
              Sua empresa está em análise. Assim que aprovada, seu perfil e produtos ficarão
              visíveis no portal público.
            </p>
          )}
          {company.status === "approved" && (
            <Button variant="outline" asChild>
              <Link to="/empresa/$slug" params={{ slug: company.slug }}>
                Ver minha página <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Rejection reason banner */}
      {(company.status === "rejected" || company.status === "suspended") &&
        company.rejection_reason && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>
              {company.status === "rejected" ? "Cadastro rejeitado" : "Empresa suspensa"}
            </AlertTitle>
            <AlertDescription className="mt-2 space-y-3">
              <p>
                <strong>Motivo:</strong> {company.rejection_reason}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" asChild>
                  <Link to="/painel/perfil">Ajustar perfil e reenviar</Link>
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Produtos ativos"
          value={stats?.activeProducts ?? 0}
          icon={<Package className="h-4 w-4" />}
        />
        <StatCard
          label="Visualizações (30d)"
          value={stats?.totalViews ?? 0}
          icon={<Eye className="h-4 w-4" />}
        />
        <StatCard
          label="Leads (30d)"
          value={stats?.totalLeads ?? 0}
          icon={<MessageSquare className="h-4 w-4" />}
        />
        <StatCard
          label="Leads não lidos"
          value={stats?.newLeads ?? 0}
          icon={<TrendingUp className="h-4 w-4" />}
          highlight={!!stats?.newLeads}
        />
      </div>

      {totais && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Desde o início</CardTitle>
            <p className="text-xs text-muted-foreground">
              Snapshot atualizado a cada 30 minutos
              {totais.refreshed_at
                ? ` — última vez às ${new Date(totais.refreshed_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                : ""}
              .
            </p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-sm text-muted-foreground">Visualizações totais</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{totais.total_views ?? 0}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Pedidos de orçamento totais</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{totais.leads_total ?? 0}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Produtos publicados</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {totais.products_approved ?? 0}
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  de {totais.products_total ?? 0}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Chart */}
      {company.status === "approved" && stats && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Desempenho dos últimos 30 dias</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{
                views: { label: "Visualizações", color: "hsl(var(--primary))" },
                leads: { label: "Leads", color: "hsl(var(--accent-foreground))" },
              }}
              className="h-64 w-full"
            >
              <ResponsiveContainer>
                <AreaChart data={stats.series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gl" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="hsl(var(--accent-foreground))"
                        stopOpacity={0.4}
                      />
                      <stop
                        offset="100%"
                        stopColor="hsl(var(--accent-foreground))"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d: string) => d.slice(5)}
                    className="text-xs"
                    stroke="hsl(var(--muted-foreground))"
                  />
                  <YAxis
                    allowDecimals={false}
                    className="text-xs"
                    stroke="hsl(var(--muted-foreground))"
                    width={30}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="views"
                    stroke="hsl(var(--primary))"
                    fill="url(#gv)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="leads"
                    stroke="hsl(var(--accent-foreground))"
                    fill="url(#gl)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartContainer>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Plus className="h-5 w-5" />
              Cadastrar novo produto
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Adicione produtos ao seu catálogo com fotos, preços e detalhes.
            </p>
            <Button className="mt-4" asChild>
              <Link to="/painel/produtos/novo">Novo produto</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5" />
              Complete seu perfil
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Uma página de empresa completa converte muito mais. Adicione logo, banner, contatos e
              descrição.
            </p>
            <Button variant="outline" className="mt-4" asChild>
              <Link to="/painel/perfil">Editar perfil</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  highlight,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? "border-primary/50 bg-primary/5" : undefined}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{label}</p>
          <div className={highlight ? "text-primary" : "text-muted-foreground"}>{icon}</div>
        </div>
        <p className="mt-2 text-3xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}
