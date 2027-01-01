// Static gates (ROADMAP Phase 2, criterion 5). Each one stops a mistake that
// still compiles, still renders and is wrong: a week that starts on Sunday, a
// "today" computed in UTC, the RLS-bypassing client outside its one route, a
// Node version or a lockfile that only works on the developer's machine.
//
// Every gate is a function over data, returning violation strings, so that
// check-gates.test.ts can show it a bad input. Everything fails closed: input
// that is missing or in an unexpected shape is a violation, never a pass.
//
// Only node: built-ins are imported at the top. CI runs --only=lockfile before
// npm ci, when node_modules does not exist yet.
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const substringGate = (needle, why) => (files) =>
  files
    .filter(({ text }) => text.includes(needle))
    .map(({ path }) => `${path}: contains "${needle}". ${why}`);

// Comments count too: the rule is "anywhere in src/", which leaves no argument
// about what is code.
export const checkWeekStartsOn = substringGate(
  "weekStartsOn",
  "Weeks start Monday and week math lives in src/lib/domain/week.ts only.",
);

// The ESLint boundary only forbids admin.ts inside the data layer, so these
// deprecated packages would pass lint there.
export const checkAuthHelpers = substringGate(
  "@supabase/auth-helpers",
  "The auth-helpers packages are deprecated; do not add them.",
);

const CODE_FILE = /\.[cm]?[jt]sx?$/;

// typescript is loaded on demand so that --only=lockfile needs no node_modules.
async function walk(files, visit) {
  const loaded = await import("typescript");
  const ts = loaded.default ?? loaded;
  const violations = [];
  for (const { path, text } of files) {
    if (!CODE_FILE.test(path)) continue;
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const report = (node, message) => {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      violations.push(`${path}:${line + 1}: ${message}`);
    };
    const each = (node) => {
      visit(ts, node, path, report);
      ts.forEachChild(node, each);
    };
    each(source);
  }
  return violations;
}

// toISOString() is UTC, so slicing a day out of it gives tomorrow's date every
// evening west of Greenwich. A value first stored in a variable is knowingly not
// caught: the IsoDate type and the TZ tests cover that.
export const checkIsoSlice = (files) =>
  walk(files, (ts, node, _path, report) => {
    // Wrappers that change the type and not the value.
    const unwrap = (n) =>
      ts.isParenthesizedExpression(n) ||
      ts.isAsExpression(n) ||
      ts.isNonNullExpression(n) ||
      ts.isSatisfiesExpression(n)
        ? unwrap(n.expression)
        : n;
    // Covers both x.slice and x["slice"].
    const member = (n) => {
      if (ts.isPropertyAccessExpression(n)) return n.name.text;
      if (
        ts.isElementAccessExpression(n) &&
        ts.isStringLiteralLike(n.argumentExpression)
      ) {
        return n.argumentExpression.text;
      }
    };
    if (!/^(slice|split)$/.test(member(node) ?? "")) return;
    const call = unwrap(node.expression);
    if (!ts.isCallExpression(call)) return;
    if (member(unwrap(call.expression)) !== "toISOString") return;
    report(node, "toISOString() cut into a day is a UTC date. Use IsoDate.");
  });

// The same three layers as eslint.config.mjs, for import(), which
// no-restricted-imports does not see. Change the two together.
const SUPABASE_MODULE = /^@supabase\/|(^|\/)supabase(\/|$)/;
const ADMIN_MODULE = /(^|\/)supabase\/admin(\.[jt]s)?$|^\.\/admin(\.[jt]s)?$/;
function forbiddenImport(path, specifier) {
  if (path === "src/app/api/keep-alive/route.ts") {
    return /^@supabase\/|(^|\/)supabase\/(?!admin$)/.test(specifier);
  }
  if (/^src\/lib\/(db|supabase)\//.test(path)) {
    return ADMIN_MODULE.test(specifier);
  }
  return SUPABASE_MODULE.test(specifier);
}

export const checkDynamicImports = (files) =>
  walk(files, (ts, node, path, report) => {
    if (
      !ts.isCallExpression(node) ||
      node.expression.kind !== ts.SyntaxKind.ImportKeyword
    ) {
      return;
    }
    const [argument] = node.arguments;
    if (!argument || !ts.isStringLiteralLike(argument)) return;
    if (!forbiddenImport(path, argument.text)) return;
    report(
      node,
      `import("${argument.text}") crosses the data-layer boundary (CLAUDE.md, Architecture).`,
    );
  });

const FLOOR_MINOR = 15;

// Vercel ignores .nvmrc and picks the newest major that intersects engines.node,
// so ">=24.15.0" would deploy on Node 26 while CI tests 24. Only the exact shape
// ^24.MINOR.PATCH is accepted, which is why no semver package is needed.
export function checkEngines({ enginesNode, nvmrc, runtime }) {
  const range = /^\^24\.(\d+)\.(\d+)$/.exec(enginesNode ?? "");
  if (!range || Number(range[1]) < FLOOR_MINOR) {
    return [
      `package.json engines.node is "${enginesNode}"; it must be ^24.MINOR.PATCH with MINOR at least ${FLOOR_MINOR}.`,
    ];
  }
  const floor = [24, Number(range[1]), Number(range[2])];
  const meetsFloor = (version) => {
    const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
    if (!parts) return false;
    const [major, minor, patch] = parts.slice(1).map(Number);
    return (
      major === floor[0] &&
      (minor > floor[1] || (minor === floor[1] && patch >= floor[2]))
    );
  };
  return [
    [".nvmrc", (nvmrc ?? "").trim()],
    ["The running Node", runtime ?? ""],
  ]
    .filter(([, version]) => !meetsFloor(version))
    .map(
      ([name, version]) =>
        `${name} is "${version}"; it must be a full 24.x version satisfying ${enginesNode}.`,
    );
}

const REGISTRY = "https://registry.npmjs.org/";

// npm here goes through a local mirror, which can write its own host into the
// lockfile. That leaks the host into a public repo, and npm ci would still pass
// anywhere the mirror happens to answer.
export function checkLockfile(lockText) {
  let packages;
  try {
    packages = JSON.parse(lockText).packages ?? {};
  } catch {
    return ["package-lock.json is not readable JSON."];
  }
  const entries = Object.entries(packages).filter(
    ([, entry]) => entry.resolved !== undefined,
  );
  if (entries.length === 0) {
    return ["package-lock.json has no resolved entries, so nothing was checked."];
  }
  // The URL itself is not printed: CI logs of a public repo are public.
  return entries
    .filter(([, entry]) => !String(entry.resolved).startsWith(REGISTRY))
    .map(
      ([name]) =>
        `package-lock.json: ${name} is not resolved from ${REGISTRY}`,
    );
}

// Vercel will require only the CI job named gate, so a job missing from
// gate.needs could fail without holding the release. There is no YAML parser
// here: one strict layout is accepted and anything else is a violation.
export function checkGateNeeds(ciText) {
  const fail = (message) => [`ci.yml: ${message}`];
  if (!ciText) return fail("missing or empty.");

  const lines = ciText.split(/\r?\n/);
  const start = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (start === -1) return fail("no top-level jobs: line.");

  const jobs = new Map();
  let job;
  for (const line of lines.slice(start + 1)) {
    if (/^\s*(#.*)?$/.test(line)) continue;
    // The next unindented key ends the block.
    if (/^\S/.test(line)) break;
    if (/^ {3}/.test(line) && job) {
      jobs.get(job).push(line);
      continue;
    }
    const key = /^ {2}([A-Za-z_][\w-]*):\s*$/.exec(line);
    if (!key) return fail(`cannot read this line as a job key: "${line}"`);
    job = key[1];
    if (jobs.has(job)) return fail(`job ${job} appears twice.`);
    jobs.set(job, []);
  }

  const gate = jobs.get("gate");
  if (!gate) return fail("there is no job named gate.");
  const needs = gate.filter((line) => /^ {4}needs:/.test(line));
  const list = /^ {4}needs: \[([^\][]*)\]\s*$/.exec(needs[0] ?? "");
  if (needs.length !== 1 || !list) {
    return fail("gate needs exactly one single-line needs: [a, b] entry.");
  }
  const needed = new Set(list[1].split(",").map((name) => name.trim()));
  return [...jobs.keys()]
    .filter((name) => name !== "gate" && !needed.has(name))
    .flatMap((name) => fail(`job ${name} is not listed in gate.needs.`));
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// A file that cannot be read becomes undefined, which each gate rejects.
function readOptional(path) {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function sourceFiles(root) {
  return readdirSync(join(root, "src"), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => !entry.isDirectory() && entry.name !== ".DS_Store")
    .map((entry) => {
      const full = join(entry.parentPath, entry.name);
      return {
        path: relative(root, full).split(sep).join("/"),
        text: readFileSync(full, "utf8"),
      };
    });
}

export async function runGates(root = ROOT) {
  const read = (path) => readOptional(join(root, path));
  const src = sourceFiles(root);
  const manifests = ["package.json", "package-lock.json"].map((path) => ({
    path,
    text: read(path) ?? "",
  }));
  const violations = [
    ...checkWeekStartsOn(src),
    ...(await checkIsoSlice(src)),
    ...(await checkDynamicImports(src)),
    ...checkAuthHelpers([...src, ...manifests]),
    ...checkEngines({
      enginesNode: JSON.parse(read("package.json") ?? "{}").engines?.node,
      nvmrc: read(".nvmrc"),
      runtime: process.version.slice(1),
    }),
    ...checkLockfile(read("package-lock.json") ?? ""),
    ...checkGateNeeds(read(".github/workflows/ci.yml")),
  ];
  // A gate that looked at nothing would otherwise pass for ever.
  if (src.length === 0) violations.push("src/: scanned 0 files.");
  return { violations, scanned: src.length };
}

async function main(args) {
  let violations;
  if (args.length === 0) {
    const result = await runGates();
    violations = result.violations;
    console.log(`Scanned ${result.scanned} files under src/.`);
  } else if (args.length === 1 && args[0] === "--only=lockfile") {
    violations = checkLockfile(
      readOptional(join(ROOT, "package-lock.json")) ?? "",
    );
  } else {
    violations = [`unknown arguments: ${args.join(" ")}`];
  }
  for (const violation of violations) console.log(`::error::${violation}`);
  if (violations.length > 0) process.exitCode = 1;
  else console.log("Gates passed.");
}

// realpath, because a symlinked path would otherwise skip every gate and exit 0.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  await main(process.argv.slice(2));
}
