import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { pgErrorMessage } from "@/lib/pg-errors";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { ShieldPlus, ShieldMinus, Users } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export const Route = createFileRoute("/_authenticated/painel/admin/usuarios")({
  component: UsuariosPage,
  head: () => ({
    meta: [
      { title: "Usuários e papéis — Admin — BrindesHub" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type AppRole = "admin" | "company_owner";

type UserRoleRow = {
  user_id: string;
  email: string;
  role: AppRole;
  created_at: string;
};

const ROLE_LABEL: Record<AppRole, string> = {
  admin: "Admin",
  company_owner: "Dono de empresa",
};

function useUserRoles() {
  return useQuery({
    queryKey: ["admin-user-roles"],
    queryFn: async (): Promise<UserRoleRow[]> => {
      const { data, error } = await supabase.rpc("admin_list_user_roles");
      if (error) throw error;
      return (data ?? []) as UserRoleRow[];
    },
  });
}

function GrantRoleForm() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AppRole>("admin");

  const grantMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("admin_set_user_role", {
        _email: email.trim(),
        _role: role,
        _grant: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Papel "${ROLE_LABEL[role]}" concedido a ${email.trim()}.`);
      setEmail("");
      void qc.invalidateQueries({ queryKey: ["admin-user-roles"] });
    },
    onError: (e) => toast.error(pgErrorMessage(e)),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Conceder papel</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.trim()) return;
            grantMutation.mutate();
          }}
        >
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="grant-email">E-mail do usuário</Label>
            <Input
              id="grant-email"
              type="email"
              required
              placeholder="pessoa@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="grant-role">Papel</Label>
            <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
              <SelectTrigger id="grant-role" className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="company_owner">Dono de empresa</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={grantMutation.isPending || !email.trim()}>
            <ShieldPlus className="mr-2 h-4 w-4" />
            Conceder
          </Button>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">
          O usuário precisa já ter se cadastrado no portal. "Dono de empresa" já é concedido
          automaticamente no cadastro — use aqui só para restaurar um caso raro.
        </p>
      </CardContent>
    </Card>
  );
}

function RevokeButton({ row }: { row: UserRoleRow }) {
  const qc = useQueryClient();
  const revokeMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("admin_set_user_role", {
        _email: row.email,
        _role: row.role,
        _grant: false,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Papel "${ROLE_LABEL[row.role]}" revogado de ${row.email}.`);
      void qc.invalidateQueries({ queryKey: ["admin-user-roles"] });
    },
    onError: (e) => toast.error(pgErrorMessage(e)),
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
          <ShieldMinus className="mr-2 h-3.5 w-3.5" />
          Revogar
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revogar papel "{ROLE_LABEL[row.role]}"?</AlertDialogTitle>
          <AlertDialogDescription>
            {row.email} perde o acesso ligado a esse papel imediatamente. Essa ação fica registrada
            no log de auditoria.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => revokeMutation.mutate()}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Revogar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function UsuariosPage() {
  const { data: isAdmin, isLoading: adminLoading } = useIsAdmin();
  const { data: rows, isLoading, isError: rowsErro, error: rowsError } = useUserRoles();

  if (adminLoading) return <div className="p-6 text-muted-foreground">Carregando…</div>;
  if (!isAdmin) return <Navigate to="/painel" />;
  // "Nenhum papel concedido ainda" é afirmação sobre o banco: só pode aparecer
  // quando a leitura deu certo.
  if (rowsErro) throw rowsError;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Usuários e papéis</h1>
        <p className="text-sm text-muted-foreground">
          Conceda ou revogue o papel de administrador. "Dono de empresa" é concedido automaticamente
          no cadastro.
        </p>
      </header>

      <GrantRoleForm />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" aria-hidden="true" />
            Papéis concedidos
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : !rows || rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum papel concedido ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Concedido</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={`${row.user_id}-${row.role}`}>
                    <TableCell className="font-medium">{row.email}</TableCell>
                    <TableCell>
                      <Badge variant={row.role === "admin" ? "default" : "secondary"}>
                        {ROLE_LABEL[row.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(row.created_at), {
                        addSuffix: true,
                        locale: ptBR,
                      })}
                    </TableCell>
                    <TableCell className="text-right">
                      <RevokeButton row={row} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
