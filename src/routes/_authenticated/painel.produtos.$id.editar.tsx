import { useState } from "react";
import { useAudienciaHistorico, avisoDeInicioDoHistorico } from "@/hooks/use-audiencia-historico";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ProductForm } from "@/components/product-form";
import type { ProductInput } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Eye } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/painel/produtos/$id/editar")({
  component: EditProductPage,
});

function EditProductPage() {
  const { id } = Route.useParams();
  const {
    data: product,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["edit-product", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [periodo, setPeriodo] = useState<30 | 90 | 365>(30);
  const { data: inicioHistorico } = useAudienciaHistorico();
  const avisoHistorico = avisoDeInicioDoHistorico(periodo, inicioHistorico);

  /**
   * Audiência do produto na janela escolhida.
   *
   * `products.views_count` é acumulado desde o cadastro: sozinho ele diz que o
   * produto é popular, não que ele é popular agora. Quem está editando o
   * produto decide preço, foto e descrição — sem a janela, decide no escuro.
   *
   * RPC da empresa inteira (LIMIT 100) filtrada aqui pelo produto da rota: não
   * existe RPC por produto, e uma nova exigiria DDL em produção.
   */
  const { data: viewsNoPeriodo, isError: viewsIndisponivel } = useQuery({
    queryKey: ["edit-product-views", id, periodo],
    enabled: !!product,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_company_product_views", {
        _days: periodo,
      });
      if (error) throw error;
      const linha = (data ?? []).find((r) => r.product_id === id);
      return linha ? Number(linha.total_views) : 0;
    },
  });

  if (isLoading) return <div className="h-64 animate-pulse rounded-lg bg-card" />;
  // Falha de rede não é 404. Antes as duas viravam `notFound()`, então uma queda
  // do banco era apresentada ao visitante (e ao crawler) como "esta página não
  // existe" — e o buscador remove do índice o que responde 404. O erro vai para
  // o boundary, que mostra "não carregou" com botão de tentar de novo.
  if (isError) throw error;
  if (!product) throw notFound();

  const initial: Partial<ProductInput> = {
    ...product,
    price: product.price != null ? Number(product.price) : null,
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Button variant="ghost" size="sm" asChild className="mb-4">
        <Link to="/painel/produtos">
          <ChevronLeft className="mr-1 h-4 w-4" />
          Voltar
        </Link>
      </Button>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Editar produto</h1>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3">
        <Eye className="h-4 w-4 text-muted-foreground" aria-hidden />
        <p className="text-sm">
          <span className="text-2xl font-bold tabular-nums">
            {viewsIndisponivel ? "—" : (viewsNoPeriodo ?? 0).toLocaleString("pt-BR")}
          </span>{" "}
          <span className="text-muted-foreground">
            {viewsIndisponivel
              ? "audiência indisponível"
              : (viewsNoPeriodo ?? 0) === 1
                ? "visualização no período"
                : "visualizações no período"}
          </span>
          {" · "}
          <span className="text-muted-foreground">
            {product.views_count === 1
              ? "1 no total"
              : `${(product.views_count ?? 0).toLocaleString("pt-BR")} no total`}
          </span>
        </p>
        <div className="ml-auto">
          <Select
            value={String(periodo)}
            onValueChange={(v) => setPeriodo(Number(v) as 30 | 90 | 365)}
          >
            <SelectTrigger className="h-8 w-36 text-xs" aria-label="Período da audiência">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">30 dias</SelectItem>
              <SelectItem value="90">90 dias</SelectItem>
              <SelectItem value="365">12 meses</SelectItem>
            </SelectContent>
          </Select>
          {/* A janela de 12 meses só cobre o que `product_views` guardou. */}
          {avisoHistorico && (
            <p className="mt-1 text-right text-xs text-muted-foreground">{avisoHistorico}</p>
          )}
        </div>
      </div>
      <div className="mt-6">
        <ProductForm
          companyId={product.company_id}
          productId={product.id}
          initial={initial}
          moderationStatus={product.moderation_status}
        />
      </div>
    </div>
  );
}
