import { defineConfig, devices } from "@playwright/test";

const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  workers: isCi ? 1 : undefined,
  reporter: isCi ? "list" : [["list"], ["html", { open: "never" }]],
  use: {
    // Usa porta dedicada (4173) para não colidir com o `npm run dev` (5173)
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npx vite --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173/login",
    reuseExistingServer: !isCi,
    timeout: 60000,
    // Variáveis determinísticas garantem execução mesmo sem `.env.local` (ex.: CI)
    env: {
      VITE_API_URL: "http://127.0.0.1:4173/graphql",
      VITE_SUPABASE_URL: "https://e2e-mock.supabase.co",
      VITE_SUPABASE_ANON_KEY: "e2e-mock-anon-key",
    },
  },
});
