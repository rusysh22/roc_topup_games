import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Integrasi (butuh Postgres) dijalankan terpisah: `npm run test:integration`.
    exclude: ["tests/e2e/**", "tests/integration/**", "**/node_modules/**"],
    reporters: ["default"],
    passWithNoTests: false,
  },
});
