import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { evaluatePasswordStrength, passwordSchema, translateAuthError } from "@/lib/auth-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Package2, Loader2 } from "lucide-react";

/**
 * Destino do link de recuperação de senha.
 *
 * Existe porque o fluxo inteiro faltava: `auth.tsx` não tinha link de
 * "esqueci minha senha", ninguém chamava `resetPasswordForEmail`, e não havia
 * rota para onde o link do e-mail pudesse apontar. Quem perdia a senha ficava
 * sem conta — a única saída era cadastrar outro e-mail, abandonando a empresa,
 * os produtos e as conversas já cadastrados.
 *
 * Não leva o guarda `beforeLoad` de `/auth` (que expulsa quem já tem sessão):
 * o link de recuperação ABRE uma sessão ao ser aberto, então esta página é
 * sempre visitada logada — redirecioná-la tornaria o link inútil.
 */
export const Route = createFileRoute("/redefinir-senha")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — BrindesHub" },
      // Página de uso único, acessada por link de e-mail: não há o que indexar.
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: RedefinirSenhaPage,
});

function RedefinirSenhaPage() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const strength = evaluatePasswordStrength(senha);

  /*
   * O cliente tem `detectSessionInUrl` ligado (padrão do supabase-js v2), então
   * ao abrir o link o SDK troca o código pelo token e emite PASSWORD_RECOVERY
   * antes mesmo deste componente montar. Por isso o estado inicial vem de
   * `getSession()` e o listener cobre só a corrida em que o retorno chega
   * depois da montagem.
   */
  const [sessao, setSessao] = useState<"verificando" | "pronta" | "ausente">("verificando");

  useEffect(() => {
    let ativo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (ativo) setSessao(data.session ? "pronta" : "ausente");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, session) => {
      if (ativo) setSessao(session ? "pronta" : "ausente");
    });
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(senha);
    if (!parsed.success) {
      const mensagem = parsed.error.issues[0].message;
      setErro(mensagem);
      return toast.error(mensagem);
    }
    if (senha !== confirmacao) {
      const mensagem = "As duas senhas não conferem.";
      setErro(mensagem);
      return toast.error(mensagem);
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data });
    setLoading(false);
    if (error) {
      const mensagem = translateAuthError(error.message);
      setErro(mensagem);
      return toast.error(mensagem);
    }
    setErro(null);
    toast.success("Senha atualizada. Você já está conectado.");
    navigate({ to: "/painel" });
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2 font-semibold">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Package2 className="h-5 w-5" />
          </div>
          <span className="text-xl tracking-tight">BrindesHub</span>
        </Link>

        <Card className="shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Nova senha</CardTitle>
            <CardDescription>Escolha a senha que você vai usar para entrar.</CardDescription>
          </CardHeader>
          <CardContent>
            {sessao === "verificando" ? (
              <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Validando o link…
              </p>
            ) : sessao === "ausente" ? (
              <div className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Este link de redefinição expirou, já foi usado, ou esta página foi aberta
                  diretamente. Peça um link novo na tela de login.
                </p>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/auth">Voltar para o login</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="nova-senha">Nova senha</Label>
                  <Input
                    id="nova-senha"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={senha}
                    onChange={(e) => {
                      setSenha(e.target.value);
                      if (erro) setErro(null);
                    }}
                    aria-invalid={!!erro}
                    aria-describedby={erro ? "nova-senha-erro" : undefined}
                  />
                  {senha.length > 0 ? (
                    <div className="space-y-1 pt-1" aria-live="polite">
                      <div className="flex gap-1" aria-hidden="true">
                        {[0, 1, 2, 3].map((i) => (
                          <div
                            key={i}
                            className={`h-1 flex-1 rounded-full transition-colors ${
                              i < strength.score ? strength.colorClass : "bg-muted"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{strength.label}</span>
                        {strength.hints.length > 0 &&
                          ` — adicione ${strength.hints.slice(0, 2).join(" e ")}`}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Mínimo de 8 caracteres. Evite senhas reutilizadas em outros sites.
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="confirma-senha">Repita a nova senha</Label>
                  <Input
                    id="confirma-senha"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmacao}
                    onChange={(e) => {
                      setConfirmacao(e.target.value);
                      if (erro) setErro(null);
                    }}
                    aria-invalid={!!erro}
                    aria-describedby={erro ? "nova-senha-erro" : undefined}
                  />
                </div>

                {/* Erro no próprio formulário, e não só em `toast`: o toast some
                    sozinho e não é anunciado por leitor de tela (WCAG 3.3.1). */}
                {erro && (
                  <p id="nova-senha-erro" role="alert" className="text-sm text-destructive">
                    {erro}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Salvar nova senha
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
