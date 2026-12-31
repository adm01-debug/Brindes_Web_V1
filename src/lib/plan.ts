export type CompanyPlan = "free" | "pro" | "premium";

export function isFeatured(plan: CompanyPlan | null | undefined, featuredUntil?: string | null) {
  if (!plan || plan === "free") return false;
  if (!featuredUntil) return true;
  return new Date(featuredUntil).getTime() > Date.now();
}

/** Plano legível para o visitante: `premium` -> "Premium". Vazio para free/nulo. */
export function planLabel(plan: CompanyPlan | string | null | undefined): string {
  if (!plan || plan === "free") return "";
  return plan === "premium" ? "Premium" : "Pro";
}

const FUSO_SP = "America/Sao_Paulo";

/**
 * Data (AAAA-MM-DD) no fuso de São Paulo, não em UTC.
 *
 * O admin gravava "31/01" como `new Date("2026-01-31T23:59:59")` (hora local do
 * navegador) e lia com `toISOString().slice(0,10)` (UTC): para quem está a
 * leste de Greenwich o fim do dia em São Paulo é o dia seguinte no UTC, e o
 * campo `input[type=date]` voltava como 01/02 (ou 31/01 virava 30/01).
 * Um `featured_until` sem hora (só a data) é interpretado como o fim daquele
 * dia em São Paulo.
 */
export function dataNoFusoSP(valor: string | Date | null | undefined): string {
  if (!valor) return "";
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  const partes = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_SP,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const pega = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  return `${pega("year")}-${pega("month")}-${pega("day")}`;
}

/** Fim do dia (23:59:59) em São Paulo para uma data AAAA-MM-DD, em ISO UTC. */
export function fimDoDiaSP(data: string): string | null {
  if (!data) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!m) return null;
  const iso = new Date(`${data}T23:59:59-03:00`);
  return Number.isNaN(iso.getTime()) ? null : iso.toISOString();
}
