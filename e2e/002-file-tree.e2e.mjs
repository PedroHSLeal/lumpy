// Idea 002 — the file tree and its context menus (stories 11–15, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry, submitName } from "./lib.mjs";

const app = useApp();

const VAULT = {
  "README.md": "# Meu vault\n",
  "notas/ideias.md": "# Ideias\n",
  "velharia/antigo.md": "# Antigo\n",
};

async function contextMenu(page, name) {
  await entry(page, name).click({ button: "right" });
  return page.getByRole("menu");
}

async function menuItems(page, name) {
  const menu = await contextMenu(page, name);
  return (await menu.getByRole("menuitem").allInnerTexts()).map(t => t.trim());
}

test("pastas abrem e fecham, mostrando os arquivos de dentro", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    assert.equal(await entry(page, "ideias.md").count(), 0);
    await entry(page, "notas").click();
    await entry(page, "ideias.md").waitFor();
    await entry(page, "notas").click();
    await entry(page, "ideias.md").waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("o menu de contexto de uma pasta oferece criar, renomear e excluir", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    assert.deepEqual(await menuItems(page, "notas"), ["Novo arquivo", "Nova pasta", "Renomear pasta", "Excluir pasta"]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("o menu de contexto de um arquivo oferece renomear e excluir", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    assert.deepEqual(await menuItems(page, "README.md"), ["Renomear arquivo", "Excluir arquivo"]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Novo arquivo numa pasta cria o arquivo dentro dela, e a pasta continua aberta", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await entry(page, "notas").click();
    await entry(page, "ideias.md").waitFor();

    await (await contextMenu(page, "notas")).getByRole("menuitem", { name: "Novo arquivo" }).click();
    await submitName(page, "Novo arquivo", "nova.md");

    assert.deepEqual(await app.listVault(page, "notas"), ["ideias.md", "nova.md"]);
    await entry(page, "nova.md").waitFor();
    assert.ok(await entry(page, "ideias.md").isVisible(), "a pasta continua aberta");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Nova pasta numa pasta cria a subpasta dentro dela", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await entry(page, "notas").click();
    await (await contextMenu(page, "notas")).getByRole("menuitem", { name: "Nova pasta" }).click();
    await submitName(page, "Nova pasta", "sub");

    assert.deepEqual(await app.listVault(page, "notas"), ["ideias.md", "sub/"]);
    await entry(page, "sub").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Renomear pasta muda o nome no disco e na árvore, levando o conteúdo", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await (await contextMenu(page, "notas")).getByRole("menuitem", { name: "Renomear pasta" }).click();
    const dialog = page.getByRole("dialog", { name: "Renomear pasta" });
    assert.equal(await dialog.getByRole("textbox").inputValue(), "notas");
    await submitName(page, "Renomear pasta", "apontamentos");

    await entry(page, "apontamentos").waitFor();
    await entry(page, "notas").waitFor({ state: "detached" });
    assert.equal(await app.listVault(page, "notas"), null);
    assert.equal(await app.readVaultFile(page, "apontamentos/ideias.md"), "# Ideias\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Excluir pasta pede confirmação: Cancelar mantém, Excluir apaga", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    const confirm = page.getByRole("alertdialog", { name: "Excluir pasta" });

    await (await contextMenu(page, "velharia")).getByRole("menuitem", { name: "Excluir pasta" }).click();
    await confirm.getByRole("button", { name: "Cancelar" }).click();
    await confirm.waitFor({ state: "detached" });
    assert.ok((await app.listVault(page)).includes("velharia/"));

    await (await contextMenu(page, "velharia")).getByRole("menuitem", { name: "Excluir pasta" }).click();
    await confirm.getByRole("button", { name: "Excluir" }).click();
    await entry(page, "velharia").waitFor({ state: "detached" });
    assert.ok(!(await app.listVault(page)).includes("velharia/"));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Renomear arquivo muda o nome no disco e na árvore, mantendo o conteúdo", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await entry(page, "notas").click();
    await (await contextMenu(page, "ideias.md")).getByRole("menuitem", { name: "Renomear arquivo" }).click();
    const dialog = page.getByRole("dialog", { name: "Renomear arquivo" });
    assert.equal(await dialog.getByRole("textbox").inputValue(), "ideias.md");
    await submitName(page, "Renomear arquivo", "planos.md");

    await entry(page, "planos.md").waitFor();
    assert.deepEqual(await app.listVault(page, "notas"), ["planos.md"]);
    assert.equal(await app.readVaultFile(page, "notas/planos.md"), "# Ideias\n");
    assert.ok(await entry(page, "planos.md").isVisible(), "a pasta continua aberta");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Excluir arquivo pede confirmação: Cancelar mantém, Excluir apaga", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    const confirm = page.getByRole("alertdialog", { name: "Excluir arquivo" });

    await (await contextMenu(page, "README.md")).getByRole("menuitem", { name: "Excluir arquivo" }).click();
    await confirm.getByRole("button", { name: "Cancelar" }).click();
    await confirm.waitFor({ state: "detached" });
    assert.ok((await app.listVault(page)).includes("README.md"));

    await (await contextMenu(page, "README.md")).getByRole("menuitem", { name: "Excluir arquivo" }).click();
    await confirm.getByRole("button", { name: "Excluir" }).click();
    await entry(page, "README.md").waitFor({ state: "detached" });
    assert.ok(!(await app.listVault(page)).includes("README.md"));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
