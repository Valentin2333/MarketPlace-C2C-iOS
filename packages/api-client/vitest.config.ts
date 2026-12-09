import { defineConfig } from "vitest/config";

const sourceConditions = [
  "@marketplace/source",
  "module",
  "node",
  "development|production",
];

export default defineConfig({
  resolve: { conditions: sourceConditions },
  ssr: { resolve: { conditions: sourceConditions } },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text-summary", "text"],
      thresholds: {
        "src/*.ts": { lines: 80 },
      },
    },
  },
});
