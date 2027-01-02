// @vitest-environment node
//
// A gate that has never failed is not known to work, so every gate gets a bad
// fixture here. This file lives in scripts/, not src/: its fixtures contain the
// banned strings and the gates scan src/. The node environment is for the
// ESLint Node API.
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ESLint } from "eslint";
import { afterAll, describe, expect, it } from "vitest";

import {
  checkAuthHelpers,
  checkEngines,
  checkGateNeeds,
  checkImports,
  checkIsoSlice,
  checkLockfile,
  checkSecretKey,
  checkWeekStartsOn,
  checkWorkflows,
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
    ["substring", "d.toISOString().substring(0, 10);"],
    ["substr", "d.toISOString().substr(0, 10);"],
    ["replace", 'd.toISOString().replace(/T.*/, "");'],
    ["match", "d.toISOString().match(/^[^T]+/);"],
    ["toJSON", "d.toJSON().slice(0, 10);"],
  ])("reports %s", async (_name, code) => {
    const found = await checkIsoSlice(file("src/lib/a.ts", code));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("src/lib/a.ts:1");
  });

  it.each([
    ["a plain toISOString()", "const at = new Date().toISOString();"],
    ["a plain toJSON()", "const at = new Date().toJSON();"],
    ["replace on another string", 'label.replace(/ /g, "-");'],
    ["replace on another call", 'label.trim().replace(/ /g, "-");'],
  ])("accepts %s", async (_name, code) => {
    expect(await checkIsoSlice(file("src/lib/a.ts", code))).toEqual([]);
  });
});

describe("import gate", () => {
  const client = 'await import("@supabase/supabase-js");';
  const admin = 'await import("@/lib/supabase/admin");';
  const route = "src/app/api/keep-alive/route.ts";

  it.each([client, admin])("reports %s in a src/app file", async (code) => {
    expect(await checkImports(file("src/app/x.tsx", code))).toHaveLength(1);
  });

  it("lets the data layer load a client", async () => {
    expect(await checkImports(file("src/lib/db/x.ts", client))).toEqual([]);
  });

  it.each([
    ["src/lib/x.js", client],
    ["src/lib/x.mts", admin],
  ])("reports a forbidden import() in %s", async (path, code) => {
    expect(await checkImports(file(path, code))).toHaveLength(1);
  });

  it.each([
    ["date-fns", "src/lib/x.ts"],
    ["date-fns/startOfWeek", "src/lib/db/x.ts"],
    ["date-fns", route],
    ["date-fns", "src/components/ui/calendar.tsx"],
    ["react-day-picker", "src/app/x.tsx"],
    ["react-day-picker", "src/lib/db/x.ts"],
    ["react-day-picker", route],
  ])("reports import(%j) in %s", async (specifier, path) => {
    expect(
      await checkImports(file(path, `await import("${specifier}");`)),
    ).toHaveLength(1);
  });

  it("lets calendar.tsx load react-day-picker, and no Supabase module", async () => {
    const calendar = "src/components/ui/calendar.tsx";
    expect(
      await checkImports(file(calendar, 'await import("react-day-picker");')),
    ).toEqual([]);
    expect(await checkImports(file(calendar, client))).toHaveLength(1);
  });

  // admin.ts has one importer (CLAUDE.md), and the ESLint rule says the same.
  it.each([
    ["src/lib/db/x.ts", admin],
    ["src/lib/supabase/server.ts", 'await import("./admin");'],
    ["src/lib/supabase/a/b.ts", 'await import("../admin");'],
    ["src/lib/supabase/a/b/c.ts", 'await import("../../admin.js");'],
  ])("reports admin.ts loaded from %s", async (path, code) => {
    expect(await checkImports(file(path, code))).toHaveLength(1);
  });

  it("lets the keep-alive route load the admin module only", async () => {
    expect(await checkImports(file(route, admin))).toEqual([]);
    expect(await checkImports(file(route, client))).toHaveLength(1);
  });
});

describe("import gate, ways around the ESLint rule", () => {
  const lib = "src/lib/db/x.ts";
  it.each([
    ["a path with /./", lib, 'import * as a from "@/lib/supabase/./admin";'],
    ["a path with //", lib, 'import * as a from "@/lib/supabase//admin";'],
    ["a detour", lib, 'import * as a from "@/app/../lib/supabase/admin";'],
    ["a re-export", lib, 'export * from "../supabase/admin";'],
    [
      "eslint-disable",
      "src/app/x.ts",
      '// eslint-disable-next-line\nimport * as a from "@/lib/supabase/admin";',
    ],
    ["a computed import()", "src/app/x.ts", 'import("@/lib/supa" + rest);'],
    ["a file outside src/", lib, 'import * as a from "../../../lib/x";'],
    ["a file outside src/, by alias", lib, 'import * as a from "@/../lib/x";'],
  ])("reports %s", async (_name, path, code) => {
    expect(await checkImports(file(path, code))).toHaveLength(1);
  });

  it.each([
    ["src/app/layout.tsx", 'import "./globals.css";'],
    ["src/app/x.tsx", 'import { a } from "@/lib/db/../domain/week";'],
    ["src/lib/db/x.ts", 'import { a } from "@/lib/supabase/server";'],
    ["src/app/x.tsx", "export { a };"],
  ])("accepts, in %s, %s", async (path, code) => {
    expect(await checkImports(file(path, code))).toEqual([]);
  });
});

describe("secret key gate", () => {
  const good = {
    path: "src/lib/supabase/admin.ts",
    text: 'import "server-only";\nconst k = process.env.SUPABASE_SECRET_KEY;\n',
  };

  it("accepts the key in admin.ts", () => {
    expect(checkSecretKey([good])).toEqual([]);
  });

  it.each(["src/lib/db/x.ts", "next.config.ts"])(
    "reports the key in %s",
    (path) => {
      const text = "createClient(url, process.env.SUPABASE_SECRET_KEY);";
      const found = checkSecretKey([good, { path, text }]);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(path);
    },
  );

  it("reports admin.ts without server-only, or missing", () => {
    const text = good.text.split("\n").slice(1).join("\n");
    expect(checkSecretKey([{ ...good, text }])).toHaveLength(1);
    expect(checkSecretKey([])).toHaveLength(1);
  });
});

describe("workflow gate", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";
  const good = `on:\n  push:\npermissions: {}\njobs:\n  a:\n    steps:\n      - uses: actions/checkout@${sha} # v7\n`;
  const check = (text: string) => checkWorkflows(file("a.yml", text));

  it("accepts a pinned, read-only workflow", () => {
    expect(check(good)).toEqual([]);
  });

  it.each([
    ["an action pinned to a tag", good.replace(sha, "v7")],
    ["no permissions", good.replace("permissions: {}\n", "")],
    ["a write permission", good.replace("{}", "\n  contents: write")],
    ["write-all", good.replace("{}", "write-all")],
    ["pull_request_target", good.replace("push", "pull_request_target")],
    ["workflow_run", good.replace("push", "workflow_run")],
  ])("reports %s", (_name, text) => {
    expect(text).not.toBe(good);
    expect(check(text)).toHaveLength(1);
  });

  it("reports an empty folder", () => {
    expect(checkWorkflows([])).toHaveLength(1);
  });
});

describe("ESLint boundary rule", () => {
  const eslint = new ESLint({ cwd: join(import.meta.dirname, "..") });
  const importing = (specifier: string) =>
    `import * as m from "${specifier}";\nexport const c = m;\n`;
  const restricted = async (filePath: string, specifier: string) => {
    const [result] = await eslint.lintText(importing(specifier), { filePath });
    return result?.messages.filter((m) => m.ruleId === "no-restricted-imports");
  };
  const client = "@supabase/supabase-js";
  const admin = "@/lib/supabase/admin";
  const calendar = "src/components/ui/calendar.tsx";
  const route = "src/app/api/keep-alive/route.ts";

  it.each([
    ["src/app/x.tsx", client],
    ["src/lib/x.js", client],
    ["src/lib/x.js", admin],
    ["src/lib/x.jsx", admin],
    ["src/lib/x.mjs", admin],
    ["src/lib/x.cjs", admin],
    ["src/lib/x.mts", admin],
    ["src/lib/x.cts", admin],
    ["src/lib/db/x.js", admin],
    ["src/lib/db/x.mts", admin],
    ["src/lib/supabase/x.mjs", "./admin"],
    ["src/lib/supabase/a/b.ts", "../admin"],
    ["src/lib/supabase/a/b/c.ts", "../../admin.js"],
    ["src/lib/x.ts", "date-fns"],
    ["src/lib/x.js", "date-fns/startOfWeek"],
    ["src/lib/db/x.ts", "date-fns"],
    [route, "date-fns"],
    [calendar, "date-fns"],
    ["src/app/x.tsx", "react-day-picker"],
    ["src/components/ui/other.tsx", "react-day-picker"],
    ["src/lib/db/x.ts", "react-day-picker"],
    [route, "react-day-picker"],
    [calendar, client],
    [calendar, admin],
    [route, client],
  ])("fires in %s on %s", { timeout: 30_000 }, async (path, specifier) => {
    expect(await restricted(path, specifier)).toHaveLength(1);
  });

  it.each([
    ["src/lib/db/x.ts", client],
    ["src/lib/db/x.js", client],
    [route, admin],
    [calendar, "react-day-picker"],
  ])("is quiet in %s on %s", { timeout: 30_000 }, async (path, specifier) => {
    expect(await restricted(path, specifier)).toEqual([]);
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
  const always = "    if: ${{ always() }}";
  const run = `        run: test "\${{ contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') || contains(needs.*.result, 'skipped') }}" = "false"`;
  const workflow = (
    needs: string,
    extra = "",
    { condition = always, step = run } = {},
  ) =>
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
      condition,
      needs,
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - name: Every other job succeeded",
      step,
      "",
    ].join("\n");
  const all = "    needs: [static, e2e]";

  it("accepts a gate that needs every other job", () => {
    expect(checkGateNeeds(workflow(all))).toEqual([]);
  });

  it("accepts the real workflow", () => {
    const path = join(import.meta.dirname, "../.github/workflows/ci.yml");
    expect(checkGateNeeds(readFileSync(path, "utf8"))).toEqual([]);
  });

  // Each of these lets a failed job end with a green gate.
  it.each([
    [
      "continue-on-error on a job",
      workflow(all, "    continue-on-error: true"),
      "continue-on-error",
    ],
    [
      "continue-on-error on a step",
      workflow(
        all,
        "    steps:\n      - run: npm test\n        continue-on-error: true",
      ),
      "continue-on-error",
    ],
    [
      "a gate without always()",
      workflow(all, "", { condition: "" }),
      "always()",
    ],
    [
      "a gate on another condition",
      workflow(all, "", { condition: "    if: ${{ success() }}" }),
      "always()",
    ],
    [
      "a gate step that tests nothing",
      workflow(all, "", { step: "        run: true" }),
      "gate step",
    ],
    [
      "a gate step that can be skipped",
      workflow(all, "", { step: `        if: false\n${run}` }),
      "gate step",
    ],
    [
      "a gate step that ignores failure",
      workflow(all, "", { step: `${run.replace("'failure'", "'x'")}` }),
      "gate step",
    ],
  ])("rejects %s", (_name, text, why) => {
    const found = checkGateNeeds(text);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(why);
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
    [
      "needs as a block list",
      workflow("    needs:\n      - static\n      - e2e"),
    ],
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
