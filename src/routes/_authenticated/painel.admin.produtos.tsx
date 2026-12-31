import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useAudienciaHistorico, avisoDeInicioDoHistorico } from "@/hooks/use-audiencia-historico";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { getSignedUrlCached, formatBRL } from "@/lib/portal";
import { pgErrorMessage } from "@/lib/pg-errors";
import { reindexProductEmbeddings } from "@/lib/vector-search.functions";
import { ModerationPreviewDialog } from "@/components/moderation-preview-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Package,
  ExternalLink,
  ShieldAlert,
  EyeOff,
  Eye,
  RefreshCw,
  BarChart3,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/painel/admin/produtos")({
  component: AdminProdutosPage,
});

type ModStatus = "pending" | "approved" | "rejected";

const STATUS_META: Record<
  ModStatus,
  { label: string; variant: "default" | "secondary" | "destructive"; icon: React.ElementType }
> = {
  pending: { label: "Pendente", variant: "secondary", icon: Clock },
  approved: { label: "Aprovado", variant: "default", icon: CheckCircle2 },
  rejected: { label: "Rejeitado", variant: "destructive", icon: XCircle },
};

type ProductRow = {
  id: string;
  name: string;
  slug: string;
  price: number | null;
  price_on_request: boolean;
  is_active: boolean;
  moderation_status: ModStatus;
  moderation_reason: string | null;
  created_at: string;
  views_count: number;
  company: { name: string; slug: string; status: string } | null;
  cover: { url: string; is_primary?: boolean; sort_order?: number } | null;
};

function AdminProdutosPage() {
  const { data: isAdmin, isLoading: checkingAdmin } = useIsAdmin();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ModStatus | "all">("pending");
  const [search, setSearch] = useState("");
  const [rejectTarget, setRejectTarget] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<{ id: string; name: string } | null>(null);

  const {
    data: products,
    isLoading,
    isError: productsErro,
    error: productsError,
  } = useQuery({
    queryKey: ["admin-products", statusFilter],
    enabled: !!isAdmin,
    queryFn: async () => {
      let q = supabase
        .from("products")
        .select(
          "id, name, slug, price, price_on_request, is_active, moderation_status, moderation_reason, created_at, views_count, company:companies!inner(name, slug, status), cover:product_images(url, is_primary, sort_order)",
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200);
      if (statusFilter !== "all") q = q.eq("moderation_status", statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []).map((p) => ({
        ...p,
        // `is_primary` primeiro, depois `sort_order`: sem ordenar, o embed
        // devolve uma imagem ARBITRÁRIA e o admin vê uma capa diferente da que
        // o comprador verá na vitrine.
        cover: Array.isArray(p.cover)
          ? ([...p.cover].sort(
              (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order,
            )[0] ?? null)
          : p.cover,
      })) as ProductRow[];
    },
  });

  /**
   * Produtos mais vistos NO PERÍODO, agregados e ordenados no banco.
   *
   * A primeira versão desta lista ordenava por `products.views_count`, que é
   * acumulado desde o cadastro: quem foi campeão de audiência em janeiro
   * continuava no topo em dezembro sem uma visita no mês, e o admin lia a lista
   * como "o que o público procura hoje". Audiência com janela de tempo só pode
   * sair de `product_views`, que tem data — daí a RPC.
   *
   * Ordenar no navegador exigiria baixar o catálogo inteiro: a tabela de
   * moderação corta em 200 produtos, e "mais vistos" calculado sobre ela seria
   * "mais vistos entre os 200 primeiros", errado sem avisar.
   */
  const [rankDias, setRankDias] = useState<30 | 90 | 365>(30);
  const { data: inicioHistorico } = useAudienciaHistorico();
  const avisoHistorico = avisoDeInicioDoHistorico(rankDias, inicioHistorico);
  const {
    data: topViews,
    isError: topViewsErro,
    isLoading: topViewsLoading,
  } = useQuery({
    queryKey: ["admin-products-top-views", rankDias],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_admin_top_product_views", {
        _days: rankDias,
        _limit: 10,
      });
      if (error) throw error;
      return (data ?? []) as {
        product_id: string;
        name: string;
        slug: string | null;
        company_name: string | null;
        total_views: number;
      }[];
    },
  });

  const reindexFn = useServerFn(reindexProductEmbeddings);

  /**
   * Reindexação manual da busca vetorial. Sem ela, produto editado só entra na
   * busca quando o cron com `EMBEDDINGS_HOOK_SECRET` rodar — e enquanto essa
   * variável não estiver no host, nunca.
   */
  const reindexMutation = useMutation({
    mutationFn: () => reindexFn({ data: {} }),
    onSuccess: (result) => {
      toast.success(
        result.indexed === 0
          ? `Busca já estava em dia — ${result.skipped} produtos inalterados.`
          : `Busca reindexada: ${result.indexed} produtos, ${result.skipped} inalterados.`,
      );
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível reindexar a busca.")),
  });

  const mutation = useMutation({
    mutationFn: async ({
      id,
      status,
      reason,
      is_active,
    }: {
      id: string;
      status?: ModStatus;
      reason?: string | null;
      is_active?: boolean;
    }) => {
      const { data: userRes } = await supabase.auth.getUser();
      const updates: {
        moderation_status?: ModStatus;
        moderation_reason?: string | null;
        moderated_at?: string;
        moderated_by?: string | null;
        is_active?: boolean;
      } = {};
      if (status) {
        updates.moderation_status = status;
        updates.moderation_reason = reason ?? null;
        updates.moderated_at = new Date().toISOString();
        updates.moderated_by = userRes.user?.id ?? null;
      }
      if (typeof is_active === "boolean") updates.is_active = is_active;
      const { error } = await supabase.from("products").update(updates).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Produto atualizado.");
      void qc.invalidateQueries({ queryKey: ["admin-products"] });
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível atualizar.")),
  });

  if (checkingAdmin) {
    return <div className="mx-auto max-w-6xl h-64 animate-pulse rounded-lg bg-muted" />;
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

  // Fila vazia por falha de consulta não pode passar por "nada para moderar".
  if (productsErro) throw productsError;

  const term = search.trim().toLowerCase();
  const filtered = (products ?? []).filter(
    (p) =>
      !term ||
      p.name.toLowerCase().includes(term) ||
      (p.company?.name ?? "").toLowerCase().includes(term),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Moderação de produtos</h1>
        <p className="mt-1 text-muted-foreground">
          Aprove ou rejeite produtos e controle a visibilidade pública.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por produto ou empresa"
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as ModStatus | "all")}>
          <SelectTrigger className="sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="approved">Aprovados</SelectItem>
            <SelectItem value="rejected">Rejeitados</SelectItem>
            <SelectItem value="all">Todos</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          onClick={() => reindexMutation.mutate()}
          disabled={reindexMutation.isPending}
          title="Regrava os vetores dos produtos cujo texto mudou desde a última indexação"
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${reindexMutation.isPending ? "animate-spin" : ""}`}
          />
          {reindexMutation.isPending ? "Reindexando..." : "Reindexar busca"}
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-medium">Produtos mais vistos no período</h2>
            <Select
              value={String(rankDias)}
              onValueChange={(v) => setRankDias(Number(v) as 30 | 90 | 365)}
            >
              <SelectTrigger className="ml-auto h-7 w-28 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">30 dias</SelectItem>
                <SelectItem value="90">90 dias</SelectItem>
                <SelectItem value="365">12 meses</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {/* A janela de 12 meses só cobre o que `product_views` guardou. */}
          {avisoHistorico && (
            <p className="mb-2 text-right text-xs text-muted-foreground">{avisoHistorico}</p>
          )}
          {topViewsLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
          {topViewsErro && (
            <p className="text-sm text-destructive">
              Não foi possível carregar o ranking de visualizações.
            </p>
          )}
          {!topViewsLoading && !topViewsErro && (topViews ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhuma visualização registrada no período.
            </p>
          )}
          <ol className="space-y-1">
            {(topViews ?? []).map((p, i) => (
              <li key={p.product_id}>
                <Link
                  to="/produto/$id"
                  params={{ id: p.product_id }}
                  className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-5 text-xs tabular-nums text-muted-foreground">{i + 1}.</span>
                    <span className="truncate">{p.name}</span>
                    {p.company_name && (
                      <span className="hidden truncate text-xs text-muted-foreground sm:inline">
                        {p.company_name}
                      </span>
                    )}
                  </span>
                  <Badge variant="secondary" className="tabular-nums">
                    {Number(p.total_views).toLocaleString("pt-BR")}
                  </Badge>
                </Link>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center text-muted-foreground">
            <Package className="h-8 w-8" />
            <p>Nenhum produto encontrado com esses filtros.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <ProductRowCard
              key={p.id}
              product={p}
              busy={mutation.isPending}
              onApprove={() => mutation.mutate({ id: p.id, status: "approved", reason: null })}
              onReject={() => {
                setRejectTarget({ id: p.id, name: p.name });
                setReason(p.moderation_reason ?? "");
              }}
              onToggleActive={() => mutation.mutate({ id: p.id, is_active: !p.is_active })}
              onPreview={() => setPreview({ id: p.id, name: p.name })}
            />
          ))}
        </div>
      )}

      <Dialog
        open={!!rejectTarget}
        onOpenChange={(o) => {
          if (!o) {
            setRejectTarget(null);
            setReason("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeitar “{rejectTarget?.name}”</DialogTitle>
            <DialogDescription>
              O produto ficará invisível no portal público. Informe o motivo — a empresa poderá
              vê-lo no painel.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reason">Motivo da rejeição</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex.: fotos de baixa qualidade, descrição incompleta, produto fora do escopo do portal."
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectTarget(null);
                setReason("");
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={!reason.trim() || mutation.isPending}
              onClick={() => {
                if (!rejectTarget) return;
                mutation.mutate({
                  id: rejectTarget.id,
                  status: "rejected",
                  reason: reason.trim(),
                });
                setRejectTarget(null);
                setReason("");
              }}
            >
              Rejeitar produto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ModerationPreviewDialog
        productId={preview?.id ?? null}
        productName={preview?.name ?? ""}
        onOpenChange={(open) => !open && setPreview(null)}
      />
    </div>
  );
}

function ProductRowCard({
  product,
  busy,
  onApprove,
  onReject,
  onToggleActive,
  onPreview,
}: {
  product: ProductRow;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onToggleActive: () => void;
  onPreview: () => void;
}) {
  const [thumb, setThumb] = useState<string | null>(null);
  useEffect(() => {
    if (product.cover?.url) {
      void getSignedUrlCached("product-images", product.cover.url).then(setThumb);
    }
  }, [product.cover?.url]);

  const meta = STATUS_META[product.moderation_status];
  const Icon = meta.icon;
  const price = product.price_on_request ? "Sob consulta" : (formatBRL(product.price) ?? "—");
  const companyPending = product.company?.status !== "approved";
  // Mesmo critério da consulta pública (produto.$id.tsx): qualquer desvio aqui
  // vira link quebrado para o admin.
  const publiclyVisible =
    product.moderation_status === "approved" && product.is_active && !companyPending;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
          {thumb ? (
            <img
              loading="lazy"
              decoding="async"
              src={thumb}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <Package className="h-8 w-8 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-semibold">{product.name}</h3>
            <Badge variant={meta.variant} className="gap-1">
              <Icon className="h-3 w-3" />
              {meta.label}
            </Badge>
            {!product.is_active && (
              <Badge variant="outline" className="gap-1">
                <EyeOff className="h-3 w-3" /> Inativo
              </Badge>
            )}
            {companyPending && (
              <Badge variant="outline" className="gap-1">
                Empresa: {product.company?.status}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {product.company?.name} · {price} ·{" "}
            {product.views_count === 1
              ? "1 visualização no total"
              : `${product.views_count.toLocaleString("pt-BR")} visualizações no total`}{" "}
            · Cadastro: {new Date(product.created_at).toLocaleDateString("pt-BR")}
          </p>
          {product.moderation_status === "rejected" && product.moderation_reason && (
            <p className="mt-2 rounded-md bg-destructive/10 p-2 text-xs text-destructive">
              Motivo: {product.moderation_reason}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Pré-visualização sempre disponível: a fila abre em `pending`, e
              `/produto/$id` filtra `approved` — o link público caía em 404
              justamente na tela onde a moderação acontece. */}
          <Button variant="outline" size="sm" onClick={onPreview}>
            <Eye className="mr-1 h-3.5 w-3.5" />
            Pré-visualizar
          </Button>
          {publiclyVisible && (
            <Button variant="outline" size="sm" asChild>
              <Link to="/produto/$id" params={{ id: product.id }} target="_blank">
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                Ver no site
              </Link>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onToggleActive} disabled={busy}>
            {product.is_active ? (
              <>
                <EyeOff className="mr-1 h-3.5 w-3.5" /> Desativar
              </>
            ) : (
              <>
                <Eye className="mr-1 h-3.5 w-3.5" /> Ativar
              </>
            )}
          </Button>
          {product.moderation_status !== "approved" && (
            <Button size="sm" onClick={onApprove} disabled={busy}>
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
              Aprovar
            </Button>
          )}
          {product.moderation_status !== "rejected" && (
            <Button variant="destructive" size="sm" onClick={onReject} disabled={busy}>
              <XCircle className="mr-1 h-3.5 w-3.5" />
              Rejeitar
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
