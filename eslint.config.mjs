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
// Matching is by import path, so relative paths count too. A relative ./admin or
// ../admin counts as admin.ts, so the data layer may not have a file of its own
// called admin. scripts/check-gates.mjs checks the same layers again, for what
// this rule does not see: import(), odd paths and eslint-disable.
const restrictImports = (...patterns) => ({
  "no-restricted-imports": ["error", { patterns }],
});

// Every extension Next will build.
const CODE = "*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}";

const supabase = {
  regex: "^@supabase/|(^|/)supabase(/|$)",
  message:
    "Go through src/lib/db/*. Only that layer may import a Supabase client (CLAUDE.md § Architecture).",
};
const admin = {
  regex: "(^|/)supabase/admin(\\.[jt]s)?$|^(\\.\\.?/)+admin(\\.[jt]s)?$",
  message:
    "admin.ts bypasses RLS and is imported by the keep-alive route only (CLAUDE.md § Architecture).",
};
const routeSupabase = {
  regex: "^@supabase/|(^|/)supabase/(?!admin$)",
  message:
    "This route may import @/lib/supabase/admin and no other Supabase module.",
};
const dateFns = {
  regex: "^date-fns",
  message:
    "date-fns starts the week on Sunday. Use src/lib/domain/week.ts (CLAUDE.md § Dates).",
};
const dayPicker = {
  regex: "^react-day-picker",
  message:
    "A bare DayPicker starts the week on Sunday. Use @/components/ui/calendar.",
};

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
    files: [`src/**/${CODE}`],
    rules: restrictImports(supabase, dateFns, dayPicker),
  },
  // The data layer and the client modules: clients allowed, admin.ts is not.
  {
    files: [`src/lib/db/**/${CODE}`, `src/lib/supabase/**/${CODE}`],
    rules: restrictImports(admin, dateFns, dayPicker),
  },
  // The one sanctioned importer of admin.ts, and it may import nothing else.
  {
    files: ["src/app/api/keep-alive/route.ts"],
    rules: restrictImports(routeSupabase, dateFns, dayPicker),
  },
  // The one component that wraps DayPicker, and sets Monday on it.
  {
    files: ["src/components/ui/calendar.tsx"],
    rules: restrictImports(supabase, dateFns),
  },
]);

export default eslintConfig;
