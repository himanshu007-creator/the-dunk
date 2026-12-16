import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * There was no vitest config, because the only test suite used relative
 * imports and never needed one. The moment a test imported something that
 * reaches the app's own modules, "@/..." resolved to a missing npm package
 * rather than to src/, and the suite failed at import time with a message
 * about a package nobody had ever tried to install.
 *
 * One alias, matching tsconfig.json's paths, so a test can import the same
 * way everything else in the project does.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
