import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { slugify, formatBRL, deleteFile, mediaUrl, uploadFile } from "@/lib/portal";
import { pgErrorMessage } from "@/lib/pg-errors";
import { chavesImpactadasPorKit } from "@/lib/kit-admin-cache";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  EyeOff,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

/**
 * Administração dos kits temáticos.
 *
 * Por que esta tela existe: `kits` e `kit_items` estão no banco desde a
 * migration dos kits, com as policies "Admins manage kits" / "Admins manage kit
 * items", e a vitrine pública (`/kits` e `/kit/<slug>`) já lê as duas. O seed
 * criou 4 kits VAZIOS com o comentário "kits vazios que admin pode popular
 * depois" — e o "depois" nunca veio, porque nunca houve tela. O resultado é que
 * toda página de kit abria sem produto nenhum.
 *
 * `kit_items` nunca era escrita por lugar algum do app. Esta tela fecha isso.
 */
export const Route = createFileRoute("/_authenticated/painel/admin/kits")({
  component: AdminKitsPage,
});

type Kit = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  cover_url: string | null;
  is_active: boolean;
  sort_order: number;
  kit_items: { count: number }[];
};

type KitItem = {
  id: string;
  suggested_quantity: number | null;
  sort_order: number;
  product: {
    id: string;
    name: string;
    price: number | null;
    price_on_request: boolean;
    company: { name: string } | null;
  } | null;
};

type ProductOption = {
  id: string;
  name: string;
  price: number | null;
  price_on_request: boolean;
  company: { name: string } | null;
};

type KitForm = {
  id?: string;
  name: string;
  tagline: string;
  description: string;
  sort_order: string;
  is_active: boolean;
  cover_url: string | null;
  /** Capa que já estava salva — é apagada do storage quando é substituída. */
  capa_original: string | null;
};

const FORM_VAZIO: KitForm = {
  name: "",
  tagline: "",
  description: "",
  sort_order: "0",
  is_active: true,
  cover_url: null,
  capa_original: null,
};

function AdminKitsPage() {
  const { data: isAdmin, isLoading: checkingAdmin } = useIsAdmin();
  const qc = useQueryClient();

  const [form, setForm] = useState<KitForm | null>(null);
  const [kitAberto, setKitAberto] = useState<Kit | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState<Kit | null>(null);
  const [enviandoCapa, setEnviandoCapa] = useState(false);
  const [busca, setBusca] = useState("");
  const [buscaEsperada, setBuscaEsperada] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setBuscaEsperada(busca.trim()), 250);
    return () => clearTimeout(id);
  }, [busca]);

  /** Invalida também os caches públicos, senão a vitrine fica desatualizada. */
  const invalidarTudo = (kitSlug?: string) => {
    for (const queryKey of chavesImpactadasPorKit(kitSlug)) {
      void qc.invalidateQueries({ queryKey });
    }
  };

  const {
    data: kits,
    isLoading,
    isError: kitsErro,
    error: kitsError,
  } = useQuery({
    queryKey: ["admin-kits"],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("kits")
        .select(
          "id, slug, name, tagline, description, cover_url, is_active, sort_order, kit_items(count)",
        )
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return (data ?? []) as unknown as Kit[];
    },
  });

  const {
    data: itens,
    isError: itensErro,
    error: itensError,
  } = useQuery({
    queryKey: ["admin-kit-items", kitAberto?.id],
    enabled: !!kitAberto?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("kit_items")
        .select(
          "id, suggested_quantity, sort_order, product:products(id, name, price, price_on_request, company:companies(name))",
        )
        .eq("kit_id", kitAberto!.id)
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as unknown as KitItem[];
    },
  });

  const {
    data: opcoes,
    isError: opcoesErro,
    error: opcoesError,
  } = useQuery({
    queryKey: ["admin-kit-product-search", buscaEsperada],
    enabled: !!kitAberto?.id && buscaEsperada.length >= 2,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, price, price_on_request, company:companies!inner(name, status)")
        .ilike("name", `%${buscaEsperada}%`)
        .eq("is_active", true)
        .eq("moderation_status", "approved")
        .is("deleted_at", null)
        .eq("company.status", "approved")
        .limit(10);
      if (error) throw error;
      return (data ?? []) as unknown as ProductOption[];
    },
  });

  const salvarKit = useMutation({
    mutationFn: async (f: KitForm) => {
      const nome = f.name.trim();
      const payload = {
        name: nome,
        slug: slugify(nome),
        tagline: f.tagline.trim() || null,
        description: f.description.trim() || null,
        sort_order: Number(f.sort_order) || 0,
        is_active: f.is_active,
        cover_url: f.cover_url,
      };
      if (!payload.slug) throw new Error("Informe um nome que gere um endereço válido.");

      if (f.id) {
        // O slug NÃO é reenviado na edição: é a URL pública do kit, e trocá-la
        // quebraria links já compartilhados e o que o buscador indexou.
        const { slug: _slug, ...semSlug } = payload;
        void _slug;
        const { error } = await supabase.from("kits").update(semSlug).eq("id", f.id);
        if (error) throw error;
        return;
      }
      const { error } = await supabase.from("kits").insert(payload);
      if (error) throw error;
    },
    onSuccess: (_d, f) => {
      // Só depois do banco aceitar: se o save falhasse, apagar o arquivo
      // deixaria o kit apontando para uma capa inexistente.
      if (f.capa_original && f.capa_original !== f.cover_url) {
        void deleteFile("kit-assets", f.capa_original);
      }
      toast.success(f.id ? "Kit atualizado." : "Kit criado.");
      setForm(null);
      invalidarTudo();
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível salvar o kit.")),
  });

  const alternarAtivo = useMutation({
    mutationFn: async (kit: Kit) => {
      const { error } = await supabase
        .from("kits")
        .update({ is_active: !kit.is_active })
        .eq("id", kit.id);
      if (error) throw error;
    },
    onSuccess: (_d, kit) => {
      toast.success(kit.is_active ? "Kit despublicado." : "Kit publicado.");
      invalidarTudo(kit.slug);
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível alterar o kit.")),
  });

  const excluirKit = useMutation({
    mutationFn: async (kit: Kit) => {
      const { error } = await supabase.from("kits").delete().eq("id", kit.id);
      if (error) throw error;
    },
    onSuccess: (_d, kit) => {
      toast.success("Kit excluído.");
      if (kitAberto?.id === kit.id) setKitAberto(null);
      setConfirmarExclusao(null);
      invalidarTudo(kit.slug);
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível excluir o kit.")),
  });

  const adicionarItem = useMutation({
    mutationFn: async (produtoId: string) => {
      const proximaOrdem =
        (itens?.length ?? 0) > 0 ? Math.max(...itens!.map((i) => i.sort_order)) + 1 : 0;
      const { error } = await supabase.from("kit_items").insert({
        kit_id: kitAberto!.id,
        product_id: produtoId,
        sort_order: proximaOrdem,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setBusca("");
      void qc.invalidateQueries({ queryKey: ["admin-kit-items", kitAberto?.id] });
      invalidarTudo(kitAberto?.slug);
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível adicionar o produto ao kit.")),
  });

  const atualizarItem = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: { suggested_quantity?: number | null; sort_order?: number };
    }) => {
      const { error } = await supabase.from("kit_items").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-kit-items", kitAberto?.id] });
      invalidarTudo(kitAberto?.slug);
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível atualizar o item.")),
  });

  const removerItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("kit_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-kit-items", kitAberto?.id] });
      invalidarTudo(kitAberto?.slug);
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível remover o item.")),
  });

  /** Troca a posição de dois itens, persistindo o sort_order dos dois. */
  const mover = (indice: number, direcao: -1 | 1) => {
    if (!itens) return;
    const destino = indice + direcao;
    if (destino < 0 || destino >= itens.length) return;
    const a = itens[indice];
    const b = itens[destino];
    atualizarItem.mutate({ id: a.id, patch: { sort_order: b.sort_order } });
    atualizarItem.mutate({ id: b.id, patch: { sort_order: a.sort_order } });
  };

  if (checkingAdmin) return <div className="p-6 text-muted-foreground">Carregando…</div>;
  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <ShieldAlert className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm font-medium">Área restrita a administradores.</p>
          <Button asChild variant="outline" size="sm">
            <Link to="/painel">Voltar ao painel</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Lista vazia por falha de consulta não pode passar por "nenhum kit".
  if (kitsErro) throw kitsError;
  if (itensErro) throw itensError;
  if (opcoesErro) throw opcoesError;

  const idsJaNoKit = new Set((itens ?? []).map((i) => i.product?.id).filter(Boolean));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kits temáticos</h1>
          <p className="text-sm text-muted-foreground">
            Combinações curatoriais que o comprador orça de uma vez. Um kit sem produto não aparece
            no sitemap nem faz sentido para quem chega nele.
          </p>
        </div>
        <Button size="sm" onClick={() => setForm({ ...FORM_VAZIO })}>
          <Plus className="mr-2 h-4 w-4" />
          Novo kit
        </Button>
      </header>

      {isLoading && <div className="h-40 animate-pulse rounded-lg bg-card" />}

      {!isLoading && (!kits || kits.length === 0) && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Sparkles className="h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium">Nenhum kit cadastrado.</p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {kits?.map((kit) => {
          const total = Number(kit.kit_items?.[0]?.count ?? 0);
          const aberto = kitAberto?.id === kit.id;
          return (
            <Card key={kit.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {kit.cover_url ? (
                    <img
                      src={mediaUrl("kit-assets", kit.cover_url, 160)!}
                      alt=""
                      width={64}
                      height={40}
                      className="h-10 w-16 shrink-0 rounded border object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded border bg-muted text-muted-foreground">
                      <Sparkles className="h-4 w-4" aria-hidden />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{kit.name}</h2>
                      {kit.is_active ? (
                        <Badge variant="secondary" className="gap-1">
                          <CheckCircle2 className="h-3 w-3" aria-hidden />
                          Publicado
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1">
                          <EyeOff className="h-3 w-3" aria-hidden />
                          Rascunho
                        </Badge>
                      )}
                      <Badge variant={total === 0 ? "destructive" : "outline"}>
                        {total} {total === 1 ? "produto" : "produtos"}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      /kit/{kit.slug}
                      {kit.tagline ? ` — ${kit.tagline}` : ""}
                    </p>
                    {total === 0 && kit.is_active && (
                      <p className="mt-2 text-xs text-destructive">
                        Publicado e vazio: a página abre sem nenhum produto.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={aberto ? "secondary" : "outline"}
                      onClick={() => setKitAberto(aberto ? null : kit)}
                    >
                      <Package className="mr-1 h-3.5 w-3.5" />
                      {aberto ? "Fechar itens" : "Gerenciar itens"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setForm({
                          id: kit.id,
                          name: kit.name,
                          tagline: kit.tagline ?? "",
                          description: kit.description ?? "",
                          sort_order: String(kit.sort_order),
                          is_active: kit.is_active,
                          cover_url: kit.cover_url,
                          capa_original: kit.cover_url,
                        })
                      }
                    >
                      <Pencil className="mr-1 h-3.5 w-3.5" />
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => alternarAtivo.mutate(kit)}
                      disabled={alternarAtivo.isPending}
                    >
                      {kit.is_active ? "Despublicar" : "Publicar"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Excluir kit ${kit.name}`}
                      onClick={() => setConfirmarExclusao(kit)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {aberto && (
                  <div className="space-y-4 border-t pt-4">
                    {(itens ?? []).length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        Nenhum produto neste kit ainda.
                      </p>
                    )}

                    {(itens ?? []).map((item, i) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center gap-2 rounded-md border p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {item.product?.name ?? "(produto removido)"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.product?.company?.name ?? "—"}
                            {item.product &&
                            !item.product.price_on_request &&
                            item.product.price != null
                              ? ` · ${formatBRL(item.product.price)}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Label htmlFor={`qtd-${item.id}`} className="text-xs">
                            Qtd. sugerida
                          </Label>
                          <Input
                            id={`qtd-${item.id}`}
                            inputMode="numeric"
                            className="w-24"
                            defaultValue={item.suggested_quantity ?? ""}
                            placeholder="—"
                            onBlur={(e) => {
                              const bruto = e.target.value.replace(/\D/g, "");
                              const valor = bruto === "" ? null : Number(bruto);
                              // O CHECK do banco exige > 0 quando não é nulo.
                              if (valor !== null && valor <= 0) {
                                toast.error("A quantidade sugerida deve ser maior que zero.");
                                e.target.value = String(item.suggested_quantity ?? "");
                                return;
                              }
                              if (valor === (item.suggested_quantity ?? null)) return;
                              atualizarItem.mutate({
                                id: item.id,
                                patch: { suggested_quantity: valor },
                              });
                            }}
                          />
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Mover para cima"
                            disabled={i === 0}
                            onClick={() => mover(i, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Mover para baixo"
                            disabled={i === (itens?.length ?? 0) - 1}
                            onClick={() => mover(i, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Remover do kit"
                            onClick={() => removerItem.mutate(item.id)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    <div className="space-y-2">
                      <Label htmlFor={`busca-${kit.id}`} className="text-xs">
                        Adicionar produto
                      </Label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id={`busca-${kit.id}`}
                          className="pl-9"
                          placeholder="Buscar por nome (mínimo 2 letras)…"
                          value={busca}
                          onChange={(e) => setBusca(e.target.value)}
                        />
                      </div>
                      {busca.trim().length >= 2 && (opcoes ?? []).length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          Nenhum produto publicado encontrado com esse nome.
                        </p>
                      )}
                      {(opcoes ?? []).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 rounded-md border px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm">{p.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {p.company?.name ?? "—"}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={idsJaNoKit.has(p.id) || adicionarItem.isPending}
                            onClick={() => adicionarItem.mutate(p.id)}
                          >
                            {idsJaNoKit.has(p.id) ? "Já no kit" : "Adicionar"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar kit" : "Novo kit"}</DialogTitle>
            <DialogDescription>
              {form?.id
                ? "O endereço público do kit não muda, para não quebrar links já compartilhados."
                : "O endereço público é gerado a partir do nome."}
            </DialogDescription>
          </DialogHeader>

          {form && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="kit-name">Nome</Label>
                <Input
                  id="kit-name"
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                {!form.id && form.name.trim() !== "" && (
                  <p className="text-xs text-muted-foreground">
                    Endereço: /kit/{slugify(form.name) || "—"}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kit-tagline">Chamada</Label>
                <Input
                  id="kit-tagline"
                  maxLength={200}
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kit-desc">Descrição</Label>
                <Textarea
                  id="kit-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="kit-capa">Capa</Label>
                {form.cover_url ? (
                  <div className="relative overflow-hidden rounded-lg border">
                    <img
                      src={mediaUrl("kit-assets", form.cover_url, 640)!}
                      alt="Prévia da capa do kit"
                      width={640}
                      height={360}
                      className="aspect-[16/9] w-full object-cover"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="absolute right-2 top-2"
                      onClick={() => setForm({ ...form, cover_url: null })}
                    >
                      <X className="mr-1 h-3.5 w-3.5" />
                      Remover
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                    Sem capa: a vitrine mostra o ícone genérico no lugar da imagem.
                  </div>
                )}
                <Input
                  id="kit-capa"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  disabled={enviandoCapa}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file || !form) return;
                    setEnviandoCapa(true);
                    try {
                      const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase();
                      const path = `kits/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
                      await uploadFile("kit-assets", path, file);
                      setForm((atual) => (atual ? { ...atual, cover_url: path } : atual));
                    } catch (err) {
                      toast.error(
                        err instanceof Error ? err.message : "Não foi possível enviar a imagem.",
                      );
                    } finally {
                      setEnviandoCapa(false);
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, WebP, AVIF ou GIF, até 5 MB. A imagem é salva quando você clicar em
                  Salvar.
                </p>
              </div>

              <div className="flex items-end gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="kit-ordem">Ordem</Label>
                  <Input
                    id="kit-ordem"
                    inputMode="numeric"
                    className="w-24"
                    value={form.sort_order}
                    onChange={(e) =>
                      setForm({ ...form, sort_order: e.target.value.replace(/\D/g, "") })
                    }
                  />
                </div>
                <div className="flex items-center gap-2 pb-2">
                  <Switch
                    id="kit-ativo"
                    checked={form.is_active}
                    onCheckedChange={(v) => setForm({ ...form, is_active: v })}
                  />
                  <Label htmlFor="kit-ativo" className="cursor-pointer">
                    Publicado
                  </Label>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button
              disabled={!form || form.name.trim().length < 2 || salvarKit.isPending || enviandoCapa}
              onClick={() => form && salvarKit.mutate(form)}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!confirmarExclusao}
        onOpenChange={(o) => !o && setConfirmarExclusao(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir “{confirmarExclusao?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              O kit e a lista de produtos dele são apagados. Os produtos em si não são afetados. A
              URL /kit/{confirmarExclusao?.slug} passa a responder 404.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmarExclusao && excluirKit.mutate(confirmarExclusao)}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
