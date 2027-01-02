import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { slugify } from "@/lib/portal";
import { pgErrorMessage } from "@/lib/pg-errors";
import { FacetTermIcon } from "@/components/facet-term-icon";
import { resolveFacetIcon } from "@/lib/facet-icons";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckCircle2, EyeOff, Layers, Pencil, Plus, ShieldAlert } from "lucide-react";

/**
 * Invalida TODO cache de faceta: hub (`facet-axis`), vitrine (`facet-term`),
 * contagens de selo (`facet-counts`) e a lista desta tela. Igual ao que
 * `painel.admin.categorias.tsx` faz com categorias: predicado, e não chaves
 * escolhidas a dedo, para uma chave nova não ficar servindo estado antigo.
 */
function invalidateFacets(qc: QueryClient) {
  return qc.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === "string" && q.queryKey[0].includes("facet"),
  });
}

export const Route = createFileRoute("/_authenticated/painel/admin/facetas")({
  component: AdminFacetasPage,
});

type FacetAxis = { id: string; slug: string; name: string; sort_order: number; is_active: boolean };
type FacetTerm = {
  id: string;
  axis_id: string;
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  sort_order: number;
  is_active: boolean;
  month: number | null;
  day: number | null;
};

/** Eixo `data` é o único que usa `month`/`day` na ordenação do calendário. */
const DATA_AXIS = "data";

function AdminFacetasPage() {
  const { data: isAdmin, isLoading: checkingAdmin } = useIsAdmin();
  const qc = useQueryClient();
  const [axisId, setAxisId] = useState<string | null>(null);
  const [editing, setEditing] = useState<FacetTerm | null>(null);
  const [creating, setCreating] = useState(false);

  const {
    data: axes,
    isLoading: axesLoading,
    isError: axesErro,
    error: axesError,
  } = useQuery({
    queryKey: ["admin-facet-axes"],
    enabled: !!isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("facet_axes")
        .select("id, slug, name, sort_order, is_active")
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return (data ?? []) as FacetAxis[];
    },
  });

  const eixoAtual = axisId ?? axes?.[0]?.id ?? null;
  const eixoSlug = axes?.find((a) => a.id === eixoAtual)?.slug ?? null;

  const {
    data: terms,
    isLoading: termsLoading,
    isError: termsErro,
    error: termsError,
  } = useQuery({
    queryKey: ["admin-facet-terms", eixoAtual],
    enabled: !!isAdmin && !!eixoAtual,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("facet_terms")
        .select(
          "id, axis_id, slug, name, icon, description, seo_title, seo_description, sort_order, is_active, month, day",
        )
        .eq("axis_id", eixoAtual!)
        .order("sort_order")
        .order("name");
      if (error) throw error;
      return (data ?? []) as FacetTerm[];
    },
  });

  // E161 (PERF-03): contagem vem de `facet_term_counts` (so produto publicado),
  // por eixo. Antes baixava todos os vinculos de product_facets e contava no
  // navegador: com catalogo grande parava no teto de 1.000 linhas do PostgREST.
  const {
    data: counts,
    isError: countsErro,
    error: countsError,
  } = useQuery({
    queryKey: ["admin-facet-counts", eixoAtual],
    enabled: !!isAdmin && !!eixoAtual,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("facet_term_counts", {
        _axis_slug: eixoAtual ?? undefined,
      });
      if (error) throw error;
      const map = new Map<string, number>();
      for (const row of data ?? []) {
        map.set(row.term_id, Number(row.products_count));
      }
      return map;
    },
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("facet_terms").update({ is_active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      toast.success(vars.is_active ? "Vitrine reativada." : "Vitrine desativada.");
      void invalidateFacets(qc);
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Erro ao atualizar.")),
  });

  if (checkingAdmin) {
    return <div className="mx-auto h-64 max-w-5xl animate-pulse rounded-lg bg-muted" />;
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

  if (axesErro) throw axesError;
  if (termsErro) throw termsError;
  if (countsErro) throw countsError;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Vitrines de faceta</h1>
          <p className="mt-1 text-muted-foreground">
            Cada termo é uma vitrine pública. O ícone aparece no hub do eixo e no topo da vitrine.
          </p>
        </div>
        <Button onClick={() => setCreating(true)} disabled={!eixoAtual}>
          <Plus className="mr-2 h-4 w-4" />
          Novo termo
        </Button>
      </div>

      {axesLoading ? (
        <div className="h-10 w-full animate-pulse rounded-md bg-muted" />
      ) : (
        <Tabs value={eixoAtual ?? ""} onValueChange={setAxisId}>
          <TabsList className="flex-wrap">
            {(axes ?? []).map((a) => (
              <TabsTrigger key={a.id} value={a.id} className="gap-2">
                {a.name}
                {!a.is_active && <EyeOff className="h-3 w-3" />}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {termsLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : (terms ?? []).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center text-muted-foreground">
            <Layers className="h-8 w-8" />
            <p>Nenhum termo neste eixo.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {terms!.map((t) => {
            const productCount = counts?.get(t.id) ?? 0;
            return (
              <Card key={t.id} className={t.is_active ? "" : "opacity-70"}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FacetTermIcon icon={t.icon} />
                      <h2 className="font-semibold">{t.name}</h2>
                      {t.icon && (
                        <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          {t.icon}
                        </code>
                      )}
                      {t.is_active ? (
                        <Badge className="gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Ativa
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1">
                          <EyeOff className="h-3 w-3" /> Inativa
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>/{t.slug}</span>
                      <span>Ordem: {t.sort_order}</span>
                      {t.month != null && t.day != null && (
                        <span>
                          {String(t.day).padStart(2, "0")}/{String(t.month).padStart(2, "0")}
                        </span>
                      )}
                      <span>
                        {productCount} publicado{productCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    {t.description && (
                      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                        {t.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={t.is_active}
                      onCheckedChange={(v) => toggleActive.mutate({ id: t.id, is_active: v })}
                      disabled={toggleActive.isPending}
                      aria-label="Vitrine ativa"
                    />
                    <Button variant="outline" size="sm" onClick={() => setEditing(t)}>
                      <Pencil className="mr-1 h-3.5 w-3.5" />
                      Editar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <TermFormDialog
        open={creating}
        onOpenChange={setCreating}
        axisId={eixoAtual}
        eixoSlug={eixoSlug}
        initial={null}
        onSaved={() => {
          setCreating(false);
          void invalidateFacets(qc);
        }}
      />
      <TermFormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        axisId={eixoAtual}
        eixoSlug={eixoSlug}
        initial={editing}
        onSaved={() => {
          setEditing(null);
          void invalidateFacets(qc);
        }}
      />
    </div>
  );
}

function TermFormDialog({
  open,
  onOpenChange,
  axisId,
  eixoSlug,
  initial,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  axisId: string | null;
  eixoSlug: string | null;
  initial: FacetTerm | null;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!axisId) {
      toast.error("Selecione um eixo.");
      return;
    }
    setSaving(true);
    try {
      const form = new FormData(e.currentTarget);
      const name = String(form.get("name") ?? "").trim();
      if (!name) {
        toast.error("Informe o nome do termo.");
        return;
      }
      const slugRaw = String(form.get("slug") ?? "").trim();
      const usaData = eixoSlug === DATA_AXIS;
      const monthRaw = String(form.get("month") ?? "").trim();
      const dayRaw = String(form.get("day") ?? "").trim();
      // Nome de ícone livre: sem esta checagem um erro de digitação grava o
      // valor e o termo cai no ícone neutro para sempre, sem nenhum aviso.
      const iconRaw = String(form.get("icon") ?? "").trim();
      if (iconRaw && !resolveFacetIcon(iconRaw)) {
        toast.error(`"${iconRaw}" não é um ícone conhecido. Use o nome do lucide, como Gift.`);
        return;
      }
      const payload = {
        axis_id: axisId,
        name,
        slug: slugify(slugRaw || name),
        icon: iconRaw || null,
        description: String(form.get("description") ?? "").trim() || null,
        seo_title: String(form.get("seo_title") ?? "").trim() || null,
        seo_description: String(form.get("seo_description") ?? "").trim() || null,
        sort_order: Number(form.get("sort_order") ?? 0) || 0,
        is_active: form.get("is_active") === "on",
        month: usaData && monthRaw ? Number(monthRaw) : null,
        day: usaData && dayRaw ? Number(dayRaw) : null,
      };

      if (initial) {
        // `slug` não muda: é a URL pública já indexada e já ligada em links
        // internos. Trocar slug aqui criaria 404 em tudo que aponta para ela.
        const { error } = await supabase
          .from("facet_terms")
          .update({ ...payload, slug: initial.slug })
          .eq("id", initial.id);
        if (error) throw error;
        toast.success("Vitrine atualizada.");
      } else {
        const { error } = await supabase.from("facet_terms").insert(payload);
        if (error) throw error;
        toast.success("Vitrine criada.");
      }
      onSaved();
    } catch (err) {
      toast.error(pgErrorMessage(err, err instanceof Error ? err.message : "Erro ao salvar."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? "Editar vitrine" : "Nova vitrine"}</DialogTitle>
          <DialogDescription>
            O slug é a URL pública da vitrine e não muda depois de criada. Termo inativo some do hub
            e da busca, mas a URL continua respondendo.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="term-name">Nome</Label>
              <Input id="term-name" name="name" defaultValue={initial?.name ?? ""} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="term-slug">Slug</Label>
              <Input
                id="term-slug"
                name="slug"
                defaultValue={initial?.slug ?? ""}
                readOnly={!!initial}
                placeholder="deixe em branco para gerar automaticamente"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="term-icon">Ícone</Label>
              <div className="flex items-center gap-2">
                <FacetTermIcon icon={initial?.icon} />
                <Input
                  id="term-icon"
                  name="icon"
                  defaultValue={initial?.icon ?? ""}
                  placeholder="GraduationCap"
                  maxLength={32}
                  className="flex-1"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Nome de um ícone do{" "}
                <a
                  href="https://lucide.dev/icons"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  lucide
                </a>
                , como <code>Gift</code> ou <code>party-popper</code>. Aparece no card do hub e ao
                lado do título da vitrine; em branco cai no ícone neutro.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="term-sort">Ordem</Label>
              <Input
                id="term-sort"
                name="sort_order"
                type="number"
                defaultValue={initial?.sort_order ?? 0}
              />
            </div>
          </div>
          {eixoSlug === DATA_AXIS && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="term-month">Mês (1-12)</Label>
                <Input
                  id="term-month"
                  name="month"
                  type="number"
                  min={1}
                  max={12}
                  defaultValue={initial?.month ?? ""}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="term-day">Dia (1-31)</Label>
                <Input
                  id="term-day"
                  name="day"
                  type="number"
                  min={1}
                  max={31}
                  defaultValue={initial?.day ?? ""}
                />
              </div>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="term-description">Descrição (opcional)</Label>
            <Textarea
              id="term-description"
              name="description"
              defaultValue={initial?.description ?? ""}
              rows={3}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="term-seo-title">Título de SEO (opcional)</Label>
              <Input id="term-seo-title" name="seo_title" defaultValue={initial?.seo_title ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="term-seo-description">Descrição de SEO (opcional)</Label>
              <Input
                id="term-seo-description"
                name="seo_description"
                defaultValue={initial?.seo_description ?? ""}
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="term-active" name="is_active" defaultChecked={initial?.is_active ?? true} />
            <Label htmlFor="term-active" className="cursor-pointer">
              Vitrine ativa (visível no hub e na busca)
            </Label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : initial ? "Salvar alterações" : "Criar vitrine"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
