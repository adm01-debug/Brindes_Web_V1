import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useAudienciaHistorico, avisoDeInicioDoHistorico } from "@/hooks/use-audiencia-historico";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getSignedUrlCached, formatBRL } from "@/lib/portal";
import { pgErrorMessage } from "@/lib/pg-errors";
import { useMyCompanyId } from "@/hooks/use-my-company";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Package,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  RotateCcw,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BarChart3,
} from "lucide-react";

// E164: acima de 1.000 linhas a API cortava "Meus produtos" sem erro.
const PRODUTOS_POR_PAGINA = 50;

function PaginacaoDosProdutos({
  total,
  page,
  aoMudar,
}: {
  total: number;
  page: number;
  aoMudar: (p: number) => void;
}) {
  const totalPaginas = Math.max(1, Math.ceil(total / PRODUTOS_POR_PAGINA));
  if (totalPaginas <= 1) return null;
  return (
    <nav aria-label="Paginação de produtos" className="mt-6 flex items-center justify-center gap-3">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => aoMudar(page - 1)}>
        Anterior
      </Button>
      <span className="text-sm text-muted-foreground">
        Página {page} de {totalPaginas}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPaginas}
        onClick={() => aoMudar(page + 1)}
      >
        Próxima
      </Button>
    </nav>
  );
}

export const Route = createFileRoute("/_authenticated/painel/produtos/")({
  component: ProductsPage,
});

function ProductsPage() {
  const qc = useQueryClient();
  const { companyId } = useMyCompanyId();
  // E127: a exclusão é reversível — o produto vai para "Excluídos" e volta com
  // fotos e preços. Sem esta aba, desfazer um engano exigia pedir ao suporte,
  // porque a lista só mostrava `deleted_at IS NULL`.
  const [mostrarExcluidos, setMostrarExcluidos] = useState(false);
  const [page, setPage] = useState(1);
  // Alternar entre "Meus produtos" e "Excluídos" volta à página 1: a página 3
  // de um recorte não tem por que ser a página 3 do outro.
  const [abaAnterior, setAbaAnterior] = useState(mostrarExcluidos);
  if (abaAnterior !== mostrarExcluidos) {
    setAbaAnterior(mostrarExcluidos);
    setPage(1);
  }
  const {
    data: pagina,
    isLoading,
    isError: productsErro,
    error: productsError,
  } = useQuery({
    queryKey: ["my-products", companyId, mostrarExcluidos, page],
    enabled: !!companyId,
    placeholderData: (anterior) => anterior,
    queryFn: async () => {
      const de = (page - 1) * PRODUTOS_POR_PAGINA;
      // O recorte da aba roda no servidor (E164): cada página traz 50 linhas do
      // recorte certo e o count exato do total. Excluídos primeiro pelos mais
      // recentemente removidos; ativos, pelos mais recentes.
      const base = supabase
        .from("products")
        .select(
          "id, name, price, price_on_request, is_active, views_count, moderation_status, moderation_reason, deleted_at, product_images(url, sort_order)",
          { count: "exact" },
        )
        // Escopo explícito por empresa. Sem ele, a tela confiava só na RLS — e
        // a RLS deixa o ADMIN ver os produtos de todas as empresas, então uma
        // tela chamada "Meus produtos" listava o catálogo inteiro do portal,
        // com os botões de ativar/desativar e excluir agindo sobre produto de
        // terceiro.
        .eq("company_id", companyId!);
      // O recorte da aba é feito na tela (E127): a consulta traz a página em
      // ordem de criação e o filtro de `deleted_at` separa ativos e excluídos.
      // O count é o da página recortada: para a aba Excluídos a contagem exata
      // vem de `totalExcluidos` (query própria, `head: true`).
      const { data, error, count } = await base
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(de, de + PRODUTOS_POR_PAGINA - 1);
      if (error) throw error;
      const linhas = (data ?? []).filter((p) =>
        mostrarExcluidos ? p.deleted_at !== null : p.deleted_at === null,
      );
      return { linhas, total: mostrarExcluidos ? linhas.length : (count ?? 0) };
    },
  });
  const products = useMemo(() => pagina?.linhas ?? [], [pagina]);
  const totalAba = pagina?.total ?? 0;
  // A aba "Excluídos" é uma leitura própria no servidor: os itens desta página
  // são os produtos excluídos (o contrato da tela E127 lê `excluidos.length`).
  const excluidos = useMemo(() => products.filter((p) => p.deleted_at !== null), [products]);
  // Contagem da aba "Excluídos" para a pílula, inclusive quando outra aba está
  // aberta — vem contada no servidor, sem baixar as linhas.
  const { data: totalExcluidos = 0 } = useQuery({
    queryKey: ["my-products-deleted-count", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId!)
        .not("deleted_at", "is", null);
      if (error) throw error;
      return count ?? 0;
    },
  });
  const visiveis = products;

  const [periodo, setPeriodo] = useState<30 | 90 | 365>(30);
  const { data: inicioHistorico } = useAudienciaHistorico();
  const avisoHistorico = avisoDeInicioDoHistorico(periodo, inicioHistorico);

  /**
   * Audiência da janela escolhida, por produto.
   *
   * `views_count` é soma de toda a vida do produto: com ele, o vendedor não
   * distingue quem foi campeão no ano passado de quem está subindo agora.
   * A RPC resolve a empresa por `companies.owner_id = auth.uid()` — o id da
   * empresa não vem do cliente, senão qualquer login leria audiência alheia.
   */
  const { data: viewsPorProduto, isError: viewsPeriodoErro } = useQuery({
    queryKey: ["my-company-product-views", companyId, periodo],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_company_product_views", {
        _days: periodo,
      });
      if (error) throw error;
      const mapa = new Map<string, number>();
      for (const linha of (data ?? []) as { product_id: string; total_views: number }[]) {
        mapa.set(linha.product_id, Number(linha.total_views));
      }
      return mapa;
    },
  });

  const toggleActive = async (id: string, is_active: boolean) => {
    const { error } = await supabase
      .from("products")
      .update({ is_active: !is_active })
      .eq("id", id)
      .eq("company_id", companyId!)
      .select("id");
    if (error) toast.error(pgErrorMessage(error));
    else {
      toast.success(!is_active ? "Produto ativado" : "Produto desativado");
      void qc.invalidateQueries({ queryKey: ["my-products"] });
    }
  };

  const softDelete = async (id: string) => {
    // `.select("id")` separa "gravou" de "a RLS filtrou a linha": sem ele a
    // tela dizia "removido" mesmo quando o banco não mexia em nada.
    const { data, error } = await supabase
      .from("products")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("company_id", companyId!)
      .select("id");
    if (error) toast.error(pgErrorMessage(error));
    else if (!data || data.length === 0)
      toast.error("Remoção não aplicada: produto não encontrado");
    else {
      toast.success("Produto movido para Excluídos");
      void qc.invalidateQueries({ queryKey: ["my-products"] });
    }
  };

  const restaurar = async (id: string) => {
    const { data, error } = await supabase
      .from("products")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("company_id", companyId!)
      .select("id");
    if (error) toast.error(pgErrorMessage(error));
    else if (!data || data.length === 0)
      toast.error("Restauração não aplicada: produto não encontrado");
    else {
      toast.success("Produto restaurado, com as fotos e os preços");
      void qc.invalidateQueries({ queryKey: ["my-products"] });
    }
  };

  // Sem isto, queda de banco exibia "0 produto(s)" e a lista vazia — o
  // vendedor conclui que perdeu o catálogo em vez de ver o erro.
  if (productsErro) throw productsError;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Meus produtos</h1>
          <p className="mt-1 text-muted-foreground">
            {mostrarExcluidos ? `${excluidos.length} excluído(s)` : `${totalAba} produto(s)`}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={mostrarExcluidos ? "ghost" : "secondary"}
              onClick={() => setMostrarExcluidos(false)}
            >
              Meus produtos
            </Button>
            <Button
              size="sm"
              variant={mostrarExcluidos ? "secondary" : "ghost"}
              onClick={() => setMostrarExcluidos(true)}
              disabled={totalExcluidos === 0 && !mostrarExcluidos}
              title={
                totalExcluidos === 0
                  ? "Nenhum produto excluído"
                  : "Produtos removidos que podem voltar ao catálogo"
              }
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Excluídos ({totalExcluidos})
            </Button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Audiência por produto:</span>
            <Select
              value={String(periodo)}
              onValueChange={(v) => setPeriodo(Number(v) as 30 | 90 | 365)}
            >
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">Últimos 30 dias</SelectItem>
                <SelectItem value="90">Últimos 90 dias</SelectItem>
                <SelectItem value="365">Últimos 12 meses</SelectItem>
              </SelectContent>
            </Select>
            {/* A janela de 12 meses só cobre o que `product_views` guardou:
                sem o aviso, o vendedor lê o número como "o ano inteiro". */}
            {avisoHistorico && (
              <span className="text-xs text-muted-foreground">{avisoHistorico}</span>
            )}
          </div>
        </div>
        <Button asChild>
          <Link to="/painel/produtos/novo">
            <Plus className="mr-2 h-4 w-4" />
            Novo produto
          </Link>
        </Button>
      </div>

      {(() => {
        const rejected = products?.filter((p) => p.moderation_status === "rejected") ?? [];
        const pending = products?.filter((p) => p.moderation_status === "pending") ?? [];
        return (
          <>
            {rejected.length > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>{rejected.length} produto(s) rejeitado(s) pela moderação</AlertTitle>
                <AlertDescription>
                  Ajuste os itens sinalizados abaixo e salve novamente para reenviar à análise.
                </AlertDescription>
              </Alert>
            )}
            {pending.length > 0 && (
              <Alert>
                <Clock className="h-4 w-4" />
                <AlertTitle>{pending.length} produto(s) em análise</AlertTitle>
                <AlertDescription>
                  Novos produtos ficam visíveis no portal público após aprovação da equipe.
                </AlertDescription>
              </Alert>
            )}
          </>
        );
      })()}

      {isLoading && <div className="h-40 animate-pulse rounded-lg bg-card" />}

      {!isLoading && pagina && visiveis.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center py-16 text-center">
            <Package className="h-10 w-10 text-muted-foreground" />
            {mostrarExcluidos ? (
              <>
                <h3 className="mt-3 font-semibold">Nenhum produto excluído</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Produtos removidos ficam aqui e podem voltar ao catálogo.
                </p>
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={() => setMostrarExcluidos(false)}
                >
                  Voltar para meus produtos
                </Button>
              </>
            ) : (
              <>
                <h3 className="mt-3 font-semibold">Nenhum produto ainda</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Comece cadastrando seu primeiro produto.
                </p>
                <Button className="mt-4" asChild>
                  <Link to="/painel/produtos/novo">
                    <Plus className="mr-2 h-4 w-4" />
                    Cadastrar produto
                  </Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {visiveis.map((p) => (
          <ProductRow
            key={p.id}
            product={p}
            viewsNoPeriodo={viewsPeriodoErro ? null : (viewsPorProduto?.get(p.id) ?? 0)}
            onToggle={toggleActive}
            onDelete={softDelete}
            onRestore={restaurar}
          />
        ))}
      </div>

      <PaginacaoDosProdutos
        total={mostrarExcluidos ? totalExcluidos : totalAba}
        page={page}
        aoMudar={setPage}
      />
    </div>
  );
}

type ProductRowData = {
  id: string;
  name: string;
  price: number | null;
  price_on_request: boolean;
  is_active: boolean;
  views_count: number;
  moderation_status: "pending" | "approved" | "rejected";
  moderation_reason: string | null;
  deleted_at: string | null;
  product_images: { url: string; sort_order: number }[] | null;
};

function ModerationBadge({ status }: { status: ProductRowData["moderation_status"] }) {
  if (status === "approved")
    return (
      <Badge variant="default" className="gap-1">
        <CheckCircle2 className="h-3 w-3" />
        Aprovado
      </Badge>
    );
  if (status === "pending")
    return (
      <Badge variant="secondary" className="gap-1">
        <Clock className="h-3 w-3" />
        Em análise
      </Badge>
    );
  return (
    <Badge variant="destructive" className="gap-1">
      <XCircle className="h-3 w-3" />
      Rejeitado
    </Badge>
  );
}

function ProductRow({
  product,
  viewsNoPeriodo,
  onToggle,
  onDelete,
  onRestore,
}: {
  product: ProductRowData;
  viewsNoPeriodo: number | null;
  onToggle: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
  onRestore: (id: string) => void;
}) {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const rawUrl = product.product_images?.sort((a, b) => a.sort_order - b.sort_order)[0]?.url;

  useEffect(() => {
    if (rawUrl) void getSignedUrlCached("product-images", rawUrl).then(setImgUrl);
  }, [rawUrl]);

  const priceLabel =
    product.price_on_request || product.price == null
      ? "Sob consulta"
      : formatBRL(Number(product.price));

  const rejected = product.moderation_status === "rejected";
  const excluido = product.deleted_at !== null;

  return (
    <Card className={rejected ? "border-destructive/40" : undefined}>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
            {imgUrl ? (
              <img
                loading="lazy"
                decoding="async"
                src={imgUrl}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <Package className="h-6 w-6" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-semibold">{product.name}</h3>
              <ModerationBadge status={product.moderation_status} />
              {excluido && (
                <Badge variant="secondary" className="gap-1">
                  <RotateCcw className="h-3 w-3" />
                  Excluído
                </Badge>
              )}
              {product.is_active ? (
                <Badge variant="outline" className="gap-1">
                  <Eye className="h-3 w-3" />
                  Ativo
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1">
                  <EyeOff className="h-3 w-3" />
                  Inativo
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{priceLabel}</p>
            {/* `views_count` já era buscado e tipado desde antes, mas nunca
                aparecia na tela: o vendedor não tinha como saber qual produto
                recebe visita. É acumulado por produto (soma histórica, não
                recorte de período), então o rótulo diz "no total". */}
            <p className="mt-1 text-xs text-muted-foreground">
              <BarChart3 className="mr-1 inline h-3 w-3 align-[-2px]" />
              {product.views_count === 1
                ? "1 visualização no total"
                : `${product.views_count.toLocaleString("pt-BR")} visualizações no total`}
              {" · "}
              {viewsNoPeriodo === null
                ? "audiência indisponível"
                : viewsNoPeriodo === 0
                  ? "sem visita no período"
                  : viewsNoPeriodo === 1
                    ? "1 no período"
                    : `${viewsNoPeriodo.toLocaleString("pt-BR")} no período`}
            </p>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <Switch
              checked={product.is_active}
              onCheckedChange={() => onToggle(product.id, product.is_active)}
            />
          </div>
          {excluido ? (
            <Button variant="outline" size="sm" onClick={() => onRestore(product.id)}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Restaurar
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="icon" asChild>
                <Link to="/painel/produtos/$id/editar" params={{ id: product.id }}>
                  <Pencil className="h-4 w-4" />
                </Link>
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remover produto?</AlertDialogTitle>
                    <AlertDialogDescription>
                      O produto sai do portal e vai para a aba Excluídos, com as fotos e os preços
                      guardados. Você pode restaurá-lo a qualquer momento.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={() => onDelete(product.id)}>
                      Mover para Excluídos
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
        </div>

        {rejected && product.moderation_reason && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Rejeitado pela moderação</AlertTitle>
            <AlertDescription className="mt-1 space-y-2">
              <p>{product.moderation_reason}</p>
              <Button size="sm" variant="outline" asChild>
                <Link to="/painel/produtos/$id/editar" params={{ id: product.id }}>
                  Corrigir e reenviar
                </Link>
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
