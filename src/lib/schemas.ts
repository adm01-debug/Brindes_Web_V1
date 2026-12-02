import { z, type zt } from "@/lib/zod";
import { isHttpUrl } from "@/lib/safe-url";

const trimmedString = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} deve ter no mínimo ${min} caracteres.`)
    .max(max, `${label} deve ter no máximo ${max} caracteres.`);

export const leadSchema = z.object({
  name: trimmedString(2, 120, "Nome"),
  email: z.string().trim().email("Email inválido.").max(255, "Email muito longo."),
  phone: z.string().trim().max(30, "Telefone muito longo.").optional().or(z.literal("")),
  quantity: z
    .number()
    .int("Quantidade deve ser um número inteiro.")
    .positive("Quantidade deve ser maior que zero.")
    .optional()
    .nullable(),
  message: trimmedString(10, 2000, "Mensagem"),
});

export type LeadInput = zt.infer<typeof leadSchema>;

export const productSchema = z
  .object({
    name: trimmedString(2, 200, "Nome"),
    category_id: z.string().uuid().nullable(),
    short_description: z.string().trim().max(300).nullable(),
    description: z.string().trim().max(10000).nullable(),
    price: z.number().min(0, "Preço não pode ser negativo.").nullable(),
    price_on_request: z.boolean(),
    material: z.string().trim().max(200).nullable(),
    dimensions: z.string().trim().max(200).nullable(),
    colors: z.array(z.string().trim().min(1).max(50)).max(30).nullable(),
    min_order_quantity: z.number().int().positive().max(1_000_000).nullable(),
    production_time_days: z.number().int().positive().max(365).nullable(),
    customization_options: z.string().trim().max(2000).nullable(),
    is_active: z.boolean(),
    promo_price: z.number().min(0, "Preço promocional não pode ser negativo.").nullable(),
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

export const companySchema = z.object({
  name: trimmedString(2, 150, "Nome da empresa"),
  tagline: z.string().trim().max(200).nullable(),
  description: z.string().trim().max(5000).nullable(),
  email: z.string().trim().email("Email inválido.").max(255),
  phone: z.string().trim().max(30).nullable(),
  city: z.string().trim().max(120).nullable(),
  state: z.string().trim().max(2).nullable(),
});

export type CompanyInput = zt.infer<typeof companySchema>;
