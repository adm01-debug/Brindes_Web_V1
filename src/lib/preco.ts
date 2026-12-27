/**
 * Leitura de preço digitado em português do Brasil — a ÚNICA função que a
 * tela usa para virar número. Antes cada campo fazia `replace(",", ".")`, o
 * que lê "1.500" como 1,50 (um real e cinquenta) e publica um produto de
 * mil e quinhentos por R$ 1,50.
 *
 * Regras (as mesmas do campo de quantidade, que já descartava o ponto de
 * milhar):
 *   - "." é SEMPRE separador de milhar;
 *   - "," é SEMPRE separador decimal;
 *   - sem vírgula, "1.500" e "1500" valem mil e quinhentos;
 *   - "1.500,50" e "1500,5" valem mil e quinhentos e cinquenta centavos;
 *   - "12.90" (jeito antigo do placeholder) vale doze e noventa, porque um
 *     ponto seguido de exatamente duas casas no fim não é milhar.
 *
 * Número digitado com ambiguidade de verdade (mais de uma vírgula, letras,
 * dois pontos decimais) vira `NaN` — a validação recusa e o vendedor vê a
 * mensagem, em vez de gravar um preço inventado.
 */
export function parsePrecoBR(raw: string): number {
  const texto = raw.replace(/R\$/gi, "").replace(/\s|\u00a0/g, "");
  if (texto === "") return Number.NaN;
  const neg = texto.startsWith("-") ? -1 : 1;
  const corpo = texto.replace(/^[-+]/, "");

  if (!/^[0-9.,]+$/.test(corpo)) return Number.NaN;

  const partes = corpo.split(",");
  if (partes.length > 2) return Number.NaN;

  let inteiro: string;
  let decimal: string | null;
  if (partes.length === 2) {
    inteiro = partes[0];
    decimal = partes[1];
    // "1.234.567" antes da vírgula: todos os pontos são milhar.
    if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(inteiro)) return Number.NaN;
    if (!/^\d+$/.test(decimal)) return Number.NaN;
    inteiro = inteiro.replace(/\./g, "");
  } else {
    const pontos = corpo.split(".");
    if (pontos.length === 1) {
      inteiro = pontos[0];
      decimal = null;
      if (!/^\d+$/.test(inteiro)) return Number.NaN;
    } else {
      // Um ponto ou é milhar ("1.500") ou é decimal no jeito antigo
      // ("12.90"). Pontos múltiplos só podem ser milhar.
      const ultimo = pontos[pontos.length - 1];
      const todosMilhar =
        pontos
          .slice(0, -1)
          .every((p, i) => (i === 0 ? p.length >= 1 && p.length <= 3 : p.length === 3)) &&
        /^\d+$/.test(ultimo ?? "");
      if (ultimo.length === 2 && pontos.length === 2 && pontos[0].length >= 1) {
        inteiro = pontos[0];
        decimal = ultimo;
        if (!/^\d+$/.test(inteiro)) return Number.NaN;
      } else if (todosMilhar && ultimo.length === 3) {
        inteiro = pontos.join("");
        decimal = null;
      } else {
        return Number.NaN;
      }
    }
  }

  const valor = Number(`${inteiro}.${decimal ?? "0"}`);
  if (!Number.isFinite(valor)) return Number.NaN;
  return neg * valor;
}

/**
 * Mesma leitura para CAMPOS DE TEXTO DE PREÇO: string vazia vira `null`
 * (campo em branco é "sem preço", não zero), texto inválido vira `NaN`.
 */
export function precoDoCampo(raw: string): number | null {
  if (raw.trim() === "") return null;
  return parsePrecoBR(raw);
}

/**
 * O inverso de `precoDoCampo`: valor do banco -> texto do campo ("12,90"). Todo
 * preço carregado para edição passa por aqui. `String(12.9)` dá "12.9", que a
 * leitura acima recusa — e o produto não salvava nem sem mexer no preço.
 *
 * Completa duas casas, mas nunca corta: `promo_price` é `numeric` sem escala e
 * pode ter 3 casas gravadas; 0.125 vira "0,125" e volta 0.125.
 */
export function precoParaCampo(valor: number | string | null | undefined): string {
  if (valor == null || valor === "") return "";
  const [inteiro, decimal = ""] = String(valor).split(".");
  return `${inteiro},${decimal.padEnd(2, "0")}`;
}

/** Texto de conferência: "R$ 1.500,50". `null` quando o campo está vazio ou inválido. */
export function precoEntendidoBR(raw: string): string | null {
  const valor = precoDoCampo(raw);
  if (valor == null || !Number.isFinite(valor)) return null;
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
}
