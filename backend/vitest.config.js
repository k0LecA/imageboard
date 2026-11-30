import { defineConfig } from "vitest/config";
import { existsSync } from "node:fs";

if (existsSync(".env.test")) {
  process.loadEnvFile(".env.test");
}

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json"],
    },

    projects: [
      {
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.js"],
        },
      },
      {
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.js"],
        },
      },
    ],
  },
});
