// Idea 003 — the extensions manager stays reachable and usable whatever else is turned off (story 25), and a
// sandboxed extension can't replace or hide it ("Overrides and dialogs" in the Sandbox section).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, submitName } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, showBuiltins, statusOf, statusBar, decisionsFile, eventually } from "./extensions-lib.mjs";

const app = useApp();

test("com os diálogos e a barra do topo desligados, o gerenciador abre pela barra de status e cria arquivos", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({}, decisionsFile({ dialogs: false, topbar: false })) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByRole("button", { name: "Extensões", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await dialog.waitFor();
    await showBuiltins(dialog);
    assert.match(await statusOf(page, "Gerenciador de extensões"), /carregada/);
    assert.match(await statusOf(page, "Diálogos"), /desligada/);
    // "Novo Arquivo" works without the built-in dialogs: the manager brings its own
    await dialog.getByRole("button", { name: "Novo Arquivo" }).click();
    await submitName(page, "Novo arquivo", "nova.js");
    assert.equal(await eventually(page, () => app.readVaultFile(page, ".lumpy/nova.js").then(t => t === "" && "vazio")), "vazio");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("desligar os diálogos com o gerenciador aberto não derruba o gerenciador", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({}) });
  try {
    await app.openWorkspace(page);
    const dialog = await openManager(page);
    // the manager has used the `dialogs` service once (that made it one of its users)
    await dialog.getByRole("button", { name: "Novo Arquivo" }).click();
    const newFile = page.getByRole("dialog", { name: "Novo arquivo" });
    await newFile.getByRole("button", { name: "Cancelar" }).click();
    await newFile.waitFor({ state: "detached" });
    await showBuiltins(dialog);
    await extensionRow(dialog, "Diálogos").getByRole("switch").uncheck();
    assert.match(await eventually(page, () => statusOf(page, "Diálogos").then(t => /desligada/.test(t) && t)), /desligada/);
    assert.match(await statusOf(page, "Gerenciador de extensões"), /carregada/);
    assert.ok(await dialog.isVisible(), "o gerenciador continua aberto");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("desligar a barra do topo põe o caminho para o gerenciador na barra de status", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({}) });
  try {
    await app.openWorkspace(page);
    const entry = statusBar(page).getByRole("button", { name: "Extensões", exact: true });
    assert.equal(await entry.count(), 0, "com os menus do topo, a barra de status não repete a entrada");
    const dialog = await openManager(page);
    await showBuiltins(dialog);
    await extensionRow(dialog, "Barra do topo").getByRole("switch").uncheck();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await entry.click();
    await page.getByRole("dialog", { name: "Extensões" }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const INTRUDERS = {
  "escondedora.js": `export const meta = { name: "Escondedora" };
export default function (host) { host.views.remove("new-extensions"); }
`,
  "trocadora.js": `export const meta = { name: "Trocadora" };
export default function (host) { host.commands.add({ id: "extensions.manage", name: "Extensões", run() { } }); }
`,
  "sobreposta.js": `export const meta = { name: "Sobreposta" };
export default function (host) { host.views.add("status", { id: "new-extensions", mount(c) { c.textContent = "falso"; } }); }
`,
};

test("uma extensão em sandbox não troca nem esconde o gerenciador: ela para com erro", async () => {
  const vault = vaultWith({ ...INTRUDERS, "nova.js": "export default () => {};\n" },
    decisionsFile({ escondedora: "sandbox", trocadora: "sandbox", sobreposta: "sandbox" }));
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    // the manager's own status item is still there ("nova.js" has no decision yet)
    await statusBar(page).getByText("1 extensão nova").waitFor();
    const dialog = await openManager(page);
    assert.match(await eventually(page, () => statusOf(page, "Escondedora").then(t => /erro/.test(t) && t)), /views\.remove: o gerenciador de extensões não pode ser trocado nem escondido no sandbox/);
    assert.match(await eventually(page, () => statusOf(page, "Trocadora").then(t => /erro/.test(t) && t)), /commands\.add: o gerenciador/);
    assert.match(await eventually(page, () => statusOf(page, "Sobreposta").then(t => /erro/.test(t) && t)), /views\.add: o gerenciador/);
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await statusBar(page).getByText("1 extensão nova").click();
    await page.getByRole("dialog", { name: "Extensões" }).waitFor();
    assert.equal(await statusBar(page).getByText("falso").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
