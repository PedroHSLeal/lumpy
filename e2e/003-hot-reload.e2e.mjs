// Idea 003 — real time: saving an extension (or a file it imports) in the app reloads just that extension, with
// no page reload; "Recarregar extensões" picks up outside changes; blocks keep their current content across a
// reload; an editor rebuild keeps unsaved edits and the cursor; turning on and off is live (stories 27–32).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry, editor, menu, typeAtEndOf } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, replaceInEditor, statusBar, statusOf, decisionsFile, eventually } from "./extensions-lib.mjs";
import { COUNTER_EXTENSION, counterBlock } from "./fixtures/extensions.mjs";

const app = useApp();

const statusExtension = (text) => `export const meta = { name: "Saudação" };
export default function (host) { host.views.add("status", { id: "saudacao", mount(c) { c.textContent = ${JSON.stringify(text)}; } }); }
`;

/** Marks the page; a page reload would lose the mark. */
const mark = (page) => page.evaluate(() => { window.__semRecarregar = true; });
const stillSamePage = (page) => page.evaluate(() => window.__semRecarregar === true);

test("salvar uma extensão no app recarrega só ela, sem recarregar a página", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "saudacao.js": statusExtension("olá antes") }) });
  try {
    await app.openWorkspace(page);
    await page.getByText("olá antes").waitFor();
    await mark(page);
    const dialog = await openManager(page);
    await dialog.getByText("saudacao.js", { exact: true }).click();
    await dialog.getByText("olá antes").waitFor();
    await replaceInEditor(page, dialog, statusExtension("olá depois"));
    await statusBar(page).getByText("olá depois").waitFor();
    assert.equal(await app.readVaultFile(page, ".lumpy/saudacao.js"), statusExtension("olá depois"));
    assert.ok(await stillSamePage(page));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("salvar um arquivo que a extensão importa recarrega a extensão", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({
    "multi/index.js": `import { texto } from "./texto.js";\nexport default function (host) { host.views.add("status", { id: "multi", mount(c) { c.textContent = texto; } }); }\n`,
    "multi/texto.js": `export const texto = "texto antigo";\n`,
  }) });
  try {
    await app.openWorkspace(page);
    await page.getByText("texto antigo").waitFor();
    await mark(page);
    const dialog = await openManager(page);
    await dialog.getByText("multi", { exact: true }).last().click();
    await dialog.getByText("texto.js", { exact: true }).click();
    await replaceInEditor(page, dialog, `export const texto = "texto novo";\n`);
    await statusBar(page).getByText("texto novo").waitFor();
    assert.ok(await stillSamePage(page));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Recarregar extensões aplica mudanças feitas fora do app", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "saudacao.js": statusExtension("versão 1") }) });
  try {
    await app.openWorkspace(page);
    await page.getByText("versão 1").waitFor();
    await mark(page);
    await app.writeVaultFile(page, ".lumpy/saudacao.js", statusExtension("versão 2 (de fora)"));
    await menu(page, "Projeto", "Recarregar extensões");
    await page.getByText("versão 2 (de fora)").waitFor();
    assert.ok(await stillSamePage(page));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("recarregar a extensão de um bloco mantém o conteúdo atual do bloco", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith(
    { "contador.js": COUNTER_EXTENSION.source },
    { "bloco.md": `# Bloco\n\n${counterBlock(3)}\n` }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "bloco.md").click();
    await editor(page).getByRole("button", { name: "Contador: 3" }).click();
    await editor(page).getByRole("button", { name: "Contador: 4" }).waitFor();

    const dialog = await openManager(page);
    await extensionRow(dialog, "contador").getByRole("button", { name: /Recarregar/ }).click();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await editor(page).getByRole("button", { name: "Contador: 4" }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const EDITOR_EXTENSION = `export const meta = { name: "Regra do fantasma" };
export default function (host) {
  host.editor.add(({ InputRule }) => ({ inputRules: () => [new InputRule(/:lumpy:$/, (state, m, start, end) => state.tr.insertText("👻", start, end))] }));
}
`;

test("ligar uma extensão do editor reconstrói o editor sem perder edições não salvas nem o cursor", async () => {
  const vault = vaultWith({ "fantasma.js": EDITOR_EXTENSION }, {
    ".lumpy/extensions.json": JSON.stringify({ sandboxByDefault: false, extensions: { fantasma: { enabled: false, mode: "inherit" } } }),
  });
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    await entry(page, "README.md").click();
    await typeAtEndOf(page, "Primeiro parágrafo.", " Mais");
    await page.getByRole("button", { name: /Não salvo/ }).waitFor();

    const dialog = await openManager(page);
    await extensionRow(dialog, "fantasma").getByRole("switch").check();
    await extensionRow(dialog, "Regra do fantasma").getByText("carregada").waitFor();
    await dialog.getByRole("button", { name: "Fechar" }).click();

    await editor(page).getByText("Primeiro parágrafo. Mais").waitFor();
    await page.getByRole("button", { name: /Não salvo/ }).waitFor();
    // the cursor is still where it was: typing continues the same line, and the new rule works
    await editor(page).focus();
    await page.keyboard.type(" :lumpy:");
    await editor(page).getByText("Primeiro parágrafo. Mais 👻").waitFor();
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\nPrimeiro parágrafo.\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("desligar e ligar uma extensão no gerenciador vale na hora", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "saudacao.js": statusExtension("estou aqui") }) });
  try {
    await app.openWorkspace(page);
    await page.getByText("estou aqui").waitFor();
    await mark(page);
    const dialog = await openManager(page);
    const toggle = extensionRow(dialog, "Saudação").getByRole("switch");
    await toggle.uncheck();
    await statusBar(page).getByText("estou aqui").waitFor({ state: "detached" });
    await toggle.check();
    await statusBar(page).getByText("estou aqui").waitFor();
    assert.ok(await stillSamePage(page));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const styled = (withStyles) => `export const meta = { name: "Estilosa" };
export default function (host) {
  ${withStyles ? 'host.styles.add(".status-bar { color: red; }");' : ""}
  host.views.add("status", { id: "estilosa", mount(c) { c.textContent = "estilosa em sandbox"; } });
}
`;

test("salvar a extensão parada recarrega ela, seja qual for o motivo (aqui, 'precisa do modo normal')", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "estilosa.js": styled(true) }, decisionsFile({ estilosa: "sandbox" })) });
  try {
    await app.openWorkspace(page);
    const dialog = await openManager(page);
    assert.match(await eventually(page, () => statusOf(page, "Estilosa").then(t => /precisa/.test(t) && t)), /precisa do modo normal/);
    await dialog.getByText("estilosa.js", { exact: true }).click();
    await dialog.getByText("estilosa em sandbox").waitFor();
    await replaceInEditor(page, dialog, styled(false));
    assert.match(await eventually(page, () => statusOf(page, "Estilosa").then(t => /carregada/.test(t) && t)), /carregada · sandbox/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
