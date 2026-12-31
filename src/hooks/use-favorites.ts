// E132 (PERF-01): a implementação mora em `src/lib/favorites-cache.ts`, onde
// é testável em node com um QueryClient. Este arquivo mantém o caminho de
// import antigo.
export {
  useFavorites,
  FavoritesMigration,
  favoritesKey,
  fetchRemoteFavorites,
  migrateLocalFavoritesToRemote,
  toggleFavoriteInCache,
  readLocalFavorites,
  writeLocalFavorites,
  clearLocalFavorites,
  FAVORITES_STALE_MS,
  STORAGE_KEY,
  EVENT,
} from "@/lib/favorites-cache";
