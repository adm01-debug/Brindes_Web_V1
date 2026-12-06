/**
 * Embedding lexical determinístico — a peça que faltava na busca semântica.
 *
 * A migration `20260802120917` criou `product_embeddings` (vector(1536)),
 * índice HNSW e a RPC `match_products`, mas **nada gerava embedding**: a tabela
 * nasceu vazia e a feature ficou pela metade. `semanticSearchProducts` existia
 * com esse nome e, por dentro, chamava a RPC textual `search_products`.
 *
 * Aqui o vetor é construído sem provedor externo, sem chave e sem custo por
 * token: cada texto vira uma soma ponderada de `hash(token)`, normalizada para
 * a esfera unitária. Como a similaridade usada pela RPC é o cosseno
 * (`<=>`), dois textos parecidos caem perto.
 *
 * Limite honesto desta escolha, para não vender o que ela não é: isto é
 * similaridade LEXICAL, não semântica no sentido de "sinônimo". `caneca` e
 * `xícara` só se aproximam se as palavras forem compartilhadas, porque o
 * hashing não aprende relação entre termos. Para similaridade de verdade
 * (sinônimos, paráfrase) é preciso um modelo de embedding e uma chave de API —
 * decisão de custo do dono. O vetor tem 1536 dimensões para casar com o schema
 * já aplicado; trocar o gerador depois exige só regravar a tabela, o contrato
 * de `match_products` não muda.
 */

export const EMBEDDING_DIMENSIONS = 1536;

/**
 * Normaliza para busca: minúsculas, sem acento, só letras e números.
 * Sem isto `Copo` e `copo` geram vetores diferentes.
 */
export function normalizeForEmbedding(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** FNV-1a de 32 bits: rápido, estável entre runtimes e sem dependência. */
function fnv1a(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Gera o vetor de um texto.
 *
 * Cada token (e cada par de tokens adjacentes, com peso menor, para capturar um
 * pouco da ordem) soma +1 e -1 em duas posições derivadas do hash. O sinal
 * oposto reduz colisões: dois tokens diferentes que caem na mesma posição
 * tendem a se anular, em vez de inflar a similaridade de um com o outro.
 */
export function embedText(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  const tokens = normalizeForEmbedding(text).split(" ").filter(Boolean);

  if (tokens.length === 0) return vector;

  const add = (token: string, weight: number) => {
    const hash = fnv1a(token);
    const index = hash % EMBEDDING_DIMENSIONS;
    const sign = (hash >>> 16) % 2 === 0 ? weight : -weight;
    vector[index] += sign;
  };

  for (const token of tokens) add(token, 1);
  for (let i = 0; i < tokens.length - 1; i += 1) add(`${tokens[i]} ${tokens[i + 1]}`, 0.5);

  // Normaliza para a esfera unitária: o cosseno passa a depender só do ângulo.
  let norm = 0;
  for (const value of vector) norm += value * value;
  norm = Math.sqrt(norm);

  if (norm === 0) return vector;
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i += 1) vector[i] /= norm;

  return vector;
}

/**
 * Texto indexado de um produto. Inclui nome, descrições, material e categoria
 * porque é nesse vocabulário que o comprador busca ("caneca de porcelana").
 */
export function productEmbeddingContent(product: {
  name: string;
  short_description?: string | null;
  description?: string | null;
  material?: string | null;
  category_name?: string | null;
}): string {
  return [
    product.name,
    product.short_description,
    product.material,
    product.category_name,
    product.description,
  ]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .slice(0, 8000);
}
