// Browser-spec harness: node:test + Playwright, no extra deps.
// One Vite dev server per run (random port), one browser per spec file.
// The folder picker is stubbed with OPFS (a real browser directory), seeded from `vault`.
import { chromium } from "playwright";
import { createServer } from "vite";
import { after, before } from "node:test";

export const DEFAULT_VAULT = {
  "README.md": "# Meu vault\n\nTexto de **exemplo**.\n",
  "notas/ideias.md": "# Ideias\n\n- um\n- dois\n",
};

// ── Interface locators shared by the specs ──
// Kept here, not in the spec files, so a rewrite that changes a role (e.g. topbar items becoming `menuitem`)
// changes this harness while the spec files stay unchanged (idea 002 → 003).

/** The ProseMirror editable surface of the open note. */
export const editor = (page) => page.locator(".ProseMirror");

/** A file or folder by its exact visible name (tree, dialogs). */
export const entry = (scope, name) => scope.getByText(name, { exact: true });

/** A tab of the open-notes list ("Abertos") by file name. */
export const openedTab = (page, name) => page.getByRole("tablist", { name: "Arquivos abertos" })
  .getByRole("tab").filter({ has: page.getByText(name, { exact: true }) });

/** Open a topbar menu ("Projeto", "Arquivo") and pick one of its items. */
export async function menu(page, menuName, item) {
  await openMenu(page, menuName);
  await menuItem(page, item).click();
}

/** Open (or, if open, close) a topbar menu. */
export const openMenu = (page, menuName) => page.getByRole("button", { name: menuName, exact: true }).click();

/** An item of an open topbar menu. */
export const menuItem = (page, item) => page.getByRole("button", { name: item, exact: true });

/** Fill the name field of the open dialog called `dialogName` and confirm with "Salvar". */
export async function submitName(page, dialogName, value) {
  const dialog = page.getByRole("dialog", { name: dialogName });
  await dialog.getByRole("textbox").fill(value);
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await dialog.waitFor({ state: "detached" });
}

/** Click a line of the open note, go to its end and type. */
export async function typeAtEndOf(page, text, typed) {
  await editor(page).getByText(text).click();
  await page.keyboard.press("End");
  await page.keyboard.type(typed);
}

const stubPicker = (files) => {
  window.showDirectoryPicker = async () => {
    const opfs = await navigator.storage.getDirectory();
    try { await opfs.removeEntry("vault", { recursive: true }); } catch { }
    const root = await opfs.getDirectoryHandle("vault", { create: true });
    for (const [p, content] of Object.entries(files)) {
      const parts = p.split("/");
      let dir = root;
      for (const d of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(d, { create: true });
      const fh = await dir.getFileHandle(parts.at(-1), { create: true });
      // a binary file is seeded as { base64 }
      const data = typeof content == "string" ? content : Uint8Array.from(atob(content.base64), c => c.charCodeAt(0));
      const w = await fh.createWritable(); await w.write(data); await w.close();
    }
    window.__vault = root;
    return root;
  };
};

let server, browser;

/**
 * Seeded extensions count as already decided (on, normal mode), so the first-sight prompt doesn't block them:
 * adds `.lumpy/extensions.json` for every extension in `.lumpy/` unless the vault brings its own (idea 003).
 */
function withDecisions(vault) {
  if (!Object.keys(vault).some(p => p.startsWith(".lumpy/")) || ".lumpy/extensions.json" in vault) return vault;
  const ids = new Set();
  for (const path of Object.keys(vault)) {
    const [, first, ...rest] = path.split("/");
    if (path.split("/")[0] != ".lumpy") continue;
    if (rest.length && first != "data" && vault[`.lumpy/${first}/index.js`] != undefined) ids.add(first);
    if (!rest.length && first.endsWith(".js")) ids.add(first.slice(0, -3));
  }
  const extensions = Object.fromEntries([...ids].map(id => [id, { enabled: true, mode: "inherit" }]));
  return { ...vault, ".lumpy/extensions.json": JSON.stringify({ sandboxByDefault: false, extensions }, null, 2) + "\n" };
}

/** Call once at the top of a spec file. Returns helpers bound to the shared server/browser. */
export function useApp() {
  before(async () => {
    server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
    await server.listen();
    // full Chromium, not the headless shell: only it puts sandboxed iframes in their own process (idea 003's
    // sandbox: with the shell, a looping box freezes the app page itself)
    browser = await chromium.launch({ channel: "chromium", headless: !process.env.HEADED });
  });
  after(async () => { await browser?.close(); await server?.close(); });

  return {
    /** Fresh page on the Welcome screen. `vault` seeds the folder the picker returns (a value is the text, or `{ base64 }` for a binary file); `viewport` sizes the page (mobile mode is ≤ 560px wide). */
    async open({ vault = DEFAULT_VAULT, viewport = { width: 1200, height: 800 }, decided = true } = {}) {
      vault = decided ? withDecisions(vault) : vault;
      const ctx = await browser.newContext({ viewport });
      // specs run offline: anything not served by the dev server (fonts, unpkg imports in extensions) gets an empty answer
      // (loopback addresses stay real: the sandbox specs run local servers that must or must not be reached)
      await ctx.route(url => !["localhost", "127.0.0.1"].includes(url.hostname), route => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
      await ctx.addInitScript(stubPicker, vault);
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      const { port } = server.httpServer.address();
      await page.goto(`http://localhost:${port}/lumpy/`);
      await page.waitForSelector("#welcome");
      return { page, errors, close: () => ctx.close() };
    },
    /** Welcome → "Workspace" button → stubbed picker → tree loaded. */
    async openWorkspace(page) {
      await page.getByRole("button", { name: "Workspace", exact: true }).click();
      await page.getByText("README.md").first().waitFor();
    },
    /** Read a file back from the vault on disk (what a save actually wrote). */
    readVaultFile(page, path) {
      return page.evaluate(async (p) => {
        let dir = window.__vault; const parts = p.split("/");
        for (const d of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(d);
        return (await (await dir.getFileHandle(parts.at(-1))).getFile()).text();
      }, path);
    },
    /** Poll a vault file until it equals `expected` (saves are async); returns the last content read. */
    async waitForVaultFile(page, path, expected, timeout = 5000) {
      let content;
      for (const until = Date.now() + timeout; Date.now() < until; await page.waitForTimeout(100)) {
        content = await this.readVaultFile(page, path).catch(() => undefined);
        if (content === expected) break;
      }
      return content;
    },
    /** Write a file into the vault from outside the app (after the page has opened), creating folders on the way. */
    writeVaultFile(page, path, content) {
      return page.evaluate(async ([p, text]) => {
        let dir = window.__vault; const parts = p.split("/");
        for (const d of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(d, { create: true });
        const w = await (await dir.getFileHandle(parts.at(-1), { create: true })).createWritable();
        await w.write(text); await w.close();
      }, [path, content]);
    },
    /** Names in a vault folder ("" is the root), folders with a trailing "/", sorted. `null` if the folder does not exist. */
    listVault(page, path = "") {
      return page.evaluate(async (p) => {
        let dir = window.__vault;
        try { for (const d of p.split("/").filter(Boolean)) dir = await dir.getDirectoryHandle(d); }
        catch { return null; }
        const names = [];
        for await (const [name, handle] of dir.entries()) names.push(handle.kind == "directory" ? `${name}/` : name);
        return names.sort();
      }, path);
    },
  };
}
