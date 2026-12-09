import { describe, expect, it } from "vitest";
import { pickGoogleOauthMode } from "./google-oauth";

describe("pickGoogleOauthMode", () => {
  it("usa o Supabase quando o provider google está habilitado", () => {
    expect(pickGoogleOauthMode({ external: { google: true, email: true } })).toBe("supabase");
  });

  it("mantém o Lovable quando o provider google está desabilitado", () => {
    expect(pickGoogleOauthMode({ external: { google: false, email: true } })).toBe("lovable");
  });

  it("cai no Lovable sem settings legíveis", () => {
    expect(pickGoogleOauthMode(null)).toBe("lovable");
    expect(pickGoogleOauthMode({})).toBe("lovable");
    expect(pickGoogleOauthMode({ external: {} })).toBe("lovable");
  });
});
