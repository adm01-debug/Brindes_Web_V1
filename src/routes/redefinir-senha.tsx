import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  dicaDeSenha,
  evaluatePasswordStrength,
  newPasswordSchema,
  translateAuthError,
} from "@/lib/auth-form";
import {
  limparSessaoDeRecuperacao,
  linkDeRecuperacao,
  registrarRecuperacao,
  sessaoDeRecuperacao,
} from "@/lib/recuperacao-senha";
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
 * A partir da E048 só troca senha quem chegou pelo link: sessão comum vê um
 * aviso e o caminho para trocar a senha no perfil, informando a atual.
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
   * antes mesmo deste componente montar. Por isso o veredito começa pelo que dá
   * para ver da URL e do `sessionStorage`, e o listener cobre a corrida.
   *
   * `recuperacao` = veio do link; `comum` = sessão normal (não troca aqui).
   */
  const [sessao, setSessao] = useState<"verificando" | "recuperacao" | "comum" | "ausente">(
    "verificando",
  );

  useEffect(() => {
    let ativo = true;
    const pelaUrl = linkDeRecuperacao(new URL(window.location.href));
    registrarRecuperacao(pelaUrl);
    const decidir = (temSessao: boolean, evento?: string) => {
      if (!ativo) return;
      if (!temSessao) return setSessao("ausente");
      const doLink = evento === "PASSWORD_RECOVERY" || pelaUrl || sessaoDeRecuperacao();
      if (evento === "PASSWORD_RECOVERY") registrarRecuperacao(true);
      setSessao(doLink ? "recuperacao" : "comum");
    };

    void supabase.auth.getSession().then(({ data }) => decidir(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((evento, session) => {
      decidir(!!session, evento);
    });
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = newPasswordSchema.safeParse(senha);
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
    limparSessaoDeRecuperacao();
    setErro(null);
    toast.success("Senha atualizada. Você já está conectado.");
    void navigate({ to: "/painel" });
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
            ) : sessao === "comum" ? (
              <div className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Você está conectado nesta conta, mas esta página só troca a senha de quem abriu o
                  link enviado por e-mail. Para trocar a senha agora, use{" "}
                  <strong className="text-foreground">Trocar senha</strong> no perfil da empresa —
                  ali a senha atual é pedida.
                </p>
                <Button asChild variant="outline" className="w-full">
                  <Link to="/painel/perfil" hash="seguranca">
                    Ir para o perfil e trocar a senha
                  </Link>
                </Button>
                <Button asChild variant="ghost" className="w-full">
                  <Link to="/auth">Sair desta conta</Link>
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
                        {strength.score < 3 && ` — ${dicaDeSenha(senha)}`}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Mínimo de 8 caracteres, com letras, números e símbolos. Evite senhas
                      reutilizadas em outros sites.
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
