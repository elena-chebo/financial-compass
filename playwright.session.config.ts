import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "session.spec.ts",
  outputDir: "test-results/session",
  use: { baseURL: "http://127.0.0.1:5198" },
  webServer: {
    command:
      '"' +
      process.execPath +
      '" node_modules/vite/bin/vite.js --mode test --host 127.0.0.1 --port 5198 --strictPort',
    env: {
      VITE_SUPABASE_URL: "https://annual.invalid",
      VITE_SUPABASE_ANON_KEY: "test-public",
    },
    url: "http://127.0.0.1:5198",
  },
});
