import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { pgErrorMessage } from "@/lib/pg-errors";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  CheckCircle2,
  XCircle,
  Clock,
  ShieldOff,
  Search,
  Building2,
  ExternalLink,
  ShieldAlert,
  BarChart3,
} from "lucide-react";
import { PlanBadge } from "@/components/plan-badge";

export const Route = createFileRoute("/_authenticated/painel/admin/empresas")({
  component: AdminEmpresasPage,
});

type Status = "pending" | "approved" | "rejected" | "suspended";

const STATUS_META: Record<
  Status,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    icon: React.ElementType;
  }
> = {
  pending: { label: "Pendente", variant: "secondary", icon: Clock },
  approved: { label: "Aprovada", variant: "default", icon: CheckCircle2 },
  rejected: { label: "Rejeitada", variant: "destructive", icon: XCircle },
  suspended: { label: "Suspensa", variant: "destructive", icon: ShieldOff },
};

function AdminEmpresasPage() {
  const { data: isAdmin, isLoading: checkingAdmin } = useIsAdmin();
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<Status | "all">("pending");
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState<{
    id: string;
    name: string;
    action: Status;
    message: string;
  } | null>(null);

  const {
    data: companies,
    isLoading,
    isError: companiesErro,
    error: companiesError,
  } = useQuery({
    queryKey: ["admin-companies", statusFilter],
    enabled: !!isAdmin,
    queryFn: async () => {
      let q = supabase
        .from("companies")
        .select(
          "id, name, slug, email, phone, status, created_at, logo_url, city, state, plan, featured_until",
        )
        .order("created_at", { ascending: false });
      if (statusFilter !== "all") q = q.eq("status", statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const mutation = useMutation({
    mutationFn: async ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: Status;
      reason?: string | null;
    }) => {
      // O motivo é gravado junto com o status. Antes a mutação enviava só
      // `{ status }`, então `rejection_reason` ficava sempre nulo — e o banner
      // do painel do vendedor, que só aparece quando há motivo, NUNCA era
      // exibido. A empresa era rejeitada ou suspensa e o dono não tinha como
      // saber por quê, nem o que corrigir. O audit_log também ficava sem o
      // campo `reason`, que a trigger `audit_companies_status` registra.
      const payload: { status: Status; rejection_reason?: string | null } = { status };
      if (status === "rejected" || status === "suspended") {
        payload.rejection_reason = reason?.trim() ? reason.trim() : null;
      } else {
        // Voltar para aprovado/pendente limpa o motivo anterior, senão o banner
        // continuaria mostrando a razão de uma rejeição já resolvida.
        payload.rejection_reason = null;
      }
      const { error } = await supabase.from("companies").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_data, vars) => {
      toast.success(`Empresa ${STATUS_META[vars.status].label.toLowerCase()} com sucesso.`);
      qc.invalidateQueries({ queryKey: ["admin-companies"] });
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível atualizar a empresa.")),
  });

  const planMutation = useMutation({
    mutationFn: async ({
      id,
      plan,
      featured_until,
    }: {
      id: string;
      plan: "free" | "pro" | "premium";
      featured_until: string | null;
    }) => {
      const { error } = await supabase
        .from("companies")
        .update({ plan, featured_until })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Plano atualizado.");
      qc.invalidateQueries({ queryKey: ["admin-companies"] });
      qc.invalidateQueries({ queryKey: ["featured-companies"] });
      qc.invalidateQueries({ queryKey: ["companies"] });
    },
    onError: (e) => toast.error(pgErrorMessage(e, "Não foi possível atualizar o plano.")),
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

  // Falha de consulta não pode virar "nenhuma empresa": a lista vazia era
  // indistinguível de fila zerada. Vai para o boundary de rota.
  if (companiesErro) throw companiesError;

  const term = search.trim().toLowerCase();
  const filtered = (companies ?? []).filter(
    (c) =>
      !term ||
      c.name.toLowerCase().includes(term) ||
      c.slug.toLowerCase().includes(term) ||
      (c.email ?? "").toLowerCase().includes(term),
  );

  const openConfirm = (id: string, name: string, action: Status) => {
    const messages: Record<Status, string> = {
      approved: "A empresa e seus produtos ativos ficarão visíveis no portal público.",
      rejected: "A empresa não será exibida no portal e o dono verá o status como rejeitada.",
      suspended: "A empresa será removida do portal público, mas o cadastro é mantido.",
      pending: "A empresa voltará para a fila de aprovação.",
    };
    setReason("");
    setConfirm({ id, name, action, message: messages[action] });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Moderação de empresas</h1>
        <p className="mt-1 text-muted-foreground">
          Aprove, rejeite ou suspenda empresas cadastradas no portal.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, slug ou e-mail"
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as Status | "all")}>
          <SelectTrigger className="sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="approved">Aprovadas</SelectItem>
            <SelectItem value="rejected">Rejeitadas</SelectItem>
            <SelectItem value="suspended">Suspensas</SelectItem>
            <SelectItem value="all">Todas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center text-muted-foreground">
            <Building2 className="h-8 w-8" />
            <p>Nenhuma empresa encontrada com esses filtros.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const status = c.status as Status;
            const meta = STATUS_META[status];
            const Icon = meta.icon;
            const location = [c.city, c.state].filter(Boolean).join(" / ");
            return (
              <Card key={c.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-semibold">{c.name}</h3>
                      <Badge variant={meta.variant} className="gap-1">
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </Badge>
                      <PlanBadge plan={c.plan as never} featuredUntil={c.featured_until} />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>/{c.slug}</span>
                      {c.email && <span>{c.email}</span>}
                      {c.phone && <span>{c.phone}</span>}
                      {location && <span>{location}</span>}
                      <span>Cadastro: {new Date(c.created_at).toLocaleDateString("pt-BR")}</span>
                    </div>
                    {status === "approved" && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <label className="text-xs font-medium text-muted-foreground">Plano:</label>
                        <Select
                          value={(c.plan as string) ?? "free"}
                          onValueChange={(v) =>
                            planMutation.mutate({
                              id: c.id,
                              plan: v as "free" | "pro" | "premium",
                              featured_until:
                                v === "free"
                                  ? null
                                  : (c.featured_until ??
                                    new Date(Date.now() + 30 * 864e5).toISOString()),
                            })
                          }
                          disabled={planMutation.isPending}
                        >
                          <SelectTrigger className="h-8 w-32 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="free">Gratuito</SelectItem>
                            <SelectItem value="pro">Pro (destaque)</SelectItem>
                            <SelectItem value="premium">Premium (topo)</SelectItem>
                          </SelectContent>
                        </Select>
                        {c.plan && c.plan !== "free" && (
                          <>
                            <Input
                              type="date"
                              className="h-8 w-40 text-xs"
                              value={
                                c.featured_until
                                  ? new Date(c.featured_until).toISOString().slice(0, 10)
                                  : ""
                              }
                              onChange={(e) =>
                                planMutation.mutate({
                                  id: c.id,
                                  plan: c.plan as "pro" | "premium",
                                  featured_until: e.target.value
                                    ? new Date(e.target.value + "T23:59:59").toISOString()
                                    : null,
                                })
                              }
                              disabled={planMutation.isPending}
                            />
                            {/* Vencido precisa gritar: o plano continua pago
                                no dado, mas a empresa já ordena como gratuita
                                na vitrine. Sem este aviso o admin não sabe que
                                precisa renovar ou rebaixar. */}
                            <span
                              className={
                                c.featured_until && new Date(c.featured_until) <= new Date()
                                  ? "text-xs font-medium text-destructive"
                                  : "text-xs text-muted-foreground"
                              }
                            >
                              {c.featured_until
                                ? `${new Date(c.featured_until) <= new Date() ? "vencido em" : "até"} ${new Date(c.featured_until).toLocaleDateString("pt-BR")}`
                                : "sem validade"}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/painel/admin/empresas/$id" params={{ id: c.id }}>
                        <BarChart3 className="mr-1 h-3.5 w-3.5" />
                        Audiência
                      </Link>
                    </Button>
                    {status === "approved" && (
                      <Button variant="outline" size="sm" asChild>
                        <Link to="/empresa/$slug" params={{ slug: c.slug }} target="_blank">
                          <ExternalLink className="mr-1 h-3.5 w-3.5" />
                          Ver
                        </Link>
                      </Button>
                    )}
                    {status !== "approved" && (
                      <Button
                        size="sm"
                        onClick={() => openConfirm(c.id, c.name, "approved")}
                        disabled={mutation.isPending}
                      >
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                        Aprovar
                      </Button>
                    )}
                    {status !== "rejected" && status === "pending" && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => openConfirm(c.id, c.name, "rejected")}
                        disabled={mutation.isPending}
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" />
                        Rejeitar
                      </Button>
                    )}
                    {status === "approved" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openConfirm(c.id, c.name, "suspended")}
                        disabled={mutation.isPending}
                      >
                        <ShieldOff className="mr-1 h-3.5 w-3.5" />
                        Suspender
                      </Button>
                    )}
                    {(status === "rejected" || status === "suspended") && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openConfirm(c.id, c.name, "pending")}
                        disabled={mutation.isPending}
                      >
                        <Clock className="mr-1 h-3.5 w-3.5" />
                        Reabrir análise
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm && `${STATUS_META[confirm.action].label} “${confirm.name}”?`}
            </AlertDialogTitle>
            <AlertDialogDescription>{confirm?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          {(confirm?.action === "rejected" || confirm?.action === "suspended") && (
            <div className="space-y-1.5">
              <Label htmlFor="motivo">
                Motivo {confirm.action === "rejected" ? "da rejeição" : "da suspensão"}
              </Label>
              <Textarea
                id="motivo"
                rows={3}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex.: o CNPJ informado não confere com a razão social."
              />
              <p className="text-xs text-muted-foreground">
                O dono da empresa vê este texto no painel dele. É o que ele tem para saber o que
                corrigir — sem motivo, ele fica sem instrução nenhuma.
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={
                (confirm?.action === "rejected" || confirm?.action === "suspended") &&
                reason.trim().length < 5
              }
              onClick={() => {
                if (!confirm) return;
                mutation.mutate({ id: confirm.id, status: confirm.action, reason });
                setConfirm(null);
              }}
            >
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
