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
      const w = await fh.createWritable(); await w.write(content); await w.close();
    }
    window.__vault = root;
    return root;
  };
};

let server, browser;

/** Call once at the top of a spec file. Returns helpers bound to the shared server/browser. */
export function useApp() {
  before(async () => {
    server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
    await server.listen();
    browser = await chromium.launch({ headless: !process.env.HEADED });
  });
  after(async () => { await browser?.close(); await server?.close(); });

  return {
    /** Fresh page on the Welcome screen. `vault` seeds the folder the picker returns. */
    async open({ vault = DEFAULT_VAULT } = {}) {
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await ctx.addInitScript(stubPicker, vault);
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      const { port } = server.httpServer.address();
      await page.goto(`http://localhost:${port}/stackeditto/`);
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
  };
}
