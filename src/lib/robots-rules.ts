/**
 * Converte uma regra `Disallow:` do robots.txt em RegExp.
 *
 * A semântica do protocolo (RFC 9309) é prefixo + `*` (qualquer sequência) +
 * `$` (fim da URL). Comparar por `startsWith(regra)` só cobre a forma literal:
 * `/*?*utm_` passava batido e uma URL bloqueada por ela era lida como livre.
 */
export function robotsRuleToRegExp(rule: string): RegExp {
  const anchored = rule.endsWith("$");
  const body = anchored ? rule.slice(0, -1) : rule;
  const escaped = body.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}${anchored ? "$" : ""}`, "i");
}
