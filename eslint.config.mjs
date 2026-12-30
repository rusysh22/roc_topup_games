import nextConfig from "eslint-config-next/core-web-vitals";
import prettierConfig from "eslint-config-prettier/flat";

/** @type {import("eslint").Linter.Config[]} */
const config = [
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/out/**",
      "**/dist/**",
      "**/coverage/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "apps/web/src/generated/**",
      "**/*.d.ts",
      "design/item-art/**",
    ],
  },
  ...nextConfig,
  prettierConfig,
  {
    // Proyek memakai App Router (`apps/web/src/app`), bukan `pages/`.
    // Dimatikan global agar aturan tidak mencari folder `pages` di root workspace.
    rules: {
      "@next/next/no-html-link-for-pages": "off",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default config;
