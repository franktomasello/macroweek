// @vitest-environment node
//
// A gate that has never failed is not known to work, so every gate gets a bad
// fixture here. This file lives in scripts/, not src/: its fixtures contain the
// banned strings and the gates scan src/. The node environment is for the
// ESLint Node API.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ESLint } from "eslint";
import { afterAll, describe, expect, it } from "vitest";

import {
  checkAuthHelpers,
  checkDynamicImports,
  checkEngines,
  checkGateNeeds,
  checkIsoSlice,
  checkLockfile,
  checkWeekStartsOn,
  runGates,
} from "./check-gates.mjs";

const file = (path: string, text: string) => [{ path, text }];

describe("weekStartsOn gate", () => {
  it("reports the substring, even inside a comment", async () => {
    const found = await checkWeekStartsOn(
      file("src/lib/a.ts", "// never pass weekStartsOn here\n"),
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("src/lib/a.ts");
  });

  it("accepts a clean file", async () => {
    expect(
      await checkWeekStartsOn(file("src/lib/a.ts", "export const a = 1;\n")),
    ).toEqual([]);
  });
});

describe("toISOString gate", () => {
  it.each([
    ["slice", "d.toISOString().slice(0, 10);"],
    ["split", 'd.toISOString().split("T");'],
    ["a comment between the calls", "d.toISOString() /* day */ .slice(0, 10);"],
    ["an as wrapper", "(d.toISOString() as string).slice(0, 10);"],
    ["a non-null assertion", "d.toISOString()!.slice(0, 10);"],
    ["a satisfies wrapper", "(d.toISOString() satisfies string).slice(0);"],
    ["element access", 'd.toISOString()["slice"](0, 10);'],
  ])("reports %s", async (_name, code) => {
    const found = await checkIsoSlice(file("src/lib/a.ts", code));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("src/lib/a.ts:1");
  });

  it("accepts a timestamp that is not cut into a day", async () => {
    expect(
      await checkIsoSlice(
        file("src/lib/a.ts", "const at = new Date().toISOString();"),
      ),
    ).toEqual([]);
  });
});

describe("dynamic Supabase import gate", () => {
  const client = 'await import("@supabase/supabase-js");';
  const admin = 'await import("@/lib/supabase/admin");';
  const route = "src/app/api/keep-alive/route.ts";

  it.each([client, admin])("reports %s in a src/app file", async (code) => {
    expect(
      await checkDynamicImports(file("src/app/x.tsx", code)),
    ).toHaveLength(1);
  });

  it("lets the data layer load a client", async () => {
    expect(
      await checkDynamicImports(file("src/lib/db/x.ts", client)),
    ).toEqual([]);
  });

  // admin.ts has one importer (CLAUDE.md), and the ESLint rule says the same.
  it.each([
    ["src/lib/db/x.ts", admin],
    ["src/lib/supabase/server.ts", 'await import("./admin");'],
  ])("reports admin.ts loaded from %s", async (path, code) => {
    expect(await checkDynamicImports(file(path, code))).toHaveLength(1);
  });

  it("lets the keep-alive route load the admin module only", async () => {
    expect(await checkDynamicImports(file(route, admin))).toEqual([]);
    expect(await checkDynamicImports(file(route, client))).toHaveLength(1);
  });
});

describe("ESLint boundary rule", () => {
  const eslint = new ESLint({ cwd: join(import.meta.dirname, "..") });
  const code =
    'import { createClient } from "@supabase/supabase-js";\nexport const c = createClient;\n';
  const rules = async (filePath: string) => {
    const [result] = await eslint.lintText(code, { filePath });
    return result?.messages.map((m) => m.ruleId);
  };

  it("fires outside the data layer", { timeout: 30_000 }, async () => {
    expect(await rules("src/app/x.tsx")).toContain("no-restricted-imports");
  });

  it("is quiet inside the data layer", { timeout: 30_000 }, async () => {
    expect(await rules("src/lib/db/x.ts")).not.toContain(
      "no-restricted-imports",
    );
  });
});

describe("auth-helpers gate", () => {
  it.each(["src/lib/db/x.ts", "package.json", "package-lock.json"])(
    "reports the package in %s",
    async (path) => {
      expect(
        await checkAuthHelpers(file(path, '"@supabase/auth-helpers-nextjs"')),
      ).toHaveLength(1);
    },
  );

  it("accepts the supported client", async () => {
    expect(
      await checkAuthHelpers(file("package.json", '"@supabase/supabase-js"')),
    ).toEqual([]);
  });
});

describe("engines gate", () => {
  const good = {
    enginesNode: "^24.15.0",
    nvmrc: "24.24.0\n",
    runtime: "24.24.0",
  };

  it("accepts a floor, a full .nvmrc and a matching runtime", () => {
    expect(checkEngines(good)).toEqual([]);
  });

  it.each([
    ["a major-only .nvmrc", { nvmrc: "24" }],
    ["an .nvmrc below the floor", { nvmrc: "24.14.0" }],
    ["an .nvmrc on another major", { nvmrc: "25.0.0" }],
    ["engines 24.x", { enginesNode: "24.x" }],
    ["an open-ended engines range", { enginesNode: ">=24.15.0" }],
    ["a floor below 24.15", { enginesNode: "^24.14.0" }],
    ["no engines field", { enginesNode: undefined }],
    ["a runtime on another major", { runtime: "25.8.2" }],
    ["a runtime with its v left on", { runtime: "v25.8.2" }],
    ["a runtime below the floor", { runtime: "24.14.9" }],
  ])("rejects %s", (_name, change) => {
    expect(checkEngines({ ...good, ...change })).not.toEqual([]);
  });
});

describe("lockfile gate", () => {
  const lock = (...urls: string[]) =>
    JSON.stringify({
      packages: Object.fromEntries(
        urls.map((resolved, i) => [`node_modules/p${i}`, { resolved }]),
      ),
    });
  const ok = "https://registry.npmjs.org/p/-/p-1.0.0.tgz";

  it("accepts a lockfile that only points at the public registry", () => {
    expect(checkLockfile(lock(ok, ok))).toEqual([]);
  });

  it.each([
    ["one URL on another host", lock(ok, "https://mirror.example/p.tgz")],
    ["a look-alike host", lock("https://registry.npmjs.org.example/p.tgz")],
    ["no resolved entries", lock()],
    ["text that is not JSON", "<<<<<<< HEAD"],
  ])("rejects %s", (_name, text) => {
    expect(checkLockfile(text)).not.toEqual([]);
  });
});

describe("gate-needs gate", () => {
  const workflow = (needs: string, extra = "") =>
    [
      "name: CI",
      "jobs:",
      "  # a comment",
      "  static:",
      "    runs-on: ubuntu-latest",
      "",
      "  e2e:",
      "    runs-on: ubuntu-latest",
      extra,
      "  gate:",
      needs,
      "    runs-on: ubuntu-latest",
      "",
    ].join("\n");
  const all = "    needs: [static, e2e]";

  it("accepts a gate that needs every other job", () => {
    expect(checkGateNeeds(workflow(all))).toEqual([]);
  });

  it("names the job left out of gate.needs", () => {
    const found = checkGateNeeds(workflow("    needs: [static]"));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("e2e");
  });

  it.each([
    ["no input", undefined],
    ["empty input", ""],
    ["no jobs block", "name: CI\n"],
    ["no gate job", "jobs:\n  static:\n    runs-on: ubuntu-latest\n"],
    ["a gate with no needs", workflow("")],
    ["needs as a block list", workflow("    needs:\n      - static\n      - e2e")],
    ["two needs entries", workflow(`${all}\n${all}`)],
    ["a quoted job key", workflow(all, '  "db":')],
    ["a job key with a trailing comment", workflow(all, "  db: # later")],
    ["a job written inline", workflow(all, "  db: { runs-on: x }")],
    ["a job at an odd indent", workflow(all, " db:")],
  ])("rejects %s", (_name, text) => {
    expect(checkGateNeeds(text)).not.toEqual([]);
  });
});

describe("runner", () => {
  const root = mkdtempSync(join(tmpdir(), "gates-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("fails when it scanned nothing under src/", async () => {
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "package.json"), "{}");
    const { violations, scanned } = await runGates(root);
    expect(scanned).toBe(0);
    expect(violations.join("\n")).toContain("scanned 0 files");
    expect(violations.join("\n")).toContain("ci.yml: missing or empty");
  });
});
