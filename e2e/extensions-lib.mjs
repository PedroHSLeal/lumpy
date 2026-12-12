// Helpers shared by idea 003's browser specs (extensions seeded into `.lumpy/`, the extensions manager).
import { menu } from "./lib.mjs";

export const BASE_VAULT = {
  "README.md": "# Meu vault\n\nPrimeiro parágrafo.\n",
  "notas/ideias.md": "# Ideias\n\nUma ideia.\n",
};

/** A vault with extension files: `{ "nome.js": source }` become `.lumpy/nome.js`. */
export function vaultWith(extensions, extra = {}) {
  const lumpy = Object.fromEntries(Object.entries(extensions).map(([path, source]) => [`.lumpy/${path}`, source]));
  return { ...BASE_VAULT, ...lumpy, ...extra };
}

/** The status bar (a region extensions add items to). */
export const statusBar = (page) => page.getByRole("contentinfo", { name: "Barra de status" });

/** Open the extensions manager (Projeto → Extensões) and return the dialog. */
export async function openManager(page) {
  await menu(page, "Projeto", "Extensões");
  const dialog = page.getByRole("dialog", { name: "Extensões" });
  await dialog.waitFor();
  return dialog;
}

/** The manager's row for an extension, found by its displayed name. Built-ins sit under "Extensões do app". */
export function extensionRow(dialog, name) {
  return dialog.getByRole("group", { name, exact: true });
}

/** Unfold the manager's list of built-in extensions. */
export async function showBuiltins(dialog) {
  const summary = dialog.getByText("Extensões do app", { exact: true });
  if (!(await dialog.getByRole("group", { name: "Gerenciador de extensões" }).isVisible())) await summary.click();
}

/** The status text the manager shows for an extension. */
export async function statusOf(page, name) {
  const dialog = page.getByRole("dialog", { name: "Extensões" });
  const row = extensionRow(dialog, name);
  await row.waitFor();
  return (await row.innerText()).replace(/\s+/g, " ");
}

/** Wait until `fn()` (async) is truthy and return that; throws with the last value or error on timeout. */
export async function eventually(page, fn, timeout = 5000) {
  let value, error;
  for (const until = Date.now() + timeout; Date.now() < until; await page.waitForTimeout(100)) {
    try { value = await fn(); error = undefined; } catch (e) { error = e; continue; }
    if (value) return value;
  }
  throw new Error(`eventually: nada verdadeiro em ${timeout} ms (último valor: ${JSON.stringify(value)}${error ? `, último erro: ${error.message}` : ""})`);
}

/** Replace the text of the file open in the manager's code editor and save it (Ctrl+S). */
export async function replaceInEditor(page, dialog, text) {
  await dialog.getByRole("textbox", { name: /Editor content/ }).focus();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(text);
  await page.keyboard.press("Control+S");
}

/** What sandbox boxes show: one FrameLocator per box on the page (a box is a frame inside a wrapper frame). */
export async function boxes(page) {
  const wrappers = page.getByTitle("extensão em sandbox");
  const out = [];
  for (let i = 0; i < await wrappers.count(); i++) out.push(wrappers.nth(i).contentFrame().getByTitle("conteúdo da extensão").contentFrame());
  return out;
}

/** Wait until some box shows `text`; returns that box's FrameLocator (or null). */
export async function boxShowing(page, text, timeout = 8000) {
  for (const until = Date.now() + timeout; Date.now() < until; await page.waitForTimeout(150)) {
    for (const box of await boxes(page)) {
      if (await box.getByText(text).count().catch(() => 0)) return box;
    }
  }
  return null;
}

/** `.lumpy/extensions.json` deciding each id: { id: "sandbox" | "normal" | "inherit" | false }. */
export function decisionsFile(map, { sandboxByDefault = false, granted = {} } = {}) {
  const extensions = Object.fromEntries(Object.entries(map).map(([id, mode]) =>
    [id, mode === false ? { enabled: false, mode: "inherit" } : { enabled: true, mode, ...(granted[id] ? { granted: granted[id] } : {}) }]));
  return { ".lumpy/extensions.json": JSON.stringify({ sandboxByDefault, extensions }, null, 2) };
}
