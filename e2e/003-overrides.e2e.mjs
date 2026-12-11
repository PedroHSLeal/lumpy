// Idea 003 — overriding, hiding and turning off built-in parts (stories 21–26).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, showBuiltins, eventually } from "./extensions-lib.mjs";

const app = useApp();

const MY_TREE = `export const meta = { name: "Minha árvore" };
export default function (host) {
  host.views.add("rail", { id: "file-tree", mount(c) {
    c.append(host.dom.el("h2", { class: "label", text: "Árvore da extensão" }));
  } });
}
`;

test("uma view com o id da árvore substitui a árvore; desligar a extensão traz a árvore de volta", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "arvore.js": MY_TREE }) });
  try {
    await page.getByRole("button", { name: "Workspace", exact: true }).click();
    await page.getByRole("heading", { name: "Árvore da extensão" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: /^Workspace ·/ }).count(), 0, "a árvore embutida saiu");

    const dialog = await openManager(page);
    await extensionRow(dialog, "Minha árvore").getByRole("switch").uncheck();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("heading", { name: /^Workspace ·/ }).waitFor();
    await entry(page, "README.md").waitFor();
    assert.equal(await page.getByRole("heading", { name: "Árvore da extensão" }).count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const HIDE = `export const meta = { name: "Sem abertos" };
export default function (host) { host.views.remove("open-notes"); }
`;

test("uma extensão esconde uma parte embutida, que volta quando ela é desligada", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "esconder.js": HIDE }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "README.md").click();
    await page.getByRole("heading", { name: "Meu vault" }).waitFor();
    assert.equal(await page.getByRole("tablist", { name: "Arquivos abertos" }).count(), 0);

    const dialog = await openManager(page);
    await extensionRow(dialog, "Sem abertos").getByRole("switch").uncheck();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("tablist", { name: "Arquivos abertos" }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("uma extensão embutida pode ser desligada no gerenciador, e a escolha fica em .lumpy/extensions.json", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({}, { ".lumpy/extensions.json": "{\"sandboxByDefault\":false,\"extensions\":{}}" }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "README.md").click();
    await page.getByRole("toolbar", { name: "Formatação" }).waitFor();

    const dialog = await openManager(page);
    await showBuiltins(dialog);
    await extensionRow(dialog, "Barra de formatação").getByRole("switch").uncheck();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("toolbar", { name: "Formatação" }).waitFor({ state: "detached" });

    const saved = await eventually(page, async () => JSON.parse(await app.readVaultFile(page, ".lumpy/extensions.json")).extensions["formatting-toolbar"]);
    assert.equal(saved.enabled, false);

    // still off after reloading the workspace
    await page.getByRole("button", { name: "Projeto", exact: true }).click();
    await page.getByRole("button", { name: "Recarregar Workspace" }).click();
    await page.getByRole("heading", { name: /^Workspace ·/ }).waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.getByRole("toolbar", { name: "Formatação" }).count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("o gerenciador de extensões não pode ser desligado", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({}) });
  try {
    await app.openWorkspace(page);
    const dialog = await openManager(page);
    await showBuiltins(dialog);
    assert.ok(await extensionRow(dialog, "Gerenciador de extensões").getByRole("switch").isDisabled());
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
