import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

/*
 * Abrir a tela de pedidos marcava TODOS os leads como lidos (efeito no
 * carregamento), ent?o o selo "N?o lido" e o contador do painel sumiam sem o
 * vendedor ter aberto pedido nenhum. A marca??o agora ? por a??o.
 */
describe("abrir a lista n?o marca pedido como lido", () => {
  const tela = ler("src/routes/_authenticated/painel.leads.tsx");

  it("a carga da lista n?o chama mais a RPC sozinha", () => {
    expect(tela).not.toContain("autoReadRef");
    expect(tela).not.toMatch(/useEffect\([\s\S]{0,400}mark_leads_read/);
  });

  it("agir em um pedido marca lido pelos campos do pedido", () => {
    // Mudar o status j? passa `read_at`; a RPC s? ? chamada pelo bot?o.
    expect(tela).toMatch(
      /mutation\.mutate\(\{\s*id: lead\.id,\s*patch: \{\s*status: v as LeadStatus,\s*read_at: lead\.read_at \?\? new Date\(\)\.toISOString\(\),/,
    );
  });

  it("existe o bot?o expl?cito 'Marcar todos como lidos' chamando a RPC com os ids", () => {
    expect(tela).toContain("Marcar todos como lidos");
    expect(tela).toMatch(/supabase\.rpc\("mark_leads_read", \{ _ids: ids \}\)/);
    expect(tela).toMatch(
      /const naoLidos = useMemo\(\(\) => \(data \?\? \[\]\)\.filter\(\(l\) => !l\.read_at\)/,
    );
  });

  it("a RPC recebe s? uma vez os n?o lidos da empresa carregada", () => {
    expect(tela).toContain('.eq("company_id", companyId!)');
  });
});

/*
 * Guarda de comportamento da RPC: a tela nova depende de `mark_leads_read`
 * aceitar lista de ids e devolver quantas linhas mudou.
 */
describe("marca??o em lote no servidor", () => {
  it("a migration define a RPC com _ids uuid[] e grants para authenticated", () => {
    const mig = ler("supabase/migrations/20260716171028_54cebf2d-621b-4188-a8c9-1803c94f6559.sql");
    expect(mig).toContain("FUNCTION public.mark_leads_read(_ids uuid[])");
    expect(mig).toContain(
      "GRANT EXECUTE ON FUNCTION public.mark_leads_read(uuid[]) TO authenticated",
    );
  });
});
