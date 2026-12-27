import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Abrir um produto que já existe e salvar. O repositório não tem DOM nos testes,
 * então o formulário REAL roda em duas renderizações: a primeira coleta os
 * `useEffect` (a carga de faixas e variações), a segunda já enxerga o que eles
 * gravaram no estado. O envio é o `handleSubmit` de verdade, e o Supabase é
 * trocado por um gravador — a prova é sobre o que SAI da tela.
 */
type Gravacao = { tabela: string; acao: "update" | "insert"; dados: unknown };

const h = vi.hoisted(() => ({
  estado: [] as unknown[],
  indice: 0,
  efeitos: [] as (() => unknown)[],
  linhas: {} as Record<string, unknown[]>,
  gravacoes: [] as Gravacao[],
  erros: [] as string[],
  form: null as null | { setValue: (campo: string, valor: string) => void },
  enviar: null as null | (() => Promise<void>),
}));

vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  const useState = (inicial: unknown) => {
    const i = h.indice++;
    if (!(i in h.estado)) h.estado[i] = typeof inicial === "function" ? inicial() : inicial;
    const gravar = (v: unknown) => {
      h.estado[i] = typeof v === "function" ? v(h.estado[i]) : v;
    };
    return [h.estado[i], gravar];
  };
  return { ...real, useState, useEffect: (fn: () => unknown) => void h.efeitos.push(fn) };
});

vi.mock("react-hook-form", async (original) => {
  const real = await original<typeof import("react-hook-form")>();
  const useForm = (opcoes: Parameters<typeof real.useForm>[0]) => {
    const form = real.useForm(opcoes);
    h.form = form as unknown as typeof h.form;
    const handleSubmit = ((fn: Parameters<typeof form.handleSubmit>[0]) => {
      const enviar = form.handleSubmit(fn);
      h.enviar = () => enviar();
      return enviar;
    }) as typeof form.handleSubmit;
    return { ...form, handleSubmit };
  };
  return { ...real, useForm };
});

vi.mock("@/integrations/supabase/client", () => {
  const from = (tabela: string) => {
    let resposta: { data: unknown; error: null } = { data: h.linhas[tabela] ?? [], error: null };
    const gravar = (acao: Gravacao["acao"]) => (dados: unknown) => {
      h.gravacoes.push({ tabela, acao, dados });
      resposta = { data: { id: "p1" }, error: null };
      return consulta;
    };
    const consulta: Record<string, unknown> = {
      update: gravar("update"),
      insert: gravar("insert"),
      then: (ok: (r: typeof resposta) => unknown) => Promise.resolve(resposta).then(ok),
    };
    for (const m of ["select", "eq", "order", "delete", "single"]) consulta[m] = () => consulta;
    return consulta;
  };
  return { supabase: { from, rpc: () => Promise.resolve({ data: null, error: null }) } };
});

vi.mock("sonner", () => ({
  toast: { error: (m: string) => void h.erros.push(m), success: () => {}, warning: () => {} },
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [] }),
  useQueryClient: () => ({ invalidateQueries: () => Promise.resolve() }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => () => {} }));
vi.mock("@/components/facets-picker", () => ({ FacetsPicker: () => null }));
vi.mock("@/components/commemorative-dates-picker", () => ({
  CommemorativeDatesPicker: () => null,
  MAX_DATES_PER_PRODUCT: 10,
}));

import { ProductForm } from "@/components/product-form";

const PRODUTO = {
  name: "Caneca de cerâmica",
  price: 100 as number | null,
  price_on_request: false,
  promo_price: null as number | null,
  is_active: true,
  is_clearance: false,
  is_unusual: false,
};

async function abrir(initial: typeof PRODUTO) {
  const renderizar = () => {
    h.indice = 0;
    h.efeitos = [];
    return renderToString(
      createElement(ProductForm, { companyId: "e1", productId: "p1", initial }),
    );
  };
  renderizar();
  for (const efeito of h.efeitos) efeito();
  await new Promise((r) => setTimeout(r, 0));
  return renderizar();
}

const enviado = (tabela: string) => h.gravacoes.find((g) => g.tabela === tabela)?.dados;

beforeEach(() => {
  h.estado = [];
  h.linhas = {};
  h.gravacoes = [];
  h.erros = [];
});

describe("editar produto existente: o preço que sai é o que estava no banco", () => {
  for (const price of [12.9, 8.5, 0.5, 1500.5, 1500, 12.34, 0, null]) {
    it(`preço ${price}: salvar sem mexer em nada`, async () => {
      await abrir({ ...PRODUTO, price });
      await h.enviar!();
      expect(h.erros).toEqual([]);
      expect(enviado("products")).toMatchObject({ name: PRODUTO.name, price });
    });

    it(`preço ${price}: mudar só o nome`, async () => {
      await abrir({ ...PRODUTO, price });
      h.form!.setValue("name", "Caneca nova");
      await h.enviar!();
      expect(h.erros).toEqual([]);
      expect(enviado("products")).toMatchObject({ name: "Caneca nova", price });
    });
  }

  for (const promo_price of [12.9, 0.5, 9.125]) {
    it(`promoção ${promo_price}: salvar sem mexer em nada`, async () => {
      await abrir({ ...PRODUTO, promo_price });
      await h.enviar!();
      expect(h.erros).toEqual([]);
      expect(enviado("products")).toMatchObject({ price: 100, promo_price });
    });
  }

  it("faixas e variações voltam com o mesmo valor, inclusive ajuste negativo e vazio", async () => {
    const faixas = [
      { id: "f1", min_qty: 1, max_qty: 99, unit_price: 12.9 },
      { id: "f2", min_qty: 100, max_qty: 499, unit_price: 8.5 },
      { id: "f3", min_qty: 500, max_qty: null, unit_price: 0.5 },
    ];
    const ajustes = [2.5, -2.5, -0.1, 1500.5, 0, null];
    h.linhas = {
      product_price_tiers: faixas,
      product_variants: ajustes.map((price_adjustment, i) => ({
        id: `v${i}`,
        name: `Cor ${i}`,
        price_adjustment,
      })),
    };
    const html = await abrir({ ...PRODUTO, price: 12.9 });
    expect(html).toContain('value="12,90"');
    expect(html).not.toContain("Não entendi este valor");

    await h.enviar!();
    expect(h.erros).toEqual([]);
    expect(enviado("product_price_tiers")).toEqual(
      faixas.map(({ min_qty, max_qty, unit_price }) => ({
        min_qty,
        max_qty,
        unit_price,
        product_id: "p1",
      })),
    );
    expect(
      (enviado("product_variants") as { price_adjustment: number | null }[]).map(
        (v) => v.price_adjustment,
      ),
    ).toEqual(ajustes);
  });
});
