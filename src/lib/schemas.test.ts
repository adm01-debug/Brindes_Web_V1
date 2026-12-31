import { describe, expect, it } from "vitest";
import {
  companySchema,
  leadSchema,
  productSchema,
  sampleRequestSchema,
  submitQuoteCartResultSchema,
} from "./schemas";

const leadBase = {
  name: "Maria Souza",
  email: "maria@exemplo.com",
  message: "Gostaria de um orçamento para 500 canecas personalizadas.",
  quantity: 500,
};

describe("leadSchema — telefone", () => {
  it("aceita vazio e ausente (campo opcional)", () => {
    expect(leadSchema.safeParse({ ...leadBase, phone: "" }).success).toBe(true);
    expect(leadSchema.safeParse(leadBase).success).toBe(true);
  });

  it("aceita os formatos que o brasileiro digita", () => {
    for (const t of ["(11) 99999-9999", "+55 11 99999-9999", "1199999999", "11 9999 9999"]) {
      expect(leadSchema.safeParse({ ...leadBase, phone: t }).success, t).toBe(true);
    }
  });

  it("recusa letra, que o CHECK do banco também recusa", () => {
    // O ponto do espelhamento: antes isso passava no formulário e estourava no
    // banco com erro genérico, sem dizer qual campo corrigir.
    const r = leadSchema.safeParse({ ...leadBase, phone: "ligue pra mim" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/apenas números/);
  });

  it("recusa telefone curto demais, inclusive só com espaços colapsados", () => {
    expect(leadSchema.safeParse({ ...leadBase, phone: "1234" }).success).toBe(false);
    // "1 1 1 1" colapsa para "1 1 1 1" (7 caracteres) — menos que o mínimo.
    expect(leadSchema.safeParse({ ...leadBase, phone: "1 1 1 1" }).success).toBe(false);
  });
});

describe("productSchema — limites de dinheiro", () => {
  const base = {
    name: "Caneca de porcelana",
    sku: null,
    category_id: null,
    short_description: null,
    description: null,
    price_on_request: false,
    material: null,
    dimensions: null,
    colors: null,
    min_order_quantity: null,
    production_time_days: null,
    customization_options: null,
    is_active: true,
    promo_price: null,
    is_clearance: false,
    is_unusual: false,
    video_url: null,
  };

  it("aceita preço com duas casas", () => {
    expect(productSchema.safeParse({ ...base, price: 12.9 }).success).toBe(true);
    expect(productSchema.safeParse({ ...base, price: 0 }).success).toBe(true);
  });

  it("recusa preço acima do que a coluna NUMERIC(10,2) guarda", () => {
    // Antes passava aqui e explodia no banco com "numeric field overflow".
    const r = productSchema.safeParse({ ...base, price: 100_000_000 });
    expect(r.success).toBe(false);
  });

  it("recusa centavos extras em vez de arredondar em silêncio", () => {
    const r = productSchema.safeParse({ ...base, price: 10.999 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/duas casas/);
  });

  it("promo_price aceita mais casas decimais (registro legado editável)", () => {
    // A coluna é `numeric` sem precisão: exigir 2 casas faria a EDIÇÃO de um
    // produto antigo falhar só por recarregar o valor do banco.
    expect(productSchema.safeParse({ ...base, price: 100, promo_price: 99.999 }).success).toBe(
      true,
    );
  });

  it("sku é opcional, mas recusa referência longa demais", () => {
    // A coluna `products.sku` alimenta o `sku` do JSON-LD do produto. Antes
    // existia no banco e nenhum formulário a preenchia.
    expect(productSchema.safeParse({ ...base, price: 10 }).success).toBe(true);
    expect(productSchema.safeParse({ ...base, price: 10, sku: "PR-1234" }).success).toBe(true);
    expect(productSchema.safeParse({ ...base, price: 10, sku: "" }).success).toBe(true);
    const r = productSchema.safeParse({ ...base, price: 10, sku: "x".repeat(61) });
    expect(r.success).toBe(false);
  });
});

describe("sampleRequestSchema", () => {
  const base = { ...leadBase, shipping_address: "Rua das Flores, 100", shipping_city: "Campinas" };

  it("aceita pedido completo", () => {
    expect(sampleRequestSchema.safeParse(base).success).toBe(true);
  });

  it("recusa endereço curto — a empresa precisa saber para onde enviar", () => {
    expect(sampleRequestSchema.safeParse({ ...base, shipping_address: "a" }).success).toBe(false);
    expect(sampleRequestSchema.safeParse({ ...base, shipping_city: "" }).success).toBe(false);
  });
});

describe("companySchema", () => {
  const base = {
    name: "Promo Brindes",
    tagline: null,
    description: null,
    email: "contato@promobrindes.com.br",
    phone: null,
    whatsapp: null,
    city: null,
    state: null,
    website: null,
    instagram: null,
    facebook: null,
    linkedin: null,
    cnpj: null,
  };

  it("aceita o perfil mínimo", () => {
    expect(companySchema.safeParse(base).success).toBe(true);
  });

  it("recusa email inválido", () => {
    expect(companySchema.safeParse({ ...base, email: "contato@" }).success).toBe(false);
  });

  it("recusa esquema executável no site", () => {
    // `javascript:` acabaria num href da página pública da empresa.
    expect(companySchema.safeParse({ ...base, website: "javascript:alert(1)" }).success).toBe(
      false,
    );
    expect(companySchema.safeParse({ ...base, website: "https://promo.com.br" }).success).toBe(
      true,
    );
  });

  it("rede social aceita handle ou URL", () => {
    expect(companySchema.safeParse({ ...base, instagram: "@promobrindes" }).success).toBe(true);
    expect(
      companySchema.safeParse({ ...base, instagram: "https://instagram.com/promobrindes" }).success,
    ).toBe(true);
    expect(companySchema.safeParse({ ...base, instagram: "não é handle!" }).success).toBe(false);
  });

  // `companies_instagram_fmt` é mais apertado que o de Facebook/LinkedIn (sem
  // hífen, até 50). Sem espelhar, `@promo-brindes` passava na tela e só o banco
  // recusava, com a mensagem genérica de violação de CHECK.
  it("handle do Instagram recusa hífen e acima de 50, como o CHECK do banco", () => {
    expect(companySchema.safeParse({ ...base, instagram: "@promo-brindes" }).success).toBe(false);
    expect(companySchema.safeParse({ ...base, instagram: "@" + "a".repeat(51) }).success).toBe(
      false,
    );
    expect(companySchema.safeParse({ ...base, instagram: "@" + "a".repeat(49) }).success).toBe(
      true,
    );
    // Facebook e LinkedIn seguem aceitando hífen: o CHECK deles permite.
    expect(companySchema.safeParse({ ...base, facebook: "@promo-brindes" }).success).toBe(true);
    expect(companySchema.safeParse({ ...base, linkedin: "@promo-brindes" }).success).toBe(true);
  });

  it("UF tem de ter 2 letras e CNPJ 14 dígitos", () => {
    expect(companySchema.safeParse({ ...base, state: "São Paulo" }).success).toBe(false);
    expect(companySchema.safeParse({ ...base, state: "SP" }).success).toBe(true);
    expect(companySchema.safeParse({ ...base, cnpj: "123" }).success).toBe(false);
    expect(companySchema.safeParse({ ...base, cnpj: "12.345.678/0001-95" }).success).toBe(true);
  });

  it("CNPJ com dígito verificador errado ou repetido é recusado", () => {
    expect(companySchema.safeParse({ ...base, cnpj: "11111111111111" }).success).toBe(false);
    expect(companySchema.safeParse({ ...base, cnpj: "12.345.678/0001-96" }).success).toBe(false);
    expect(companySchema.safeParse({ ...base, cnpj: "11.222.333/0001-81" }).success).toBe(true);
  });
});

describe("leadSchema — departamento", () => {
  it("aceita ausente (campo opcional)", () => {
    expect(leadSchema.safeParse(leadBase).success).toBe(true);
  });

  it("aceita departamento preenchido e apara espaços", () => {
    const r = leadSchema.safeParse({ ...leadBase, department: "  RH  " });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.department).toBe("RH");
  });

  it("recusa departamento acima de 80 caracteres", () => {
    expect(leadSchema.safeParse({ ...leadBase, department: "x".repeat(81) }).success).toBe(false);
  });

  it("propaga o departamento também no pedido de amostra", () => {
    const r = sampleRequestSchema.safeParse({
      ...leadBase,
      department: "Marketing",
      shipping_address: "Av. Paulista, 1000",
      shipping_city: "São Paulo / SP",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.department).toBe("Marketing");
  });
});

describe("schemas — espelham os CHECKs do banco", () => {
  it("leadSchema recusa email acima de 254, como leads_email_format_chk", () => {
    const logo = `${"a".repeat(243)}@exemplo.com`; // 255 caracteres
    expect(logo.length).toBe(255);
    expect(leadSchema.safeParse({ ...leadBase, email: logo }).success).toBe(false);
  });

  it("leadSchema recusa telefone acima de 20, como leads_phone_format_chk", () => {
    const longo = "+55 (11) 99999-9999 ramal";
    expect(longo.length).toBeGreaterThan(20);
    expect(leadSchema.safeParse({ ...leadBase, phone: longo }).success).toBe(false);
    expect(leadSchema.safeParse({ ...leadBase, phone: "+55 (11) 99999-999" }).success).toBe(true);
  });

  it("leadSchema recusa quantidade acima de 1 milhão, como leads_quantity_range_chk", () => {
    expect(leadSchema.safeParse({ ...leadBase, quantity: 1_000_001 }).success).toBe(false);
    expect(leadSchema.safeParse({ ...leadBase, quantity: 1_000_000 }).success).toBe(true);
  });

  it("productSchema aceita prazo de produção 0, como products_prodtime_nonneg", () => {
    // Produto de pronta entrega tem 0 no banco; exigir > 0 impedia até de
    // reeditar o cadastro sem alterar o prazo.
    const base = {
      name: "Caneca de porcelana",
      sku: null,
      category_id: null,
      short_description: null,
      description: null,
      price: 19.9,
      price_on_request: false,
      material: null,
      dimensions: null,
      colors: null,
      min_order_quantity: 10,
      production_time_days: 0,
      customization_options: null,
      is_active: true,
      promo_price: null,
      is_clearance: false,
      is_unusual: false,
      video_url: null,
    };
    expect(productSchema.safeParse(base).success).toBe(true);
    expect(productSchema.safeParse({ ...base, production_time_days: -1 }).success).toBe(false);
  });

  it("sampleRequestSchema entrega endereço já normalizado ao banco", () => {
    const r = sampleRequestSchema.safeParse({
      ...leadBase,
      shipping_address: "  Av.  Paulista,  1000  ",
      shipping_city: "  São Paulo  ",
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.shipping_address).toBe("Av.  Paulista,  1000");
      expect(r.data.shipping_city).toBe("São Paulo");
    }
  });
});

describe("submitQuoteCartResultSchema — retorno de submit_quote_cart (TIP-04)", () => {
  it("aceita as contagens devolvidas pela função", () => {
    expect(submitQuoteCartResultSchema.parse({ leads_created: 2, companies_notified: 1 })).toEqual({
      leads_created: 2,
      companies_notified: 1,
    });
  });

  it("recusa formato vazio em vez de virar 0 empresas", () => {
    expect(() => submitQuoteCartResultSchema.parse({})).toThrow();
  });

  it("recusa contagem que não é número", () => {
    expect(() =>
      submitQuoteCartResultSchema.parse({ leads_created: "2", companies_notified: 1 }),
    ).toThrow();
  });
});
