import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
// CORREÇÃO: Importamos o defineConfig do vitest/config, e não do vite
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.spec.{ts,tsx}"],
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      // Filtra código gerado automaticamente pelo Codegen, contratos puros de tipos e bootstrap,
      // preservando o padrão do Vitest 4 (sem forçar `include` sobre páginas Stand By da Fase 2).
      exclude: ["src/gql/**", "**/*.types.ts", "**/*.d.ts", "src/main.tsx"],
    },
  },
});
