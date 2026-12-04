/**
 * Identificação do IP do cliente para rate limit dos endpoints públicos.
 *
 * O jeito ingênuo — `x-forwarded-for.split(",")[0]` — usa justamente a parte
 * do header que o CLIENTE escreve. XFF é uma lista em que cada proxy APENDA o
 * endereço que viu: o primeiro elemento é o que o cliente mandou (forjável à
 * vontade) e o último é o que o proxy mais próximo de nós observou.
 *
 * Com a chave forjável, o rate limit deixa de existir: basta mandar um
 * `X-Forwarded-For` diferente em cada requisição para ter cota infinita. Pior,
 * dá para escolher a chave de outra pessoa e queimar a cota dela.
 *
 * Ordem adotada, da mais confiável para a menos:
 *   1. `cf-connecting-ip` — escrito pela Cloudflare, que descarta o valor que
 *      o cliente tenha mandado nesse header;
 *   2. `x-real-ip` — escrito pelo proxy reverso (nginx e afins);
 *   3. ÚLTIMO elemento do `x-forwarded-for` — o que o proxy mais próximo viu;
 *   4. "unknown" — um balde compartilhado, conservador de propósito: na dúvida
 *      é melhor limitar demais que de menos.
 *
 * Valor que não tem forma de IP é descartado, para um header lixo não virar
 * chave nova de balde a cada requisição.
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

export function getClientIp(request: Request): string {
  const h = request.headers;

  const direct = h.get("cf-connecting-ip") ?? h.get("x-real-ip");
  if (direct && pareceIp(direct)) return direct.trim();

  const xff = h.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    // Último elemento: o único que não foi escrito pelo cliente.
    const last = parts[parts.length - 1];
    if (last && pareceIp(last)) return last;
  }

  return "unknown";
}
