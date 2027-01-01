import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// include is explicit: the gate tests live in scripts/ (their fixtures hold
// strings the gates ban from src/) and would be skipped silently otherwise if it
// named src/ alone. It also keeps Vitest out of the later e2e/ folder.
export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
  },
});
