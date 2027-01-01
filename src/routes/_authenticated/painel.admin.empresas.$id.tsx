import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAudienciaHistorico, avisoDeInicioDoHistorico } from "@/hooks/use-audiencia-historico";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { BarChart3, ChevronLeft, ExternalLink, Package, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/_authenticated/painel/admin/empresas/$id")({
  component: AdminEmpresaAudienciaPage,
});

/**
 * Audiência de uma empresa, para o admin.
 *
 * A lista de empresas mostrava status, plano e contato, e nada sobre procura
 * real. O ranking global de produtos era o único lugar onde visitas apareciam,
 * então um produto muito visitado e sem lead ficava visível apenas como linha
 * solta, sem a empresa por trás — e não dava para saber se o problema é o
 * produto ou a empresa inteira.
 *
 * Aqui a audiência tem três leituras: total no período selecionado, total
 * acumulado por produto (a vida do produto) e a distribuição no tempo. As duas
 * primeiras vêm de fontes diferentes de propósito: `views_count` é acumulado,
 * `product_views` tem data — número com janela nunca sai do acumulado.
 */
const PERIODOS = { 30: "30 dias", 90: "90 dias", 365: "12 meses" } as const;
type Periodo = keyof typeof PERIODOS;
/** Lista tipada: `Object.keys` devolve texto e obrigava um cast duplo para `Periodo`. */
const PERIODOS_LISTA: readonly Periodo[] = [30, 90, 365];

const STATUS_LABEL: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  approved: { label: "Aprovada", variant: "default" },
  pending: { label: "Pendente", variant: "secondary" },
  rejected: { label: "Rejeitada", variant: "destructive" },
  suspended: { label: "Suspensa", variant: "destructive" },
};

function AdminEmpresaAudienciaPage() {
  const { id } = Route.useParams();
  const { data: isAdmin, isLoading: checando } = useIsAdmin();
  const [dias, setDias] = useState<Periodo>(30);
  const { data: inicioHistorico } = useAudienciaHistorico();
  const avisoHistorico = avisoDeInicioDoHistorico(dias, inicioHistorico);

  const empresaQ = useQuery({
    queryKey: ["admin-empresa", id],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, slug, status, plan, city, state, email, created_at")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const produtosQ = useQuery({
    queryKey: ["admin-empresa-produtos", id],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, slug, views_count, is_active, moderation_status")
        .eq("company_id", id)
        .is("deleted_at", null)
        .order("views_count", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const serieQ = useQuery({
    queryKey: ["admin-empresa-serie", id, dias],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_company_view_series", {
        _company_id: id,
        _days: dias,
      });
      if (error) throw error;
      return (data ?? []) as { day: string; views: number }[];
    },
  });

  const periodoQ = useQuery({
    queryKey: ["admin-empresa-produtos-periodo", id, dias],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_company_product_views", {
        _company_id: id,
        _days: dias,
      });
      if (error) throw error;
      return (data ?? []) as {
        product_id: string;
        name: string;
        slug: string | null;
        total_views: number;
      }[];
    },
  });

  if (checando) {
    return <div className="mx-auto h-64 max-w-6xl animate-pulse rounded-lg bg-muted" />;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-semibold">Acesso restrito</h1>
            <p className="text-sm text-muted-foreground">
              Esta área é exclusiva para administradores do portal.
            </p>
            <Button variant="outline" asChild>
              <Link to="/painel">Voltar ao painel</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Falha de consulta não vira "empresa sem audiência".
  if (empresaQ.isError) throw empresaQ.error;
  if (serieQ.isError) throw serieQ.error;

  const empresa = empresaQ.data;
  if (!empresaQ.isLoading && !empresa) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/painel/admin/empresas">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Empresas
          </Link>
        </Button>
        <Card>
          <CardContent className="space-y-2 p-8 text-center">
            <h1 className="text-lg font-semibold">Empresa não encontrada</h1>
            <p className="text-sm text-muted-foreground">
              O identificador da URL não corresponde a nenhuma empresa.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const serie = (serieQ.data ?? []).map((d) => ({ date: d.day, views: Number(d.views) }));
  const visualizacoesPeriodo = serie.reduce((soma, d) => soma + d.views, 0);
  const acumulado = (produtosQ.data ?? []).reduce((soma, p) => soma + (p.views_count ?? 0), 0);

  const viewsNoPeriodo = new Map(
    (periodoQ.data ?? []).map((p) => [p.product_id, Number(p.total_views)]),
  );
  const produtos = (produtosQ.data ?? [])
    .map((p) => ({ ...p, noPeriodo: viewsNoPeriodo.get(p.id) ?? 0 }))
    .sort(
      (a, b) =>
        b.noPeriodo - a.noPeriodo || b.views_count - a.views_count || a.name.localeCompare(b.name),
    );

  const status = STATUS_LABEL[empresa?.status ?? ""] ?? {
    label: empresa?.status ?? "—",
    variant: "outline" as const,
  };
  const local = [empresa?.city, empresa?.state].filter(Boolean).join(" / ");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/painel/admin/empresas">
          <ChevronLeft className="mr-1 h-4 w-4" />
          Empresas
        </Link>
      </Button>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">
            {empresa?.name}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>/{empresa?.slug}</span>
            {local && <span>{local}</span>}
            {empresa?.email && <span>{empresa.email}</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={status.variant}>{status.label}</Badge>
          {empresa?.slug && (
            <Button variant="outline" size="sm" asChild>
              <Link to="/empresa/$slug" params={{ slug: empresa.slug }} target="_blank">
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                Ver vitrine
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Visualizações em {PERIODOS[dias]}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {visualizacoesPeriodo.toLocaleString("pt-BR")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Visualizações no total (todos os produtos)
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {acumulado.toLocaleString("pt-BR")}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Audiência por dia
          </CardTitle>
          <Select value={String(dias)} onValueChange={(v) => setDias(Number(v) as Periodo)}>
            <SelectTrigger className="h-8 w-32 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODOS_LISTA.map((p) => (
                <SelectItem key={p} value={String(p)}>
                  {PERIODOS[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        {/* A janela escolhida só cobre o que `product_views` guardou. */}
        {avisoHistorico && (
          <p className="-mt-2 px-6 text-right text-xs text-muted-foreground">{avisoHistorico}</p>
        )}
        <CardContent>
          <ChartContainer
            config={{ views: { label: "Visualizações", color: "hsl(var(--primary))" } }}
            className="h-64 w-full"
          >
            <ResponsiveContainer>
              <AreaChart data={serie} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="empViews" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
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
                  fill="url(#empViews)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <BarChart3 className="h-4 w-4" />
            Audiência por produto
          </CardTitle>
        </CardHeader>
        <CardContent>
          {produtos.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Package className="h-4 w-4" />
              Esta empresa não tem produtos cadastrados.
            </p>
          ) : (
            <div className="divide-y">
              {produtos.map((p) => (
                <Link
                  key={p.id}
                  to="/produto/$id"
                  params={{ id: p.id }}
                  className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-muted/60"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate">{p.name}</span>
                    {!p.is_active && <Badge variant="outline">inativo</Badge>}
                    {p.moderation_status !== "approved" && (
                      <Badge variant="secondary">{p.moderation_status}</Badge>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-4 tabular-nums">
                    <span className="text-xs text-muted-foreground">
                      {p.noPeriodo.toLocaleString("pt-BR")} em {PERIODOS[dias]}
                    </span>
                    <Badge variant="secondary">
                      {p.views_count.toLocaleString("pt-BR")} no total
                    </Badge>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
