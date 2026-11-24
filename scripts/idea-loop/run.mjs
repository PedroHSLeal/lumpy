// `npm run ideas`: build every idea with status `idea`, one at a time, unattended.
//
// Each idea gets its own git worktree + branch (idea/NNN-name), so your working copy
// is never touched. The idea file itself stays in THIS checkout (ideas/), Claude
// writes spec/log/status into it via absolute path.
//
// Each run is Matt Pocock's `/implement` (plugin mattpocock-skills) plus the rules
// in ideas/LOOP.md; docs/agents/*.md tells his skills that ideas/ is the tracker.
//
//   npm run ideas                      loop until no idea is ready
//   npm run ideas -- --once            build only the next one
//   npm run ideas -- --only 004        build only idea 004
//   npm run ideas -- --list            show the queue
//   npm run ideas -- --prepare 004     just create the worktree, print its path
//   npm run ideas -- --clean 004       remove the worktree after you merged (keeps the branch).
//                                      Use this, not `git worktree remove`: it unlinks node_modules first.
//   npm run ideas -- --base main       branch new worktrees from `main` (default: current HEAD)
//   npm run ideas -- --bypass          skip permission prompts entirely (claude --dangerously-skip-permissions)
//
// Without --bypass, Claude runs with acceptEdits + the allowlist in .claude/settings.json.
// A command outside the allowlist is refused, and Claude writes it to the idea's Log.
import { spawnSync, execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, existsSync, symlinkSync, mkdirSync, lstatSync, unlinkSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const IDEAS = path.join(ROOT, "ideas");
const WT = path.join(ROOT, ".claude", "worktrees");
const MAX_ATTEMPTS = 3;

const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const opt = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : undefined; };

// ── idea files ───────────────────────────────────────────────
function readIdea(file) {
  const full = path.join(IDEAS, file);
  const text = readFileSync(full, "utf8");
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = {};
  if (m) for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*)$/); if (kv) fm[kv[1]] = kv[2].trim();
  }
  const id = file.match(/^(\d+)/)?.[1];
  return { file, full, id, slug: file.replace(/\.md$/, ""), status: fm.status ?? "idea",
    priority: Number(fm.priority ?? 5), attempts: Number(fm.attempts ?? 0) };
}
function setFields(idea, fields) {
  let text = readFileSync(idea.full, "utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  if (!/^---\r?\n/.test(text)) text = `---${eol}---${eol}${eol}` + text;
  for (const [k, v] of Object.entries(fields)) {
    const re = new RegExp(`^${k}:.*$`, "m");
    const fmEnd = text.indexOf(`${eol}---`, 3);
    if (re.test(text.slice(0, fmEnd))) text = text.replace(re, `${k}: ${v}`);
    else text = text.slice(0, fmEnd) + `${eol}${k}: ${v}` + text.slice(fmEnd);
  }
  writeFileSync(idea.full, text);
}
const allIdeas = () => readdirSync(IDEAS).filter(f => /^\d+.*\.md$/.test(f)).map(readIdea);
const queue = () => allIdeas().filter(i => i.status === "idea")
  .sort((a, b) => a.priority - b.priority || Number(a.id) - Number(b.id));

// ── worktree ────────────────────────────────────────────────
const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8" }).trim();
function prepare(idea) {
  const dir = path.join(WT, `idea-${idea.slug}`);
  const branch = `idea/${idea.slug}`;
  if (!existsSync(dir)) {
    const exists = spawnSync("git", ["rev-parse", "--verify", branch], { cwd: ROOT }).status === 0;
    const from = exists ? branch : (opt("--base") ?? "HEAD");
    for (const need of ["ideas/LOOP.md", "docs/agents/issue-tracker.md", "scripts/verify/run.mjs", "e2e/lib.mjs"])
      if (spawnSync("git", ["cat-file", "-e", `${from}:${need}`], { cwd: ROOT }).status !== 0)
        throw new Error(`${need} is not committed on ${from}: commit the idea-loop files first.`);
    mkdirSync(WT, { recursive: true });
    if (exists) git("worktree", "add", dir, branch);           // retry: continue on the same branch
    else git("worktree", "add", "-b", branch, dir, from);
  }
  const nm = path.join(dir, "node_modules");
  if (!existsSync(nm)) symlinkSync(path.join(ROOT, "node_modules"), nm, "junction");
  return { dir, branch };
}

// node_modules is a junction to the main checkout's: unlink it BEFORE removing the
// worktree so nothing ever recurses into the real node_modules. Keeps the branch.
function clean(idea) {
  const dir = path.join(WT, `idea-${idea.slug}`);
  if (!existsSync(dir)) return console.log(`no worktree for ${idea.slug}`);
  const nm = path.join(dir, "node_modules");
  if (existsSync(nm) && lstatSync(nm).isSymbolicLink()) unlinkSync(nm);
  git("worktree", "remove", dir);
  console.log(`removed ${dir} (branch idea/${idea.slug} kept)`);
}

// ── run ─────────────────────────────────────────────────────
function build(idea) {
  const { dir, branch } = prepare(idea);
  setFields(idea, { status: "building", attempts: idea.attempts + 1 });
  console.log(`\n━━ ${idea.slug}  (attempt ${idea.attempts + 1}/${MAX_ATTEMPTS})  ${branch}`);
  const base = git("merge-base", branch, "HEAD");
  const prompt = `/mattpocock-skills:implement ${idea.full}\n\n` +
    `Unattended run: follow ${path.join(IDEAS, "LOOP.md")}. ` +
    `Base commit for /code-review: ${base}. Attempt ${idea.attempts + 1} of ${MAX_ATTEMPTS}.`;
  const args = ["-p", prompt, "--add-dir", IDEAS, "--output-format", "text"];
  args.push(...(flag("--bypass") ? ["--dangerously-skip-permissions"] : ["--permission-mode", "acceptEdits"]));
  const r = spawnSync("claude", args, { cwd: dir, stdio: "inherit", shell: process.platform === "win32" });
  const after = readIdea(idea.file);
  if (after.status === "building") {           // crashed or ran out of turns without a verdict
    const next = after.attempts >= MAX_ATTEMPTS ? "blocked" : "idea";
    setFields(after, { status: next });
    console.log(`  claude exited (${r.status}) without finishing → ${next}`);
  } else console.log(`  → ${after.status}`);
  return after;
}

if (flag("--list")) {
  for (const i of allIdeas()) console.log(`${i.status.padEnd(12)} p${i.priority}  ${i.file}`);
  process.exit(0);
}
for (const cmd of ["--prepare", "--clean"]) if (opt(cmd)) {
  const idea = allIdeas().find(i => i.id === opt(cmd));
  if (!idea) throw new Error(`no idea ${opt(cmd)}`);
  if (cmd === "--prepare") console.log(prepare(idea).dir); else clean(idea);
  process.exit(0);
}

const only = opt("--only");
const seen = new Set();
for (;;) {
  const idea = only ? queue().find(i => i.id === only) : queue().find(i => !seen.has(i.file));
  if (!idea) break;
  seen.add(idea.file);                          // each idea gets at most one run per invocation
  if (idea.attempts >= MAX_ATTEMPTS) { setFields(idea, { status: "blocked" }); continue; }
  build(idea);
  if (only || flag("--once")) break;
}
console.log("\nQueue:");
for (const i of allIdeas()) console.log(`  ${i.status.padEnd(12)} ${i.file}`);
