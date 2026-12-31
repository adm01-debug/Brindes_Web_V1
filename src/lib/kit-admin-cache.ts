/**
 * Chaves de cache que a administração de kits precisa invalidar.
 *
 * A vitrine `/kit/<slug>` guarda os itens sob `["kit-items", kitId]` com
 * `staleTime` de 5 minutos (`src/routes/kit.$slug.tsx`). Invalidar uma chave
 * que ninguém consulta (`["kit-detail"]`) deixava o admin olhar o item novo e
 * a vitrine continuar com o antigo. Este módulo é a fonte única da lista,
 * provada pelo teste `kit-admin-cache.test.ts`.
 */
export function chavesImpactadasPorKit(kitSlug?: string): string[][] {
  const chaves: string[][] = [["admin-kits"], ["kits-active"], ["kit-items"]];
  if (kitSlug) chaves.push(["kit", kitSlug]);
  return chaves;
}
