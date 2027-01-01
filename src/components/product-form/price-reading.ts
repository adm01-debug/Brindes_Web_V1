import { precoEntendidoBR } from "@/lib/preco";

/** Texto de conferência do campo de preço (E158): "R$ 1.500,00" ou null. */
export function precioLeitura(valor: string | undefined): string | null {
  return precoEntendidoBR(valor ?? "");
}
