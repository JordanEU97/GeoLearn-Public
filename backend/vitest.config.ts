// Vitest config - runs tests from src/__tests__/ against .ts source

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/__tests__/**/*.test.ts"],
    globals: false,
  },
});
