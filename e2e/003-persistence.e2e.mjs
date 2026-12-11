// Idea 003 — decisions live in `.lumpy/extensions.json`: turning an extension off is saved there and survives a
// reload; an extension nobody decided on stays off until the user chooses, and editing it keeps the choice
// (stories 26, 32, 60, 61).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, menu } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, statusOf, statusBar, eventually, replaceInEditor } from "./extensions-lib.mjs";

const app = useApp();

const hello = (text) => `export const meta = { name: "Olá" };
export default function (host) { host.views.add("status", { id: "ola", mount(c) { c.textContent = ${JSON.stringify(text)}; } }); }
`;

const decisions = async (page) => JSON.parse(await app.readVaultFile(page, ".lumpy/extensions.json"));

test("desligar uma extensão grava em extensions.json e vale depois de recarregar o workspace", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "ola.js": hello("olá ligada") }) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("olá ligada").waitFor();
    const dialog = await openManager(page);
    await extensionRow(dialog, "Olá").getByRole("switch").uncheck();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    assert.equal((await eventually(page, async () => (await decisions(page)).extensions.ola.enabled === false && "ok")), "ok");

    await menu(page, "Projeto", "Recarregar Workspace");
    await page.getByRole("heading", { name: /^Workspace ·/ }).waitFor();
    await page.waitForTimeout(300);
    assert.equal(await statusBar(page).getByText("olá ligada").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("uma extensão nova fica desligada até o usuário escolher; Ligar grava a escolha", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "ola.js": hello("olá nova") }), decided: false });
  try {
    await app.openWorkspace(page);
    const notice = statusBar(page).getByRole("button", { name: "1 extensão nova" });
    await notice.waitFor();
    assert.equal(await page.getByText("olá nova").count(), 0, "nada roda antes da escolha");

    await notice.click();
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    assert.match(await statusOf(page, "ola"), /nova/);
    for (const name of ["Ligar", "Ligar em sandbox", "Deixar desligada"])
      await extensionRow(dialog, "ola").getByRole("button", { name, exact: true }).waitFor();
    await extensionRow(dialog, "ola").getByRole("button", { name: "Ligar", exact: true }).click();
    await statusBar(page).getByText("olá nova").waitFor();
    await notice.waitFor({ state: "detached" });
    assert.deepEqual(await eventually(page, () => decisions(page).then(d => d.extensions.ola, () => null)), { enabled: true, mode: "inherit" });

    // editing its files keeps the decision: no new prompt, it reloads straight away
    await dialog.getByText("ola.js", { exact: true }).click();
    await replaceInEditor(page, dialog, hello("olá editada"));
    await statusBar(page).getByText("olá editada").waitFor();
    assert.equal(await statusBar(page).getByRole("button", { name: /extensão nova/ }).count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Deixar desligada grava a escolha e a extensão não roda", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "ola.js": hello("olá recusada") }), decided: false });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByRole("button", { name: "1 extensão nova" }).click();
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await extensionRow(dialog, "ola").getByRole("button", { name: "Deixar desligada" }).click();
    await extensionRow(dialog, "ola").getByText("desligada", { exact: true }).waitFor();
    const saved = await eventually(page, () => decisions(page).then(d => d.extensions.ola, () => null));
    assert.deepEqual(saved, { enabled: false, mode: "inherit" });
    assert.equal(await page.getByText("olá recusada").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
