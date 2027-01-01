import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { pgErrorMessage } from "@/lib/pg-errors";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Mail,
  Phone,
  Package,
  Inbox,
  ExternalLink,
  Download,
  Search,
  CheckCheck,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Link } from "@tanstack/react-router";
import { LeadNotes } from "@/components/lead-notes";
import { useAuth } from "@/hooks/use-auth";
import { useMyCompanyId } from "@/hooks/use-my-company";
import { buildLeadsCsv } from "@/lib/leads-csv";
// E164: acima de 1.000 linhas a API cortava a caixa de pedidos sem erro.
const LEADS_POR_PAGINA = 50;

function PaginacaoDaCaixa({
  total,
  page,
  aoMudar,
}: {
  total: number;
  page: number;
  aoMudar: (p: number) => void;
}) {
  const totalPaginas = Math.max(1, Math.ceil(total / LEADS_POR_PAGINA));
  if (totalPaginas <= 1) return null;
  return (
    <nav aria-label="Paginação de pedidos" className="mt-6 flex items-center justify-center gap-3">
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

export const Route = createFileRoute("/_authenticated/painel/leads")({
  component: LeadsPage,
});

/*
 * `archived` existe no banco desde 16/07/2026 (`leads_status_chk`), mas a
 * constraint antiga `leads_status_check` nunca foi derrubada e as duas
 * valiam em conjunto, então arquivar era impossível e o estado nunca
 * chegou à tela. `20261218070000` derruba a antiga.
 */
type LeadStatus = "new" | "contacted" | "won" | "lost" | "archived";
type LeadKind = "quote" | "sample";

type LeadRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  quantity: number | null;
  message: string;
  status: LeadStatus;
  kind: LeadKind;
  department: string | null;
  shipping_address: string | null;
  shipping_city: string | null;
  read_at: string | null;
  created_at: string;
  product_id: string | null;
  product: { id: string; name: string; slug: string } | null;
};

const STATUS_META: Record<LeadStatus, { label: string; className: string }> = {
  new: { label: "Novo", className: "bg-primary/10 text-primary border-primary/20" },
  contacted: {
    label: "Em contato",
    className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  },
  won: {
    label: "Ganho",
    className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  },
  lost: { label: "Perdido", className: "bg-muted text-muted-foreground border-border" },
  archived: {
    label: "Arquivado",
    className: "bg-muted/60 text-muted-foreground border-dashed border-border",
  },
};

/*
 * Nunca indexe STATUS_META direto. `leads.status` vem do banco, e o banco
 * aceita o que a constraint permitir: `leads_status_chk` já aceita cinco
 * valores, e um sexto entra por migration sem passar por esta tela. Sem
 * fallback, um status desconhecido vira `undefined.className`, e como o
 * router define `defaultErrorComponent` sem errorComponent por rota, a
 * página inteira de leads é trocada pela tela de erro. Foi exatamente o que
 * `20261218070000` revelou ao liberar `archived`: o banco passou a aceitar
 * um estado que o frontend publicado não sabia desenhar.
 */
function statusMeta(status: string): { label: string; className: string } {
  return (
    STATUS_META[status as LeadStatus] ?? {
      label: status,
      className: "bg-muted text-muted-foreground border-border",
    }
  );
}

const KIND_META: Record<LeadKind, { label: string; className: string }> = {
  quote: {
    label: "Orçamento",
    className: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20",
  },
  sample: {
    label: "Amostra",
    className: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20",
  },
};

function LeadsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "all">("all");
  const [kindFilter, setKindFilter] = useState<LeadKind | "all">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [tamanhoPagina, setTamanhoPagina] = useState<number | null>(null);
  if (tamanhoPagina !== LEADS_POR_PAGINA) {
    setTamanhoPagina(LEADS_POR_PAGINA);
    setPage(1);
  }

  const { companyId } = useMyCompanyId();
  const {
    data: pagina,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["leads", companyId, statusFilter, kindFilter, page],
    enabled: !!companyId,
    placeholderData: (anterior) => anterior,
    queryFn: async () => {
      const de = (page - 1) * LEADS_POR_PAGINA;
      let q = supabase
        .from("leads")
        .select(
          "id, name, email, phone, quantity, message, status, kind, department, shipping_address, shipping_city, read_at, created_at, product_id, product:products(id, name, slug)",
          { count: "exact" },
        )
        // Escopo por empresa: a RLS libera todos os leads para o admin, e esta
        // tela é a caixa de pedidos de UMA empresa. Sem o filtro, o admin via
        // (e marcava como lidos) os leads de todas as empresas do portal.
        .eq("company_id", companyId!)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(de, de + LEADS_POR_PAGINA - 1);
      // Arquivado sai da visão padrão — senão arquivar não serviria para nada.
      // Continua acessível pelo próprio filtro "Arquivados".
      if (statusFilter !== "all") q = q.eq("status", statusFilter);
      else q = q.neq("status", "archived");
      if (kindFilter !== "all") q = q.eq("kind", kindFilter);
      const { data, error, count } = await q;
      if (error) throw error;
      return { linhas: data ?? [], total: count ?? 0 };
    },
  });
  const data = useMemo(() => pagina?.linhas ?? [], [pagina]);

  /*
   * Marcar como lido deixou de ser automático ao abrir a tela.
   *
   * A tela chamava `mark_leads_read` com TODOS os não lidos assim que a lista
   * carregava, então o selo "Não lido" (e o contador do painel) desaparecia
   * sem o vendedor ter aberto nenhum pedido: ele não sabia o que já tinha
   * visto e perdia a fila de atendimento. Agora marca só o pedido em que ele
   * age (abrir o detalhe, mudar o status) e existe o botão explícito
   * "Marcar todos como lidos".
   */
  const marcarLidos = useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0) return 0;
      const { data: marcados, error } = await supabase.rpc("mark_leads_read", { _ids: ids });
      if (error) throw error;
      return marcados ?? 0;
    },
    onSuccess: (marcados) => {
      if (marcados > 0) toast.success("Pedidos marcados como lidos.");
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["leads-unread-count"] });
    },
    onError: (err) => toast.error(pgErrorMessage(err)),
  });

  const naoLidos = useMemo(() => (data ?? []).filter((l) => !l.read_at).map((l) => l.id), [data]);

  const mutation = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<Pick<LeadRow, "status" | "read_at">>;
    }) => {
      // `.select("id")` para distinguir "deu certo" de "a RLS filtrou a
      // linha": sem isso, um UPDATE que não alcança nenhuma linha volta sem
      // erro e a UI reverte calada, sem dizer nada ao usuário.
      const { data: afetados, error } = await supabase
        .from("leads")
        .update(patch)
        .eq("id", id)
        .select("id");
      if (error) throw error;
      if (!afetados || afetados.length === 0) {
        throw new Error("Pedido não encontrado ou sem permissão para alterar.");
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (err) => toast.error(pgErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    // A busca por texto vale só para a página aberta (E164); os filtros de
    // status e tipo rodam no servidor.
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter((l) =>
      [l.name, l.email, l.phone ?? "", l.message, l.product?.name ?? ""].some((f) =>
        f.toLowerCase().includes(q),
      ),
    );
  }, [data, search]);

  const totalLista = pagina?.total ?? 0;

  function exportCsv() {
    if (!filtered || filtered.length === 0) {
      toast.error("Nada para exportar");
      return;
    }
    const csv = buildLeadsCsv(
      filtered.map((l) => ({
        created_at: l.created_at,
        name: l.name,
        email: l.email,
        phone: l.phone,
        quantity: l.quantity,
        kind: l.kind as LeadKind,
        product: l.product,
        statusLabel: statusMeta(l.status).label,
        department: l.department,
        shipping_address: l.shipping_address,
        shipping_city: l.shipping_city,
        message: l.message,
      })),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${filtered.length} leads exportados`);
  }

  // Erro de consulta virava "0 leads" nos contadores — indistinguível de uma
  // caixa de entrada vazia. Vai para o boundary de rota.
  if (isError) throw error;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pedidos de orçamento</h1>
          <p className="text-sm text-muted-foreground">
            Leads enviados pelos visitantes através do catálogo público.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => marcarLidos.mutate(naoLidos)}
            disabled={naoLidos.length === 0 || marcarLidos.isPending}
          >
            <CheckCheck className="mr-2 h-4 w-4" />
            {naoLidos.length > 0 ? `Marcar lidos da página (${naoLidos.length})` : "Todos lidos"}
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data?.length}>
            <Download className="mr-2 h-4 w-4" /> Exportar CSV
          </Button>
          <Select
            value={kindFilter}
            onValueChange={(v) => {
              setKindFilter(v as LeadKind | "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              <SelectItem value="quote">Orçamento</SelectItem>
              <SelectItem value="sample">Amostra</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v as LeadStatus | "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="new">Novos</SelectItem>
              <SelectItem value="contacted">Em contato</SelectItem>
              <SelectItem value="won">Ganhos</SelectItem>
              <SelectItem value="lost">Perdidos</SelectItem>
              <SelectItem value="archived">Arquivados</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar por nome, email, telefone, produto ou mensagem…"
          className="pl-9"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          A busca vale para a página aberta ({tamanhoPagina} por página).
        </p>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}

      {!isLoading && totalLista === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <Inbox className="h-10 w-10 text-muted-foreground" />
            <h2 className="font-semibold">Nenhum pedido por aqui ainda</h2>
            <p className="text-sm text-muted-foreground">
              Assim que um visitante enviar um pedido de orçamento pelos seus produtos, ele aparece
              aqui.
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && totalLista > 0 && filtered.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhum lead corresponde à busca.</p>
      )}

      <div className="space-y-3">
        {filtered.map((lead) => {
          const meta = statusMeta(lead.status);
          const isUnread = !lead.read_at;
          return (
            <Card key={lead.id} className={isUnread ? "border-primary/40 shadow-sm" : ""}>
              <CardContent className="space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{lead.name}</h3>
                      <Badge
                        variant="outline"
                        className={
                          KIND_META[lead.kind as LeadKind]?.className ??
                          "bg-muted text-muted-foreground border-border"
                        }
                      >
                        {KIND_META[lead.kind as LeadKind]?.label ?? lead.kind}
                      </Badge>
                      <Badge variant="outline" className={meta.className}>
                        {meta.label}
                      </Badge>
                      {isUnread && <Badge variant="secondary">Não lido</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(lead.created_at), {
                        addSuffix: true,
                        locale: ptBR,
                      })}
                    </p>
                  </div>
                  <Select
                    value={lead.status}
                    onValueChange={(v) =>
                      mutation.mutate({
                        id: lead.id,
                        patch: {
                          status: v as LeadStatus,
                          read_at: lead.read_at ?? new Date().toISOString(),
                        },
                      })
                    }
                  >
                    <SelectTrigger className="w-36">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">Novo</SelectItem>
                      <SelectItem value="contacted">Em contato</SelectItem>
                      <SelectItem value="won">Ganho</SelectItem>
                      <SelectItem value="lost">Perdido</SelectItem>
                      <SelectItem value="archived">Arquivado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <a
                    href={`mailto:${lead.email}`}
                    className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary"
                  >
                    <Mail className="h-3.5 w-3.5" /> {lead.email}
                  </a>
                  {lead.phone && (
                    <a
                      href={`tel:${lead.phone}`}
                      className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary"
                    >
                      <Phone className="h-3.5 w-3.5" /> {lead.phone}
                    </a>
                  )}
                  {lead.quantity && (
                    <span className="text-muted-foreground">
                      Qtd. estimada: <strong className="text-foreground">{lead.quantity}</strong>
                    </span>
                  )}
                  {lead.department && (
                    <span className="text-muted-foreground">
                      Departamento: <strong className="text-foreground">{lead.department}</strong>
                    </span>
                  )}
                </div>

                {lead.kind === "sample" && (lead.shipping_address || lead.shipping_city) && (
                  <div className="rounded-md border border-purple-500/20 bg-purple-500/5 p-3 text-xs">
                    <p className="font-medium text-purple-900 dark:text-purple-200">
                      Endereço para envio da amostra
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {[lead.shipping_address, lead.shipping_city].filter(Boolean).join(" — ")}
                    </p>
                  </div>
                )}

                {lead.product && (
                  <Link
                    to="/produto/$id"
                    params={{ id: lead.product.id }}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Package className="h-3.5 w-3.5" />
                    Sobre: {lead.product.name}
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}

                <p className="whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm">
                  {lead.message}
                </p>

                {isUnread && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      mutation.mutate({ id: lead.id, patch: { read_at: new Date().toISOString() } })
                    }
                  >
                    Marcar como lido
                  </Button>
                )}

                <LeadNotes leadId={lead.id} currentUserId={user?.id ?? null} />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <PaginacaoDaCaixa total={totalLista} page={page} aoMudar={setPage} />
    </div>
  );
}
