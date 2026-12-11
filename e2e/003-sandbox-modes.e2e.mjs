// Idea 003 (ADR 0002) — the sandbox: first sight and modes. Any user extension can run in a box; a workspace
// default plus a mode per extension; a new extension stays off until the user chooses (stories 58–61, 69–70).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, menu } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, statusOf, statusBar, boxShowing, decisionsFile, eventually } from "./extensions-lib.mjs";

const app = useApp();

const VIEW = `export const meta = { name: "Vista" };
export default function (host) {
  host.views.add("status", { id: "vista", mount(c) { c.append(host.dom.el("lmp-button", { text: "dentro de " + (self.origin === "null" ? "uma box" : "a página") })); } });
  host.commands.add({ id: "vista.ola", name: "Olá da vista", run() {} });
  host.menus.add("projeto", { command: "vista.ola" });
}
`;

test("Ligar em sandbox roda a extensão numa box; comandos e menus seguem declarativos", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "vista.js": VIEW }), decided: false });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByRole("button", { name: "1 extensão nova" }).click();
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await extensionRow(dialog, "vista").getByRole("button", { name: "Ligar em sandbox" }).click();
    await extensionRow(dialog, "Vista").getByText(/carregada · sandbox/).waitFor();
    await dialog.getByRole("button", { name: "Fechar" }).click();

    const box = await boxShowing(page, "dentro de uma box");
    assert.ok(box, "a view roda numa box de origem opaca");
    assert.ok(await box.getByRole("button", { name: "dentro de uma box" }).isVisible(), "o kit existe dentro da box");
    await page.getByRole("button", { name: "Projeto", exact: true }).click();
    await page.getByRole("button", { name: "Olá da vista" }).waitFor();
    const saved = JSON.parse(await app.readVaultFile(page, ".lumpy/extensions.json"));
    assert.deepEqual(saved.extensions.vista, { enabled: true, mode: "sandbox" });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("o padrão do workspace manda nas extensões em Seguir o workspace", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "vista.js": VIEW }, decisionsFile({ vista: "inherit" })) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("dentro de a página").waitFor();
    const dialog = await openManager(page);
    await dialog.getByRole("switch", { name: "Rodar extensões em sandbox por padrão" }).check();
    await extensionRow(dialog, "Vista").getByText(/carregada · sandbox/).waitFor();
    assert.ok(await boxShowing(page, "dentro de uma box"));
    assert.equal(JSON.parse(await app.readVaultFile(page, ".lumpy/extensions.json")).sandboxByDefault, true);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("o modo de cada extensão pode ser escolhido no gerenciador", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "vista.js": VIEW }, decisionsFile({ vista: "sandbox" })) });
  try {
    await app.openWorkspace(page);
    assert.ok(await boxShowing(page, "dentro de uma box"));
    const dialog = await openManager(page);
    await extensionRow(dialog, "Vista").getByRole("combobox", { name: "Modo de Vista" }).selectOption("normal");
    await extensionRow(dialog, "Vista").getByText(/^carregada$/).waitFor();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await statusBar(page).getByText("dentro de a página").waitFor();
    const saved = await eventually(page, async () => JSON.parse(await app.readVaultFile(page, ".lumpy/extensions.json")).extensions.vista.mode == "normal" && "ok");
    assert.equal(saved, "ok");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const RESHAPE = `export const meta = { name: "Remodela" };
export default function (host) {
  host.views.remove("open-notes");
  host.views.add("rail", { id: "file-tree", mount(c) { c.append(host.dom.el("h2", { text: "árvore em sandbox" })); } });
}
`;

test("uma extensão em sandbox substitui e esconde views como uma normal", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "remodela.js": RESHAPE }, decisionsFile({ remodela: "sandbox" })) });
  try {
    await page.getByRole("button", { name: "Workspace", exact: true }).click();
    assert.ok(await boxShowing(page, "árvore em sandbox"), "a árvore embutida deu lugar à da extensão");
    assert.equal(await page.getByRole("heading", { name: /^Workspace ·/ }).count(), 0);
    const dialog = await openManager(page);
    await extensionRow(dialog, "Remodela").getByRole("switch").uncheck();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("heading", { name: /^Workspace ·/ }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
