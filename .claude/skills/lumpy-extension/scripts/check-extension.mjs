#!/usr/bin/env node
// Loads one Lumpy vault extension in the real app and reports whether it works.
//
//   node check-extension.mjs <extension> [--mode normal|sandbox] [--file <path>]... [--open <name>] [--do <action>]... [--out <dir>] [--headed]
//
//   <extension>   a .js file (id = file name) or a folder with index.js (id = folder name)
//   --mode        "normal" (default) or "sandbox"; in sandbox the permission dialog is approved automatically
//   --file        copy a file into the test vault's root (a note with your block, a .csv for a file view…); repeatable
//   --open        a vault file to open after the workspace loads (default: the first --file, else README.md)
//   --do          an interaction to run, in order, once the extension has loaded (repeatable):
//                   type:<text>     type at the cursor in the note (focuses the end of the note first if nothing is focused)
//                   press:<keys>    a Playwright key combo, e.g. press:Control+Shift+D
//                   click:<text>    click the first element showing <text>, in the page or inside a sandbox box
//                   wait:<ms>       pause
//                   save            Ctrl+S, then read the saved file back from the vault into the report
//                 after the actions the report has "after": { statusBar, note, saved }, and app.png shows the result
//   --out         where to write report.json, app.png and manager.png (default: <tmp>/lumpy-extension-check/<id>)
//   --timeout     ms to wait for the extension to settle (default 15000)
//   --headed      show the browser
//
// It starts the app's Vite dev server from this repo, opens Chromium, stubs the folder picker with a throwaway OPFS
// vault holding README.md, your --file files and the extension in .lumpy/ (already switched on, in the given mode),
// opens the workspace, waits for the extension's status in the extensions manager and takes screenshots.
// Exit code 0 = status "carregada" and no uncaught page errors. The JSON report is also printed to stdout.
import { chromium } from "playwright";
import { createServer } from "vite";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    mode: { type: "string", default: "normal" },
    file: { type: "string", multiple: true, default: [] },
    open: { type: "string" },
    out: { type: "string" },
    timeout: { type: "string", default: "15000" },
    headed: { type: "boolean", default: false },
    do: { type: "string", multiple: true, default: [] },
  },
});
if (positionals.length != 1 || !["normal", "sandbox"].includes(opt.mode)) {
  console.error("uso: node check-extension.mjs <extensão.js | pasta-da-extensão> [--mode normal|sandbox] [--file x.md]... [--open x.md]");
  process.exit(2);
}

// ── the test vault ──
const extPath = resolve(positionals[0]);
if (!existsSync(extPath)) { console.error(`não existe: ${extPath}`); process.exit(2); }
const isFolder = statSync(extPath).isDirectory();
const id = isFolder ? basename(extPath) : basename(extPath).replace(/\.js$/, "");
const vault = { "README.md": "# Vault de teste\n\nUm parágrafo.\n" };
if (isFolder) {
  if (!existsSync(join(extPath, "index.js"))) { console.error(`a pasta precisa de um index.js: ${extPath}`); process.exit(2); }
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name == "node_modules" || name == ".git") continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else vault[`.lumpy/${id}/${relative(extPath, full).replaceAll("\\", "/")}`] = readFileSync(full, "utf8");
    }
  };
  walk(extPath);
} else {
  vault[`.lumpy/${id}.js`] = readFileSync(extPath, "utf8");
}
for (const f of opt.file) vault[basename(f)] = readFileSync(resolve(f), "utf8");
vault[".lumpy/extensions.json"] = JSON.stringify({ sandboxByDefault: false, extensions: { [id]: { enabled: true, mode: opt.mode } } }, null, 2);
const toOpen = opt.open ?? (opt.file[0] ? basename(opt.file[0]) : "README.md");
const out = resolve(opt.out ?? join(tmpdir(), "lumpy-extension-check", id));
mkdirSync(out, { recursive: true });
const timeout = Number(opt.timeout);

// the same picker stub as e2e/lib.mjs: the "chosen folder" is an OPFS directory seeded with `files`
const stubPicker = (files) => {
  window.showDirectoryPicker = async () => {
    const opfs = await navigator.storage.getDirectory();
    try { await opfs.removeEntry("vault", { recursive: true }); } catch { }
    const root = await opfs.getDirectoryHandle("vault", { create: true });
    for (const [p, content] of Object.entries(files)) {
      const parts = p.split("/");
      let dir = root;
      for (const d of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(d, { create: true });
      const w = await (await dir.getFileHandle(parts.at(-1), { create: true })).createWritable();
      await w.write(content); await w.close();
    }
    window.__vault = root;
    return root;
  };
};

// ── run the app ──
const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
process.chdir(repo); // vite.config.ts reads some paths relative to the working directory
const server = await createServer({ root: repo, configFile: join(repo, "vite.config.ts"), server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
// full Chromium (not the headless shell): only it gives sandbox boxes their own process
const browser = await chromium.launch({ channel: "chromium", headless: !opt.headed });
const report = { id, mode: opt.mode, status: null, pageErrors: [], consoleErrors: [], screenshots: {}, notes: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(stubPicker, vault);
  const page = await ctx.newPage();
  page.on("pageerror", e => report.pageErrors.push(e.message));
  page.on("console", m => { if (m.type() == "error") report.consoleErrors.push(m.text()); });
  await page.goto(`http://localhost:${server.httpServer.address().port}/lumpy/`);
  await page.waitForSelector("#welcome");
  await page.getByRole("button", { name: "Workspace", exact: true }).click();
  await page.getByText("README.md").first().waitFor();

  // sandbox: approve the permission dialog whenever it shows up
  const approve = async () => {
    const allow = page.locator(".permission-dialog").getByRole("button", { name: "Permitir" }).first();
    if (!(await allow.isVisible().catch(() => false))) return;
    await allow.click({ timeout: 2000 }).then(() => report.notes.push("permissões aprovadas"), () => { });
  };

  // the permission dialog can show up at any moment while a sandboxed extension loads, and it blocks clicks:
  // approve it and retry until the click goes through
  const click = async (locator, what) => {
    for (const until = Date.now() + timeout; ;) {
      await approve();
      try { await locator.click({ timeout: 1000 }); return; }
      catch (e) { if (Date.now() > until) throw new Error(`não consegui clicar em "${what}": ${e.message.split("\n")[0]}`); }
    }
  };
  await page.waitForTimeout(500);

  if (toOpen) {
    await click(page.getByText(toOpen, { exact: true }).first(), `abrir ${toOpen}`);
    await page.waitForTimeout(800);
  }

  // one FrameLocator per sandbox box inside `scope` (as e2e/extensions-lib.mjs finds them)
  const boxesIn = async (scope) => {
    const wrappers = scope.getByTitle("extensão em sandbox");
    const out = [];
    for (let i = 0; i < await wrappers.count(); i++) out.push(wrappers.nth(i).contentFrame().getByTitle("conteúdo da extensão").contentFrame());
    return out;
  };

  // the extensions manager shows the status of every extension
  await click(page.getByRole("button", { name: "Projeto", exact: true }), "menu Projeto");
  await click(page.getByRole("button", { name: "Extensões", exact: true }), "Projeto → Extensões");
  const dialog = page.getByRole("dialog", { name: "Extensões" });
  await dialog.waitFor();
  const row = dialog.locator(`[data-extension="${id}"]`);
  const status = () => row.locator(".extension-status").innerText().catch(() => null);
  let text = null, asked = false;
  for (const until = Date.now() + timeout; Date.now() < until; await page.waitForTimeout(150)) {
    await approve();
    text = await status();
    if (text?.startsWith("aguardando aprovação")) {
      // ask once; the approval dialog that opens is handled by approve() on the next turns
      if (!asked) { asked = true; await click(row.getByRole("button", { name: "Revisar permissões" }), "revisar permissões"); }
      continue;
    }
    if (text && !text.startsWith("carregando")) break;
  }
  await page.waitForTimeout(300);
  report.status = await status() ?? text ?? "não apareceu no gerenciador (o arquivo de entrada não foi encontrado?)";
  report.screenshots.manager = join(out, "manager.png");
  await page.screenshot({ path: report.screenshots.manager });
  await click(dialog.getByRole("button", { name: "Fechar" }), "fechar o gerenciador");
  await page.waitForTimeout(500);
  // interactions (--do), once the extension has settled, so the check exercises the feature, not just the load
  const editor = page.locator(".ProseMirror").first();
  for (const action of opt.do) {
    const [kind, ...rest] = action.split(":"); const arg = rest.join(":");
    await approve();
    if (kind == "type") {
      if (!(await editor.evaluate(el => el.contains(document.activeElement)).catch(() => false))) {
        await editor.click(); await page.keyboard.press("Control+End");
      }
      await page.keyboard.type(arg);
    } else if (kind == "press") {
      await page.keyboard.press(arg);
    } else if (kind == "click") {
      let done = false;
      for (const scope of [page, ...await boxesIn(page)]) {
        const target = scope.getByText(arg).first();
        if (await target.count().catch(() => 0)) { await target.click({ timeout: 3000 }); done = true; break; }
      }
      if (!done) throw new Error(`--do click: nada mostra "${arg}"`);
    } else if (kind == "wait") {
      await page.waitForTimeout(Number(arg));
    } else if (kind == "save") {
      // after a click inside a sandbox box the keyboard focus is in the box's frame: bring it back to the note
      await editor.focus().catch(() => { });
      await page.keyboard.press("Control+S");
      await page.waitForTimeout(800);
    } else throw new Error(`--do desconhecido: ${action}`);
    await page.waitForTimeout(300);
  }
  // the status bar's own text plus what sandbox boxes draw inside it (a box is a frame inside a wrapper frame)
  const statusBarText = async () => {
    const bar = page.getByRole("contentinfo", { name: "Barra de status" });
    const texts = [await bar.innerText().catch(() => "")];
    for (const box of await boxesIn(bar)) texts.push(await box.locator("body").innerText().catch(() => ""));
    return texts.map(t => t.trim()).filter(Boolean).join(" | ");
  };
  if (opt.do.length) {
    report.after = {
      statusBar: await statusBarText(),
      note: (await editor.innerText().catch(() => null))?.slice(0, 2000) ?? null,
    };
    if (opt.do.includes("save") && toOpen) {
      report.after.saved = await page.evaluate(async (p) => {
        let dir = window.__vault; const parts = p.split("/");
        for (const d of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(d);
        return (await (await dir.getFileHandle(parts.at(-1))).getFile()).text();
      }, toOpen).catch(() => null);
    }
  }


  report.screenshots.app = join(out, "app.png");
  await page.screenshot({ path: report.screenshots.app });
} catch (e) {
  report.notes.push(`a verificação quebrou: ${e.message.split("\n")[0]}`);
  const page = browser.contexts()[0]?.pages()[0];
  if (page) {
    report.screenshots.error = join(out, "error.png");
    await page.screenshot({ path: report.screenshots.error }).catch(() => delete report.screenshots.error);
  }
} finally {
  await browser.close();
  await server.close();
}

report.ok = !!report.status?.startsWith("carregada") && report.pageErrors.length == 0;
writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
