// Idea 003 — errors and safety: a failing extension is unloaded alone and its error shows in the manager; a broken
// override gives way to the built-in; a block without a working extension shows why and keeps its text
// (stories 33–38).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry, editor, menu, typeAtEndOf } from "./lib.mjs";
import { vaultWith, openManager, statusOf, statusBar, eventually } from "./extensions-lib.mjs";

const app = useApp();

const GOOD = `export const meta = { name: "Boa" };
export default function (host) { host.views.add("status", { id: "boa", mount(c) { c.textContent = "a boa segue viva"; } }); }
`;
const THROWS_ON_LOAD = `export const meta = { name: "Quebra ao carregar" };
export default function () { throw new Error("explodiu ao carregar"); }
`;
const THROWS_ON_MOUNT = `export const meta = { name: "Quebra ao montar" };
export default function (host) { host.views.add("status", { id: "ruim", mount() { throw new Error("explodiu ao montar"); } }); }
`;
const THROWS_IN_COMMAND = `export const meta = { name: "Quebra no comando" };
export default function (host) {
  host.views.add("status", { id: "comando-ruim", mount(c) { c.textContent = "comando ainda aqui"; } });
  host.commands.add({ id: "falhar", name: "Comando que falha", run() { throw new Error("explodiu no comando"); } });
  host.menus.add("projeto", { command: "falhar" });
}
`;

test("uma extensão que quebra ao carregar, montar ou rodar um comando sai sozinha, com o erro no gerenciador", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({
    "boa.js": GOOD, "carregar.js": THROWS_ON_LOAD, "montar.js": THROWS_ON_MOUNT, "comando.js": THROWS_IN_COMMAND,
  }) });
  try {
    await app.openWorkspace(page);
    await page.getByText("a boa segue viva").waitFor();
    await page.getByText("comando ainda aqui").waitFor();
    await menu(page, "Projeto", "Comando que falha");
    await page.getByText("comando ainda aqui").waitFor({ state: "detached" });
    assert.ok(await page.getByText("a boa segue viva").isVisible());

    await openManager(page);
    assert.match(await statusOf(page, "Quebra ao carregar"), /erro: explodiu ao carregar/);
    assert.match(await statusOf(page, "Quebra ao montar"), /erro: explodiu ao montar/);
    assert.match(await statusOf(page, "Quebra no comando"), /erro: explodiu no comando/);
    assert.match(await statusOf(page, "Boa"), /carregada/);
    // the manager reminds that normal mode has full access
    await page.getByText(/acesso total à página e à sua pasta/).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const BROKEN_TREE = `export const meta = { name: "Árvore quebrada" };
export default function (host) { host.views.add("rail", { id: "file-tree", mount() { throw new Error("árvore com defeito"); } }); }
`;

test("uma substituta quebrada de uma parte embutida dá lugar à embutida", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "arvore.js": BROKEN_TREE }) });
  try {
    await app.openWorkspace(page);
    await page.getByRole("heading", { name: /^Workspace ·/ }).waitFor();
    await entry(page, "README.md").waitFor();
    await openManager(page);
    assert.match(await statusOf(page, "Árvore quebrada"), /erro: árvore com defeito/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// a block with odd spacing and attributes, so "byte for byte" means something
// (no blank line inside: in markdown a blank line ends an HTML block)
const ODD_BLOCK = `<sem-extensao  cor="azul"   tamanho='3'>\n  conteúdo   com   espaços  \n</sem-extensao>`;

test("um bloco sem extensão mostra o motivo e o conteúdo, e é salvo exatamente como estava", async () => {
  const note = `# Nota\n\nPrimeiro parágrafo.\n\n${ODD_BLOCK}\n\nDepois.\n`;
  const { page, errors, close } = await app.open({ vault: vaultWith({}, { "bloco.md": note }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "bloco.md").click();
    const alert = editor(page).getByRole("alert");
    await alert.waitFor();
    assert.match(await alert.innerText(), /sem-extensao.*nenhuma extensão registra/s);
    await editor(page).getByText("conteúdo do bloco").click();
    await editor(page).getByText(/conteúdo\s+com\s+espaços/).waitFor();

    await typeAtEndOf(page, "Primeiro parágrafo.", " Editado.");
    await page.getByRole("button", { name: /Não salvo/ }).click();
    await page.getByRole("status", { name: "Nota salva" }).waitFor();
    const saved = await app.readVaultFile(page, "bloco.md");
    assert.ok(saved.includes(ODD_BLOCK), saved);
    assert.equal(saved, note.replace("Primeiro parágrafo.", "Primeiro parágrafo. Editado."));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const BROKEN_BLOCK = `export const meta = { name: "Bloco quebrado" };
export default function (host) {
  host.blocks.add({ tag: "bloco-ruim", init() { throw new Error("init falhou"); }, toMarkdown: () => "nunca" });
}
`;

test("um bloco cuja extensão quebra mostra que a extensão falhou e guarda o texto original", async () => {
  const note = `# Nota\n\n<bloco-ruim>\noriginal\n</bloco-ruim>\n`;
  const { page, errors, close } = await app.open({ vault: vaultWith({ "ruim.js": BROKEN_BLOCK }, { "bloco.md": note }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "bloco.md").click();
    const alert = editor(page).getByRole("alert");
    await alert.waitFor();
    assert.match(await eventually(page, () => alert.innerText().then(t => /a extensão falhou/.test(t) && t)), /bloco-ruim.*a extensão falhou — init falhou/s);
    await menu(page, "Arquivo", "Salvar Arquivo");
    assert.equal(await app.waitForVaultFile(page, "bloco.md", note), note);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const LISTENER = `export const meta = { name: "Ouvinte" };
export default function (host) {
  host.on("note-opened", () => { throw new Error("o ouvinte quebrou"); });
  host.views.add("status", { id: "ouvinte", mount(c) { c.textContent = "ouvinte ligado"; } });
}
`;

test("um ouvinte de evento que lança desliga só a sua extensão, com o erro no gerenciador", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "ouvinte.js": LISTENER, "boa.js": GOOD }) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("ouvinte ligado").waitFor();
    await entry(page, "README.md").click();
    await statusBar(page).getByText("ouvinte ligado").waitFor({ state: "detached" });
    await statusBar(page).getByText("a boa segue viva").waitFor();
    await openManager(page);
    assert.match(await statusOf(page, "Ouvinte"), /erro: o ouvinte quebrou/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
