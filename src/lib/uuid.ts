/**
 * Um `$id` de rota só pode ir para o banco depois de passar aqui.
 *
 * Colunas `id` são `uuid`: mandar `"x"` no `.eq("id", …)` faz o Postgres
 * responder `22P02 invalid input syntax for type uuid`, e o loader trata erro
 * de consulta como falha de servidor — a rota devolvia **500** em
 * `/produto/x` em vez de 404. Crawler, link truncado ou URL digitalizada à mão
 * caem exatamente nesse caso.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_RE.test(value);
}

/** Versão canônica (minúscula) ou `null` quando não é UUID válido. */
export function asUuid(value: string | null | undefined): string | null {
  return isUuid(value) && typeof value === "string" ? value.toLowerCase() : null;
}
