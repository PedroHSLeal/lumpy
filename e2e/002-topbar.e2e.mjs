// Idea 002 — topbar and rail (stories 7–10, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor, menu, menuItem, openMenu, submitName, typeAtEndOf } from "./lib.mjs";

const app = useApp();

test("o botão da lateral esconde e mostra a lateral e diz se ela está aberta", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    const toggle = page.getByRole("button", { name: "Mostrar ou esconder a lateral" });
    const tree = page.getByText("README.md", { exact: true });

    assert.equal(await toggle.getAttribute("aria-pressed"), "true");
    await toggle.click();
    await tree.waitFor({ state: "hidden" });
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");

    await toggle.click();
    await tree.waitFor();
    assert.equal(await toggle.getAttribute("aria-pressed"), "true");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Projeto → Recarregar Workspace mostra um arquivo criado fora do app", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    await app.writeVaultFile(page, "de-fora.md", "# De fora\n");
    assert.equal(await page.getByText("de-fora.md", { exact: true }).count(), 0);

    await menu(page, "Projeto", "Recarregar Workspace");
    await page.getByText("de-fora.md", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Projeto → Novo Arquivo cria um arquivo na raiz do workspace", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    await menu(page, "Projeto", "Novo Arquivo");
    await submitName(page, "Novo arquivo", "criado.md");

    await page.getByText("criado.md", { exact: true }).waitFor();
    assert.ok((await app.listVault(page)).includes("criado.md"));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Projeto → Nova Pasta cria uma pasta na raiz do workspace", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    await menu(page, "Projeto", "Nova Pasta");
    await submitName(page, "Nova pasta", "rascunhos");

    await page.getByText("rascunhos", { exact: true }).waitFor();
    assert.ok((await app.listVault(page)).includes("rascunhos/"));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Arquivo → Salvar Arquivo fica desabilitado sem nota aberta e salva a nota ativa", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    await openMenu(page, "Arquivo");
    assert.ok(await menuItem(page, "Salvar Arquivo").isDisabled());
    await openMenu(page, "Arquivo");

    await page.getByText("README.md", { exact: true }).click();
    await editor(page).getByText("Meu vault").waitFor();
    await typeAtEndOf(page, "Meu vault", " editado");

    await menu(page, "Arquivo", "Salvar Arquivo");
    await page.getByRole("status", { name: "Nota salva" }).waitFor();
    assert.match(await app.readVaultFile(page, "README.md"), /^# Meu vault editado\n/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
