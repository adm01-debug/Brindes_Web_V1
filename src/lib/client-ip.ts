/**
 * Identifica??o do IP do cliente para rate limit dos endpoints p?blicos.
 *
 * XFF ? uma lista em que cada proxy APENDA o endere?o que viu: o primeiro
 * elemento ? o que o cliente mandou (forj?vel ? vontade) e o ?ltimo ? o que o
 * proxy mais pr?ximo de n?s observou. Usar o primeiro d? cota infinita a quem
 * troca o header e permite queimar a cota de outra pessoa.
 *
 * O site roda na Vercel. L? os cabe?alhos que a borda/plataforma escreveu
 * depois de receber a requisi??o, nesta ordem:
 *   1. `x-vercel-forwarded-for` (o primeiro elemento ? o IP que a Vercel viu);
 *   2. `x-real-ip` (proxy reverso);
 *   3. `cf-connecting-ip`, SOMENTE com TRUST_CF_CONNECTING_IP=1 (Cloudflare na
 *      frente). Sem a flag, esse cabe?alho ? escrito pelo cliente e n?o vale;
 *   4. ?LTIMO elemento do `x-forwarded-for` ? o que o proxy mais pr?ximo viu;
 *   5. "unknown" ? balde compartilhado, conservador de prop?sito: na d?vida
 *      ? melhor limitar demais que de menos.
 *
 * Valor que n?o tem forma de IP ? descartado, para um header lixo n?o virar
 * chave nova de balde a cada requisi??o.
 */

const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
const IPV6 = /^[0-9a-f:]+$/i;

function pareceIp(value: string): boolean {
  const v = value.trim();
  if (v.length === 0 || v.length > 45) return false;
  if (IPV4.test(v)) return v.split(".").every((o) => Number(o) <= 255);
  // IPv6 só pela forma: precisa de pelo menos dois ':' e nada fora do alfabeto.
  return v.includes("::") || (IPV6.test(v) && (v.match(/:/g)?.length ?? 0) >= 2);
}

/**
 * `cf-connecting-ip` s? ? confi?vel quando a Cloudflare est? na frente do site.
 * O site roda na Vercel, onde esse cabe?alho chega como o cliente o mandou: por
 * isso s? ? lido com esta vari?vel de ambiente expl?cita (ex.: "1").
 */
function confiaNaCloudflare(): boolean {
  const v = process.env.TRUST_CF_CONNECTING_IP?.trim().toLowerCase();
  return v === "1" || v === "true" || v === "sim";
}

export function getClientIp(request: Request): string {
  const h = request.headers;

  // Ordem: o que a plataforma/proxy escreveu depois que o cliente mandou a
  // requisi??o. `x-vercel-forwarded-for` e `x-real-ip` s?o escritos pela
  // borda; `cf-connecting-ip` s? vale com a flag acima.
  const candidatos: Array<string | null | undefined> = [
    h.get("x-vercel-forwarded-for")?.split(",")[0],
    h.get("x-real-ip"),
    confiaNaCloudflare() ? h.get("cf-connecting-ip") : null,
  ];
  for (const c of candidatos) {
    if (c && pareceIp(c)) return c.trim();
  }

  const xff = h.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    // ?ltimo elemento: o ?nico que n?o foi escrito pelo cliente.
    const last = parts[parts.length - 1];
    if (last && pareceIp(last)) return last;
  }

  return "unknown";
}
