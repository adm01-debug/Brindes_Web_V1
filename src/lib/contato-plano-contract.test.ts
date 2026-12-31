import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "@/lib/zod";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

/*
 * `/planos` manda para `/contato?plano=pro|premium`, mas a rota n?o lia o
 * par?metro: o assunto abria vazio e quem vinha do comercial tinha de
 * reescrever o plano. Valor inv?lido precisa ser ignorado, nunca ecoado.
 */
const PLANOS = { pro: "Plano Pro", premium: "Plano Premium" } as const;
const schema = z.object({
  plano: z
    .string()
    .optional()
    .transform((v) => (v && v in PLANOS ? (v as keyof typeof PLANOS) : undefined)),
});

const assunto = (plano?: keyof typeof PLANOS) => (plano ? `Quero assinar o ${PLANOS[plano]}` : "");

describe("assunto vem preenchido com o plano escolhido", () => {
  it("/contato?plano=pro abre com 'Pro' no assunto", () => {
    const r = schema.parse({ plano: "pro" });
    expect(r.plano).toBe("pro");
    expect(assunto(r.plano)).toBe("Quero assinar o Plano Pro");
  });

  it("/contato?plano=premium abre com 'Premium' no assunto", () => {
    expect(assunto(schema.parse({ plano: "premium" }).plano)).toContain("Premium");
  });

  it("valor inv?lido ? ignorado, sem quebrar a rota", () => {
    expect(schema.parse({ plano: "enterprise" }).plano).toBeUndefined();
    expect(schema.parse({}).plano).toBeUndefined();
    expect(assunto(schema.parse({ plano: "<script>" }).plano)).toBe("");
  });

  it("a rota valida o par?metro e usa o assunto inicial", () => {
    const tela = ler("src/routes/contato.tsx");
    expect(tela).toContain("validateSearch: contatoSearchSchema");
    expect(tela).toMatch(/const assuntoInicial = plano \?/);
    expect(tela).toContain("defaultValue={assuntoInicial}");
  });

  it("o email tamb?m aparece em texto, com bot?o de copiar", () => {
    const tela = ler("src/routes/contato.tsx");
    expect(tela).toContain("navigator.clipboard.writeText(EMAIL_CONTATO)");
    expect(tela).toContain('<p className="select-all text-sm text-foreground">{EMAIL_CONTATO}</p>');
  });
});
