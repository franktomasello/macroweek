import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Empty-app config — no test files yet. The first real suite is Phase 2's
// week.ts TZ matrix (see VALIDATION.md Wave 0 Requirements).
export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "jsdom",
  },
});
