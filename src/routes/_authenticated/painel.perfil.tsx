import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSignedUrlCached, uploadFile } from "@/lib/portal";
import { pgErrorMessage } from "@/lib/pg-errors";

import {
  dicaDeSenha,
  evaluatePasswordStrength,
  newPasswordSchema,
  passwordSchema,
  translateAuthError,
} from "@/lib/auth-form";
import { companySchema } from "@/lib/schemas";
import { Building2, Loader2, Upload, ImageIcon, KeyRound } from "lucide-react";
import { useMyCompany } from "@/hooks/use-my-company";

export const Route = createFileRoute("/_authenticated/painel/perfil")({
  component: PerfilPage,
});

function PerfilPage() {
  const qc = useQueryClient();
  const { data: company, isLoading } = useMyCompany();

  const [saving, setSaving] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);

  useEffect(() => {
    if (company?.logo_url)
      void getSignedUrlCached("company-assets", company.logo_url).then(setLogoUrl);
    if (company?.banner_url)
      void getSignedUrlCached("company-assets", company.banner_url).then(setBannerUrl);
  }, [company?.logo_url, company?.banner_url]);

  if (isLoading || !company)
    return <div className="mx-auto max-w-3xl h-64 animate-pulse rounded-lg bg-muted" />;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    // O slug NAO vai no update: ele e a URL publica da empresa e e imutavel por
    // design — a trigger `companies_guard_owner_update` rejeita qualquer
    // alteracao. Envia-lo aqui, recalculado a partir do nome, fazia o salvar
    // falhar com "Alteracao de slug nao permitida" sempre que o slug gravado
    // divergisse do nome: era o caso de praticamente toda empresa, por causa do
    // bug de geracao de slug no cadastro, e tambem de qualquer empresa com
    // sufixo de desduplicacao (`nome-1`).
    const updates = {
      name,
      tagline: String(form.get("tagline") ?? "").trim() || null,
      description: String(form.get("description") ?? "").trim() || null,
      email: String(form.get("email") ?? "").trim() || null,
      phone: String(form.get("phone") ?? "").trim() || null,
      whatsapp: String(form.get("whatsapp") ?? "").trim() || null,
      website: String(form.get("website") ?? "").trim() || null,
      instagram: String(form.get("instagram") ?? "").trim() || null,
      facebook: String(form.get("facebook") ?? "").trim() || null,
      linkedin: String(form.get("linkedin") ?? "").trim() || null,
      city: String(form.get("city") ?? "").trim() || null,
      state: String(form.get("state") ?? "").trim() || null,
      cnpj: String(form.get("cnpj") ?? "").trim() || null,
    };
    // Validação no cliente antes de chegar ao banco. Este formulário era o
    // único que salvava sem nenhuma: e-mail inválido, nome de 1 caractere ou
    // `javascript:` no site viravam erro do Postgres em inglês — ou passavam.
    const validado = companySchema.safeParse(updates);
    if (!validado.success) {
      setSaving(false);
      return toast.error(validado.error.issues[0]?.message ?? "Dados inválidos.");
    }

    const { error } = await supabase.from("companies").update(updates).eq("id", company.id);
    if (error) {
      setSaving(false);
      return toast.error(pgErrorMessage(error));
    }

    // Reenvio à análise. O banner do dashboard oferece "Ajustar perfil e
    // reenviar", mas salvar o perfil não mudava `status` — a trigger
    // `companies_guard_owner_update` bloqueia isso, com razão. A RPC
    // `request_company_remoderation` faz só 'rejected' -> 'pending'.
    let reenviado = false;
    if (company.status === "rejected") {
      const { error: reErr } = await supabase.rpc("request_company_remoderation");
      if (reErr) toast.error(pgErrorMessage(reErr, "Não foi possível reenviar para análise"));
      else reenviado = true;
    }

    setSaving(false);
    if (reenviado) {
      toast.success("Perfil atualizado e empresa reenviada para análise!", {
        description: "A curadoria revisa em até 24 horas úteis.",
      });
    } else {
      toast.success("Perfil atualizado!");
    }
    void qc.invalidateQueries({ queryKey: ["my-company"] });
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "logo" | "banner",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("Arquivo muito grande (máx 5MB)");
    const ext = file.name.split(".").pop() ?? "jpg";
    const path = `${company.id}/${kind}-${Date.now()}.${ext}`;
    try {
      await uploadFile("company-assets", path, file);
      const updates = kind === "logo" ? { logo_url: path } : { banner_url: path };
      const { error } = await supabase.from("companies").update(updates).eq("id", company.id);
      if (error) throw error;
      toast.success(`${kind === "logo" ? "Logo" : "Banner"} atualizado!`);
      void qc.invalidateQueries({ queryKey: ["my-company"] });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar arquivo");
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Perfil da empresa</h1>
        <p className="mt-1 text-muted-foreground">
          Essas informações aparecem na sua página pública.
        </p>
        {/* O endereço público é derivado do nome no cadastro e é fixo: mudá-lo
            quebraria links já compartilhados e o que o Google indexou. Mostrar
            aqui evita que o vendedor procure onde editar algo que não muda. */}
        <p className="mt-2 text-sm text-muted-foreground">
          Endereço público:{" "}
          <a
            href={`/empresa/${company.slug}`}
            className="font-medium text-foreground underline underline-offset-2"
          >
            /empresa/{company.slug}
          </a>{" "}
          <span className="text-xs">(fixo — fale com o suporte para alterar)</span>
        </p>
      </div>

      {/* Images */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Imagens</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ImageUploader
            label="Logo"
            currentUrl={logoUrl}
            fallback={<Building2 className="h-6 w-6" />}
            aspectClass="aspect-square w-24"
            onChange={(e) => handleFileUpload(e, "logo")}
          />
          <ImageUploader
            label="Banner (aparece no topo da sua página)"
            currentUrl={bannerUrl}
            fallback={<ImageIcon className="h-6 w-6" />}
            aspectClass="aspect-[3/1] w-full max-w-md"
            onChange={(e) => handleFileUpload(e, "banner")}
          />
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informações principais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field
              label="Nome da empresa"
              name="name"
              defaultValue={company.name}
              required
              maxLength={120}
            />
            <Field
              label="Slogan / tagline"
              name="tagline"
              defaultValue={company.tagline ?? ""}
              maxLength={160}
            />
            <TextField
              label="Descrição"
              name="description"
              defaultValue={company.description ?? ""}
              rows={5}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Cidade" name="city" defaultValue={company.city ?? ""} />
              <Field
                label="Estado (UF)"
                name="state"
                defaultValue={company.state ?? ""}
                maxLength={2}
              />
            </div>
            <Field label="CNPJ" name="cnpj" defaultValue={company.cnpj ?? ""} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contato</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="E-mail" name="email" type="email" defaultValue={company.email ?? ""} />
            <Field label="Telefone" name="phone" defaultValue={company.phone ?? ""} />
            <Field
              label="WhatsApp (com DDD, apenas números)"
              name="whatsapp"
              defaultValue={company.whatsapp ?? ""}
              placeholder="11999999999"
            />
            <Field
              label="Site"
              name="website"
              type="url"
              defaultValue={company.website ?? ""}
              placeholder="https://"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Redes sociais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field
              label="Instagram (URL)"
              name="instagram"
              type="url"
              defaultValue={company.instagram ?? ""}
              placeholder="https://instagram.com/..."
            />
            <Field
              label="Facebook (URL)"
              name="facebook"
              type="url"
              defaultValue={company.facebook ?? ""}
              placeholder="https://facebook.com/..."
            />
            <Field
              label="LinkedIn (URL)"
              name="linkedin"
              type="url"
              defaultValue={company.linkedin ?? ""}
              placeholder="https://linkedin.com/..."
            />
          </CardContent>
        </Card>

        <div className="sticky bottom-16 z-10 flex justify-end md:bottom-0">
          <Button type="submit" size="lg" disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar alterações
          </Button>
          <TrocarSenhaCard />
        </div>
      </form>
    </div>
  );
}

function Field(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, name, ...rest } = props;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} {...rest} />
    </div>
  );
}

function TextField(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const { label, name, ...rest } = props;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Textarea id={name} name={name} {...rest} />
    </div>
  );
}

function ImageUploader({
  label,
  currentUrl,
  fallback,
  aspectClass,
  onChange,
}: {
  label: string;
  currentUrl: string | null;
  fallback: React.ReactNode;
  aspectClass: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div>
      <Label className="mb-2 block">{label}</Label>
      <div className="flex items-center gap-4">
        <div
          className={`overflow-hidden rounded-lg border bg-muted flex items-center justify-center text-muted-foreground ${aspectClass}`}
        >
          {currentUrl ? (
            <img
              loading="lazy"
              decoding="async"
              src={currentUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            fallback
          )}
        </div>
        <label className="cursor-pointer">
          <input type="file" accept="image/*" className="sr-only" onChange={onChange} />
          <span className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground">
            <Upload className="h-4 w-4" />
            Enviar imagem
          </span>
        </label>
      </div>
    </div>
  );
}

/**
 * Troca de senha com a senha atual (E048).
 *
 * Fica dentro de /painel/perfil porque é onde o usuário logado já procura os
 * dados da conta. Antes, a única forma de trocar a senha era /redefinir-senha,
 * que aceitava qualquer sessão aberta — quem achasse o computador logado
 * tomava a conta sem saber a senha.
 */
function TrocarSenhaCard() {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const strength = evaluatePasswordStrength(nova);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = (await supabase.auth.getUser()).data.user?.email;
    if (!email) {
      const mensagem = "Sessão expirada. Entre de novo para trocar a senha.";
      setErro(mensagem);
      return toast.error(mensagem);
    }
    const senha = passwordSchema.safeParse(atual);
    if (!senha.success) {
      const mensagem = senha.error.issues[0].message;
      setErro(mensagem);
      return toast.error(mensagem);
    }
    const novaValidada = newPasswordSchema.safeParse(nova);
    if (!novaValidada.success) {
      const mensagem = novaValidada.error.issues[0].message;
      setErro(mensagem);
      return toast.error(mensagem);
    }
    if (nova !== confirmacao) {
      const mensagem = "As duas senhas novas não conferem.";
      setErro(mensagem);
      return toast.error(mensagem);
    }
    if (nova === atual) {
      const mensagem = "A nova senha precisa ser diferente da anterior.";
      setErro(mensagem);
      return toast.error(mensagem);
    }

    setLoading(true);
    // Reautentica com a senha atual: sem isso, `updateUser` trocaria a senha de
    // qualquer sessão aberta. A senha errada volta "invalid login", traduzido
    // para "senha atual incorreta" abaixo.
    const reauth = await supabase.auth.signInWithPassword({ email, password: senha.data });
    if (reauth.error) {
      setLoading(false);
      const mensagem = reauth.error.message.toLowerCase().includes("invalid")
        ? "Senha atual incorreta."
        : translateAuthError(reauth.error.message);
      setErro(mensagem);
      return toast.error(mensagem);
    }
    const { error } = await supabase.auth.updateUser({ password: novaValidada.data });
    setLoading(false);
    if (error) {
      const mensagem = translateAuthError(error.message);
      setErro(mensagem);
      return toast.error(mensagem);
    }
    setAtual("");
    setNova("");
    setConfirmacao("");
    setErro(null);
    toast.success("Senha trocada. Use a nova senha no próximo acesso.");
  };

  return (
    <Card id="seguranca" className="scroll-mt-20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" /> Trocar senha
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="senha-atual">Senha atual</Label>
            <Input
              id="senha-atual"
              type="password"
              required
              autoComplete="current-password"
              value={atual}
              onChange={(e) => {
                setAtual(e.target.value);
                if (erro) setErro(null);
              }}
              aria-invalid={!!erro}
              aria-describedby={erro ? "trocar-senha-erro" : undefined}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="senha-nova">Nova senha</Label>
            <Input
              id="senha-nova"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={nova}
              onChange={(e) => {
                setNova(e.target.value);
                if (erro) setErro(null);
              }}
              aria-invalid={!!erro}
              aria-describedby={erro ? "trocar-senha-erro" : undefined}
            />
            {nova.length > 0 ? (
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
                  {strength.score < 3 && ` — ${dicaDeSenha(nova)}`}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Mínimo de 8 caracteres, com letras, números e símbolos.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="senha-confirma">Repita a nova senha</Label>
            <Input
              id="senha-confirma"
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
              aria-describedby={erro ? "trocar-senha-erro" : undefined}
            />
          </div>
          {erro && (
            <p id="trocar-senha-erro" role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          )}
          <Button type="submit" variant="outline" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Trocar senha
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
