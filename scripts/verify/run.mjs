// `npm run verify`: the single definition of "done" used by the idea loop.
//   1. unit tests        vitest run
//   2. type errors       no src/ error beyond scripts/verify/tsc-baseline.txt (playground/ is ignored)
//   3. browser specs     node --test e2e/*.e2e.mjs
// Flags: --skip-e2e, --update-baseline (only when you intentionally accept/fixed type errors).
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const args = new Set(process.argv.slice(2));
const BASELINE = "scripts/verify/tsc-baseline.txt";
const results = [];

const run = (cmd, cmdArgs) => spawnSync(cmd, cmdArgs, { encoding: "utf8", shell: true, maxBuffer: 64 * 1024 * 1024 });

function step(name, fn) {
  process.stdout.write(`\n▶ ${name}\n`);
  const t = Date.now();
  let ok, detail;
  try { [ok, detail] = fn(); } catch (e) { ok = false; detail = String(e); }
  results.push({ name, ok, s: ((Date.now() - t) / 1000).toFixed(1) });
  if (!ok) process.stdout.write(detail.trim().split("\n").slice(-60).join("\n") + "\n");
}

step("unit tests (vitest)", () => {
  const r = run("npx", ["vitest", "run", "--reporter=dot"]);
  return [r.status === 0, r.stdout + r.stderr];
});

step("type errors in src/ (ratchet)", () => {
  const r = run("npx", ["vue-tsc", "--build"]);
  const current = [...new Set((r.stdout + r.stderr).split(/\r?\n/)
    .filter(l => /^src\/.*error TS/.test(l))
    .map(l => l.replace(/\(\d+,\d+\)/, "")))].sort();
  if (args.has("--update-baseline")) { writeFileSync(BASELINE, current.join("\n") + "\n"); return [true, ""]; }
  const base = new Set(existsSync(BASELINE) ? readFileSync(BASELINE, "utf8").split(/\r?\n/).filter(Boolean) : []);
  const added = current.filter(l => !base.has(l));
  const fixed = [...base].filter(l => !current.includes(l));
  if (fixed.length) process.stdout.write(`  ${fixed.length} baseline error(s) fixed, run with --update-baseline to lock it in\n`);
  return [added.length === 0, "New type errors:\n" + added.join("\n") +
    "\n(full lines: npx vue-tsc --build 2>&1 | grep ^src/)"];
});

if (!args.has("--skip-e2e")) step("browser specs (e2e/*.e2e.mjs)", () => {
  // at most 6 spec files at a time: each starts its own dev server and a full Chromium (idea 003's sandbox
  // specs are timing-sensitive, and 20+ at once starve each other)
  const r = run("node", ["--test", "--test-concurrency=6", "--test-reporter=spec", "\"e2e/*.e2e.mjs\""]);
  return [r.status === 0, r.stdout + r.stderr];
});

process.stdout.write("\n── verify ──\n");
for (const r of results) process.stdout.write(`${r.ok ? "PASS" : "FAIL"}  ${r.name}  (${r.s}s)\n`);
const ok = results.every(r => r.ok);
process.stdout.write(ok ? "\nVERIFY: PASS\n" : "\nVERIFY: FAIL\n");
process.exit(ok ? 0 : 1);
