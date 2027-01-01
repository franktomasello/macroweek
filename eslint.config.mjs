import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// CLAUDE.md § Architecture: components -> src/lib/db/* -> src/lib/supabase/*,
// one way, and src/lib/supabase/admin.ts (the RLS-bypassing secret key) has
// exactly one importer: the keep-alive route.
//
// Flat config REPLACES a rule's options per matching file rather than merging
// them, so each layer below states its complete restriction. Never switch the
// rule "off" for a layer: that would also let the layer import admin.ts.
// Matching is by import path, so relative paths count too. Dynamic import() is
// not covered by no-restricted-imports.
const restrictImports = (regex, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ regex, message }] }],
});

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
    // Playwright output.
    "playwright-report/**",
    "test-results/**",
  ]),

  // Everything in src/: no Supabase package, no src/lib/supabase module.
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: restrictImports(
      "^@supabase/|(^|/)supabase(/|$)",
      "Go through src/lib/db/*. Only that layer may import a Supabase client (CLAUDE.md § Architecture).",
    ),
  },
  // The data layer and the client modules: clients allowed, admin.ts is not.
  {
    files: ["src/lib/db/**/*.{ts,tsx}", "src/lib/supabase/**/*.{ts,tsx}"],
    rules: restrictImports(
      "(^|/)supabase/admin(\\.[jt]s)?$|^\\./admin(\\.[jt]s)?$",
      "admin.ts bypasses RLS and is imported by the keep-alive route only (CLAUDE.md § Architecture).",
    ),
  },
  // The one sanctioned importer of admin.ts, and it may import nothing else.
  {
    files: ["src/app/api/keep-alive/route.ts"],
    rules: restrictImports(
      "^@supabase/|(^|/)supabase/(?!admin$)",
      "This route may import @/lib/supabase/admin and no other Supabase module.",
    ),
  },
]);

export default eslintConfig;
