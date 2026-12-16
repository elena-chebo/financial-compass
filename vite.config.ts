import { defineConfig } from "vite";
export default defineConfig({
  optimizeDeps: { include: ["jspdf"] },
  server: { watch: { ignored: ["**/test-results/**"] } },
  test: { include: ["tests/**/*.test.ts"] },
} as any);
