import { z, type zt } from "@/lib/zod";
import { isHttpUrl } from "@/lib/safe-url";

const trimmedString = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} deve ter no mínimo ${min} caracteres.`)
    .max(max, `${label} deve ter no máximo ${max} caracteres.`);

/**
 * Espelha o CHECK `leads_phone_format_chk` no banco (8–20 caracteres,
 * `^[0-9+\-()\s]+$`), INCLUINDO o colapso de espaços que o trigger
 * `leads_sanitize()` faz antes da validação. Sem espelhar, o formulário
 * aceitava telefone que o banco recusa — e o visitante recebia um erro
 * genérico, sem saber qual campo corrigir. Compartilhado por todo formulário
 * que grava em `leads` (lead único e carrinho de orçamento multi-empresa).
 */
export const leadPhoneSchema = z
  .union([
    z.literal(""),
    z
      .string()
      .transform((v) => v.trim().replace(/\s+/g, " "))
      .refine(
        (v) => /^[0-9+\-()\s]+$/.test(v),
        "Telefone: use apenas números, espaços e os sinais + - ( ).",
      )
      .refine((v) => v.length >= 8, "Telefone muito curto (mínimo 8 caracteres).")
      .refine((v) => v.length <= 20, "Telefone muito longo (máximo 20 caracteres)."),
  ])
  .optional();

export const leadSchema = z.object({
  name: trimmedString(2, 120, "Nome"),
  // `leads_email_format_chk` recusa acima de 254. Com 255 aqui, um endereço de
  // exatamente 255 caracteres passava na tela e o banco devolvia só "Valor não
  // atende às regras de validação." — o visitante não sabia qual campo corrigir.
  email: z.string().trim().email("Email inválido.").max(254, "Email muito longo."),
  phone: leadPhoneSchema,
  quantity: z
    .number()
    .int("Quantidade deve ser um número inteiro.")
    .positive("Quantidade deve ser maior que zero.")
    // Espelha `leads_quantity_range_chk` (1..1.000.000). Sem o teto, uma
    // quantidade acima de 1 milhão passava na tela e o banco recusava com
    // mensagem genérica.
    .max(1_000_000, "Quantidade acima do limite (máximo 1.000.000).")
    .optional()
    .nullable(),
  message: trimmedString(10, 2000, "Mensagem"),
  // `leads.department` existe no schema desde 2026-07 e nunca era coletado.
  department: z.string().trim().max(80, "Departamento muito longo.").optional(),
});

export type LeadInput = zt.infer<typeof leadSchema>;

export const productSchema = z
  .object({
    name: trimmedString(2, 200, "Nome"),
    // Referência do fornecedor. A coluna `products.sku` já existia e a página
    // pública já a lia para o JSON-LD, mas nenhum formulário a preenchia — então
    // o structured data nunca teve `sku`. Sem teto, um valor gigante entraria
    // numa coluna `text` sem limite e iria inteiro para o `application/ld+json`.
    sku: z.string().trim().max(60, "SKU muito longo (máximo 60 caracteres).").nullable(),
    category_id: z.string().uuid().nullable(),
    short_description: z.string().trim().max(300).nullable(),
    description: z.string().trim().max(10000).nullable(),
    // Espelha a coluna NUMERIC(10,2): sem o teto, um preço grande era aceito
    // aqui e explodia no banco com erro 22003 em inglês; sem `multipleOf`, os
    // centavos extras eram arredondados em silêncio.
    price: z
      .number()
      .min(0, "Preço não pode ser negativo.")
      .max(99_999_999.99, "Preço acima do limite permitido.")
      .multipleOf(0.01, "Use no máximo duas casas decimais.")
      .nullable(),
    price_on_request: z.boolean(),
    material: z.string().trim().max(200).nullable(),
    dimensions: z.string().trim().max(200).nullable(),
    colors: z.array(z.string().trim().min(1).max(50)).max(30).nullable(),
    min_order_quantity: z.number().int().positive().max(1_000_000).nullable(),
    // `products_prodtime_nonneg` aceita 0 (pronta entrega). Exigir > 0 aqui
    // tornava impossível salvar a edição de qualquer produto cadastrado com 0.
    production_time_days: z
      .number()
      .int()
      .min(0, "Prazo não pode ser negativo.")
      .max(365)
      .nullable(),
    customization_options: z.string().trim().max(2000).nullable(),
    is_active: z.boolean(),
    // Sem `multipleOf` aqui de propósito: a coluna é `numeric` sem precisão, e
    // produto legado pode ter 3+ decimais gravados — exigir 2 casas faria a
    // simples EDIÇÃO desse produto falhar, já que o formulário recarrega o
    // valor do banco.
    promo_price: z
      .number()
      .min(0, "Preço promocional não pode ser negativo.")
      .max(99_999_999.99, "Preço promocional acima do limite permitido.")
      .nullable(),
    is_clearance: z.boolean(),
    is_unusual: z.boolean(),
    // `.url()` do Zod aceita javascript:, data:, vbscript: e file: — ver
    // src/lib/safe-url.ts. Este campo acaba num `href` da página pública do
    // produto, então esquema executável aqui é XSS armazenado.
    video_url: z
      .string()
      .trim()
      .max(500)
      .refine(isHttpUrl, "Informe uma URL de vídeo começando com http:// ou https://")
      .nullable(),
  })
  .refine((v) => v.promo_price == null || v.price == null || v.promo_price < v.price, {
    path: ["promo_price"],
    message: "O preço promocional deve ser menor que o preço normal.",
  })
  .refine((v) => v.promo_price == null || !v.price_on_request, {
    path: ["promo_price"],
    message: "Não é possível usar preço promocional com preço sob consulta.",
  });

export type ProductInput = zt.infer<typeof productSchema>;

/** Faixa de preço por quantidade (linha da tabela `product_price_tiers`). */
export const priceTierSchema = z
  .object({
    min_qty: z
      .number({ error: "Quantidade inicial inválida." })
      .int("Quantidade inicial deve ser um número inteiro.")
      .min(1, "Quantidade inicial deve ser no mínimo 1.")
      .max(100_000_000, "Quantidade inicial muito alta."),
    max_qty: z
      .number({ error: "Quantidade final inválida." })
      .int("Quantidade final deve ser um número inteiro.")
      .min(2, "Quantidade final deve ser maior que 1.")
      .max(100_000_000, "Quantidade final muito alta.")
      .nullable(),
    unit_price: z
      .number({ error: "Preço unitário inválido." })
      .min(0, "Preço unitário não pode ser negativo.")
      .max(10_000_000, "Preço unitário muito alto."),
  })
  .refine((t) => t.max_qty == null || t.max_qty > t.min_qty, {
    path: ["max_qty"],
    message: "A quantidade final deve ser maior que a inicial.",
  });

export type PriceTierInput = zt.infer<typeof priceTierSchema>;

/**
 * Rede social: aceita URL http(s) ou handle, como `socialUrl()` resolve.
 *
 * `handle` espelha o CHECK da coluna. O do Instagram é mais apertado que o das
 * outras (sem hífen, até 50 caracteres) porque é a regra do próprio Instagram;
 * sem espelhar, `@empresa-brindes` passava na tela e só o banco recusava, com
 * mensagem genérica.
 */
/*
 * Espelha os CHECKs de URL de `companies`. Eles julgam o texto LITERAL que
 * será gravado, não a URL normalizada:
 *
 *   companies_website_url   -> len 3..500, `website !~ '\s'`, `website ~* '^https?://'`
 *   companies_instagram_fmt -> len 1..500, sem espaço, `^https?://` OU `^@?[A-Za-z0-9._]{1,50}$`
 *   companies_facebook_fmt  -> idem, handle `^@?[A-Za-z0-9._-]{1,100}$`
 *   companies_linkedin_fmt  -> idem facebook
 *
 * `isHttpUrl` sozinho NÃO espelha isso: ele julga pelo construtor `URL`, que
 * normaliza antes de julgar. Medido nesta versão do Chrome:
 *
 *     isHttpUrl("https:/exemplo.com.br")   -> true,  CHECK recusa
 *     isHttpUrl("https:exemplo.com.br")    -> true,  CHECK recusa
 *     isHttpUrl("https://exemplo.com/a b") -> true,  CHECK recusa
 *
 * O que o `.update()` grava é o texto cru, então o CHECK recusa depois de a
 * tela ter aprovado. E como o painel envia as 13 colunas num único update, o
 * perfil INTEIRO morre com 23514 e `pgErrorMessage` só sabe dizer "Valor não
 * atende às regras de validação." — o dono não descobre qual campo errou.
 *
 * `type="url"` no input não salva: o Chrome não canonicaliza o valor do campo,
 * e o formulário não usa `pattern` nem desliga a validação nativa.
 */
const SEM_ESPACO = /^\S*$/;
const PREFIXO_HTTP = /^https?:\/\//i;

/** `true` quando o texto CRU passa nos CHECKs de URL do banco. */
const urlComoOBancoExige = (v: string) =>
  SEM_ESPACO.test(v) && PREFIXO_HTTP.test(v) && isHttpUrl(v);

const redeSocial = (label: string, handle = /^@?[a-zA-Z0-9._-]{1,100}$/) =>
  z
    .string()
    .trim()
    .max(200, `${label}: endereço muito longo.`)
    .refine(
      (v) => v === "" || urlComoOBancoExige(v) || handle.test(v),
      `${label}: informe o usuário (ex.: @empresa) ou a URL completa começando com http:// ou https://, sem espaços.`,
    )
    .nullable();

/** Telefone/WhatsApp opcional, mesmas regras do CHECK de `leads.phone`. */
const telefoneOpcional = (label: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, " "))
    .refine(
      (v) => v === "" || /^[0-9+\-()\s]+$/.test(v),
      `${label}: use apenas números, espaços e os sinais + - ( ).`,
    )
    .refine((v) => v === "" || v.length >= 8, `${label} muito curto (mínimo 8 caracteres).`)
    .refine((v) => v.length <= 30, `${label} muito longo.`)
    .nullable();

/**
 * Perfil público da empresa.
 *
 * Cobre TODOS os campos que o formulário envia. Antes o schema existia,
 * cobria 7 campos e não era usado em lugar nenhum: o formulário de perfil era
 * o único do sistema que salvava sem nenhuma validação no cliente, então
 * e-mail inválido, nome de 1 caractere ou `javascript:` no site só eram
 * barrados (quando eram) pelo CHECK do banco, com mensagem em inglês.
 */
/**
 * Dígitos verificadores do CNPJ (módulo 11). Conferir só o tamanho deixava
 * passar 11111111111111 e qualquer sequência de 14 dígitos digitada errada: o
 * perfil da empresa era salvo como se o documento fosse válido.
 */
export function cnpjValido(valor: string): boolean {
  const d = valor.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const digito = (base: string) => {
    let peso = base.length - 7;
    let soma = 0;
    for (const c of base) {
      soma += Number(c) * peso;
      peso = peso === 2 ? 9 : peso - 1;
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(d.slice(0, 12)) === Number(d[12]) && digito(d.slice(0, 13)) === Number(d[13]);
}

export const companySchema = z.object({
  name: trimmedString(2, 150, "Nome da empresa"),
  tagline: z.string().trim().max(200, "Chamada muito longa.").nullable(),
  description: z.string().trim().max(5000, "Descrição muito longa.").nullable(),
  email: z.string().trim().email("Email inválido.").max(255, "Email muito longo."),
  phone: telefoneOpcional("Telefone"),
  whatsapp: telefoneOpcional("WhatsApp"),
  city: z.string().trim().max(120, "Cidade muito longa.").nullable(),
  state: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[A-Za-z]{2}$/.test(v), "UF deve ter 2 letras (ex.: SP).")
    .nullable(),
  // `socialUrl()` aceita URL http(s) OU handle (`@empresa`): o schema valida os
  // dois formatos, senão o campo seria recusado para quem digita só o usuário.
  website: z
    .string()
    .trim()
    .max(500, "Endereço muito longo.")
    .refine(
      (v) => v === "" || urlComoOBancoExige(v),
      "Informe uma URL completa começando com http:// ou https://, sem espaços.",
    )
    .nullable(),
  instagram: redeSocial("Instagram", /^@?[a-zA-Z0-9._]{1,50}$/),
  facebook: redeSocial("Facebook"),
  linkedin: redeSocial("LinkedIn"),
  cnpj: z
    .string()
    .trim()
    .refine((v) => v === "" || v.replace(/\D/g, "").length === 14, "CNPJ deve ter 14 dígitos.")
    .refine((v) => v === "" || cnpjValido(v), "CNPJ inválido: confira os números.")
    .nullable(),
});

export type CompanyInput = zt.infer<typeof companySchema>;

/**
 * Pedido de amostra. Estende o lead com os campos de envio, que até aqui não
 * tinham validação nem no cliente nem no banco: endereço vazio ou com 1
 * caractere era aceito, e a empresa recebia um pedido sem para onde enviar.
 */
export const sampleRequestSchema = leadSchema.extend({
  shipping_address: trimmedString(5, 200, "Endereço de envio"),
  shipping_city: trimmedString(2, 120, "Cidade"),
});

export type SampleRequestInput = zt.infer<typeof sampleRequestSchema>;

/**
 * Retorno de `submit_quote_cart` (TIP-04). A função devolve um jsonb com as
 * contagens de leads gravados e empresas avisadas; validar com zod evita que
 * um formato mudado vire "0 empresas" numa confirmação falsa.
 */
export const submitQuoteCartResultSchema = z.object({
  leads_created: z.number(),
  companies_notified: z.number(),
});

export type SubmitQuoteCartResult = zt.infer<typeof submitQuoteCartResultSchema>;
