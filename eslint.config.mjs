import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),

  // CLAUDE.md § Architecture: "Import chain is one-way: components ->
  // src/lib/db/* -> src/lib/supabase/*. Nothing else may import a Supabase
  // client; enforced by an ESLint no-restricted-imports rule."
  // That rule did not exist until now, so the invariant rested on memory alone.
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/lib/supabase/*", "@/lib/supabase/*"],
              message:
                "Only src/lib/db/* may import a Supabase client (CLAUDE.md § Architecture). The one sanctioned exception is src/app/api/keep-alive/route.ts importing @/lib/supabase/admin, which is allow-listed below.",
            },
          ],
        },
      ],
    },
  },
  {
    // The single sanctioned exception (CLAUDE.md § Architecture, D9/D-I):
    // admin.ts holds the secret key for the keep-alive cron and is imported by
    // exactly one route. Widening this allow-list is a deliberate decision, not
    // a lint fix -- if a second importer needs adding here, re-read CLAUDE.md
    // first.
    files: ["src/app/api/keep-alive/route.ts", "src/lib/db/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": "off" },
  },
]);

export default eslintConfig;
