import { describe, expect, it } from "vitest";
import {
  dicaDeSenha,
  evaluatePasswordStrength,
  newPasswordSchema,
  NOTA_MINIMA_SENHA,
  passwordSchema,
} from "@/lib/auth-form";

describe("E047 — senha fraca no cadastro", () => {
  it("12345678 é recusada ao escolher uma senha nova", () => {
    const r = newPasswordSchema.safeParse("12345678");
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/Senha fraca/);
  });

  it("12345678 continua aceita no campo de login (quem já tem a conta precisa entrar)", () => {
    expect(passwordSchema.safeParse("12345678").success).toBe(true);
  });

  it("senha boa passa: 12+ caracteres com maiúscula, minúscula, número e símbolo", () => {
    expect(newPasswordSchema.safeParse("Brinde@2027loja").success).toBe(true);
  });

  it("mantém o teto de 72 caracteres do bcrypt", () => {
    const longa = "Aa1!" + "x".repeat(70);
    expect(newPasswordSchema.safeParse(longa).success).toBe(false);
    expect(longa.length).toBe(74);
    expect(newPasswordSchema.safeParse("Aa1!" + "x".repeat(68)).success).toBe(true);
  });

  it("a nota mínima é a mesma que a barra mostra como Boa", () => {
    expect(NOTA_MINIMA_SENHA).toBe(3);
    expect(evaluatePasswordStrength("Brinde@2027loja").score).toBeGreaterThanOrEqual(3);
    expect(evaluatePasswordStrength("12345678").score).toBeLessThan(3);
  });

  it("a dica diz o que falta", () => {
    expect(dicaDeSenha("12345678")).toMatch(/maiúsculas|símbolo/);
    expect(dicaDeSenha("Brinde@2027loja")).toBe("aumente o tamanho da senha");
  });
});
