import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, PackageCheck } from "lucide-react";
import { sampleRequestSchema } from "@/lib/schemas";
import { pgErrorMessage } from "@/lib/pg-errors";

type Props = {
  companyId: string;
  productId?: string;
  productName?: string;
};

export function SampleRequestForm({ companyId, productId, productName }: Props) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    department: "",
    shipping_address: "",
    shipping_city: "",
    message: productName
      ? `Gostaria de solicitar uma amostra do produto "${productName}" para avaliação.`
      : "Gostaria de solicitar uma amostra para avaliação.",
    website: "",
  });
  const [sent, setSent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: async () => {
      if (form.website.trim().length > 0) return; // honeypot
      // Endereço e cidade entram no MESMO parse. Antes a checagem era um
      // `if` com `.trim()` depois do schema: endereço de 1 caractere passava,
      // e a empresa recebia pedido de amostra sem para onde enviar.
      const parsed = sampleRequestSchema.safeParse({
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        quantity: 1,
        message: form.message,
        shipping_address: form.shipping_address,
        shipping_city: form.shipping_city,
        department: form.department || undefined,
      });
      if (!parsed.success) {
        const byField: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "");
          if (key && !byField[key]) byField[key] = issue.message;
        }
        setFieldErrors(byField);
        throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos.");
      }
      setFieldErrors({});
      const { error } = await supabase.from("leads").insert({
        company_id: companyId,
        product_id: productId ?? null,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone || null,
        quantity: 1,
        message: parsed.data.message,
        kind: "sample",
        department: parsed.data.department || null,
        // Do `parsed.data`, não do formulário: o schema já normalizou o valor,
        // e usar `form.*` aqui salvava o texto cru — o mesmo campo validado
        // entrava no banco diferente do que passou na validação.
        shipping_address: parsed.data.shipping_address,
        shipping_city: parsed.data.shipping_city,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setSent(true);
      toast.success("Solicitação de amostra enviada!");
    },
    onError: (err: unknown) =>
      toast.error(pgErrorMessage(err, "Não foi possível enviar sua solicitação.")),
  });

  if (sent) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <h3 className="mt-3 font-semibold">Solicitação enviada</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            A empresa retornará com informações sobre disponibilidade, custo e prazo de envio da
            amostra.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2">
          <PackageCheck className="h-4 w-4 text-primary" />
          <h3 className="font-semibold">Solicitar amostra</h3>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Avalie o produto na prática. A empresa confirma custo e prazo de envio antes do despacho.
        </p>

        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
            <label htmlFor="sample-website">Não preencher</label>
            <input
              id="sample-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => setForm((s) => ({ ...s, website: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sample-name">Nome</Label>
            <Input
              id="sample-name"
              required
              minLength={2}
              maxLength={120}
              aria-invalid={!!fieldErrors.name}
              aria-describedby={fieldErrors.name ? "sample-name-error" : undefined}
              value={form.name}
              onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
            />
            {fieldErrors.name && (
              <p id="sample-name-error" role="alert" className="text-xs text-destructive">
                {fieldErrors.name}
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sample-email">Email</Label>
              <Input
                id="sample-email"
                type="email"
                required
                aria-invalid={!!fieldErrors.email}
                aria-describedby={fieldErrors.email ? "sample-email-error" : undefined}
                value={form.email}
                onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))}
              />
              {fieldErrors.email && (
                <p id="sample-email-error" role="alert" className="text-xs text-destructive">
                  {fieldErrors.email}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sample-phone">Telefone</Label>
              <Input
                id="sample-phone"
                type="tel"
                aria-invalid={!!fieldErrors.phone}
                aria-describedby={fieldErrors.phone ? "sample-phone-error" : undefined}
                value={form.phone}
                onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
              />
              {fieldErrors.phone && (
                <p id="sample-phone-error" role="alert" className="text-xs text-destructive">
                  {fieldErrors.phone}
                </p>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sample-dept">Departamento (opcional)</Label>
            <Input
              id="sample-dept"
              maxLength={80}
              placeholder="Ex.: RH, Marketing, Compras"
              aria-invalid={!!fieldErrors.department}
              aria-describedby={fieldErrors.department ? "sample-dept-error" : undefined}
              value={form.department}
              onChange={(e) => setForm((s) => ({ ...s, department: e.target.value }))}
            />
            {fieldErrors.department && (
              <p id="sample-dept-error" role="alert" className="text-xs text-destructive">
                {fieldErrors.department}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sample-addr">Endereço de envio</Label>
            <Input
              id="sample-addr"
              required
              maxLength={200}
              placeholder="Rua, número, complemento"
              aria-invalid={!!fieldErrors.shipping_address}
              aria-describedby={fieldErrors.shipping_address ? "sample-addr-error" : undefined}
              value={form.shipping_address}
              onChange={(e) => setForm((s) => ({ ...s, shipping_address: e.target.value }))}
            />
            {fieldErrors.shipping_address && (
              <p id="sample-addr-error" role="alert" className="text-xs text-destructive">
                {fieldErrors.shipping_address}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sample-city">Cidade / UF</Label>
            <Input
              id="sample-city"
              required
              maxLength={120}
              placeholder="Ex.: São Paulo / SP"
              aria-invalid={!!fieldErrors.shipping_city}
              aria-describedby={fieldErrors.shipping_city ? "sample-city-error" : undefined}
              value={form.shipping_city}
              onChange={(e) => setForm((s) => ({ ...s, shipping_city: e.target.value }))}
            />
            {fieldErrors.shipping_city && (
              <p id="sample-city-error" role="alert" className="text-xs text-destructive">
                {fieldErrors.shipping_city}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sample-msg">Mensagem</Label>
            <Textarea
              id="sample-msg"
              required
              minLength={10}
              maxLength={2000}
              rows={3}
              aria-invalid={!!fieldErrors.message}
              aria-describedby={fieldErrors.message ? "sample-msg-error" : undefined}
              value={form.message}
              onChange={(e) => setForm((s) => ({ ...s, message: e.target.value }))}
            />
            {fieldErrors.message && (
              <p id="sample-msg-error" role="alert" className="text-xs text-destructive">
                {fieldErrors.message}
              </p>
            )}
          </div>
          <Button
            type="submit"
            className="w-full"
            variant="secondary"
            disabled={mutation.isPending}
          >
            <PackageCheck className="mr-2 h-4 w-4" />
            {mutation.isPending ? "Enviando…" : "Solicitar amostra"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
