import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

/**
 * Configuração isolada de testes: não carrega os plugins do app (TanStack
 * Router/Start), que dependem de geração de rotas e não têm papel nos testes
 * unitários de lógica pura.
 */
export default defineConfig({
  resolve: {
    alias: { "@": resolve(import.meta.dirname, "./src") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Os contratos HTTP buscam rotas reais no `vite dev`; a primeira visita a
    // uma rota compila no meio do teste e passa dos 5s padrao, o que aparecia
    // como falha intermitente conforme a ordem de execucao.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
