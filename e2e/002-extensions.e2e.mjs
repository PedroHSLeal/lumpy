// Idea 002 — extensions: the dialog, editing `.lumpy/` in the app, HTML blocks (stories 29–33, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
// The extension sources come from ./fixtures/extensions.mjs, the one module idea 003 may rewrite.
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor, menu, submitName } from "./lib.mjs";
import { COUNTER_EXTENSION, counterBlock } from "./fixtures/extensions.mjs";

const app = useApp();

const NOTE_WITH_BLOCK = `# Bloco\n\n${counterBlock(3)}\n`;

const VAULT = {
  "README.md": "# Meu vault\n",
  "bloco.md": NOTE_WITH_BLOCK,
  [COUNTER_EXTENSION.path]: COUNTER_EXTENSION.source,
};

const counterFile = COUNTER_EXTENSION.path.split("/").at(-1);
const extensionsDialog = (page) => page.getByRole("dialog", { name: "Extensões" });

async function openExtensions(page) {
  await menu(page, "Projeto", "Extensões");
  await extensionsDialog(page).waitFor();
  return extensionsDialog(page);
}

test("Extensões cria .lumpy/ com uma extensão inicial quando o workspace não tem", async () => {
  const { page, errors, close } = await app.open({ vault: { "README.md": "# Meu vault\n" } });
  try {
    await app.openWorkspace(page);
    assert.equal(await app.listVault(page, ".lumpy"), null);
    const dialog = await openExtensions(page);

    // extensions.json holds the app's decisions about extensions (idea 003); it is not an extension
    const files = (await app.listVault(page, ".lumpy")).filter(f => f != "extensions.json");
    assert.equal(files.length, 1, "uma extensão inicial");
    await dialog.getByText(files[0], { exact: true }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Extensões lista os arquivos de .lumpy/, e a barra do topo conta a extensão carregada", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    assert.ok(await page.getByText("01 carregada", { exact: true }).isVisible());
    const dialog = await openExtensions(page);
    await dialog.getByText(counterFile, { exact: true }).waitFor();
    assert.equal(await page.getByText(counterFile, { exact: true }).count(), 1, ".lumpy/ fica fora da árvore do workspace");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// Story 30 is pinned only up to where it breaks: "Salvar" in the dialog throws today
// (ExtensionModal calls useFileSystem() with no backend), a gap recorded in idea 002's Log.
test("um arquivo escolhido em Extensões abre no editor de código", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    const dialog = await openExtensions(page);
    assert.equal(await dialog.getByText("lumpy-contador").count(), 0);
    await dialog.getByText(counterFile, { exact: true }).click();
    await dialog.getByText("lumpy-contador").first().waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Novo Arquivo e Nova Pasta dentro de Extensões criam entradas em .lumpy/", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    const dialog = await openExtensions(page);

    await dialog.getByRole("button", { name: "Novo Arquivo" }).click();
    await submitName(page, "Novo arquivo", "outra.js");
    await dialog.getByText("outra.js", { exact: true }).waitFor();

    await dialog.getByRole("button", { name: "Nova Pasta" }).click();
    await submitName(page, "Nova pasta", "modulos");
    await dialog.getByText("modulos", { exact: true }).waitFor();

    const lumpy = (await app.listVault(page, ".lumpy")).filter(f => f != "extensions.json"); // the decisions file (idea 003)
    assert.deepEqual(lumpy, [counterFile, "modulos/", "outra.js"].sort());
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("uma extensão que registra um bloco HTML mostra o bloco dentro da nota", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await page.getByText("bloco.md", { exact: true }).click();
    await editor(page).getByRole("button", { name: "Contador: 3" }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("uma mudança dentro do bloco HTML é gravada pelo toMarkdown da extensão ao salvar", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await page.getByText("bloco.md", { exact: true }).click();
    await editor(page).getByRole("button", { name: "Contador: 3" }).click();
    await editor(page).getByRole("button", { name: "Contador: 4" }).waitFor();

    await menu(page, "Arquivo", "Salvar Arquivo");
    const expected = `# Bloco\n\n${counterBlock(4)}\n`;
    assert.equal(await app.waitForVaultFile(page, "bloco.md", expected), expected);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
