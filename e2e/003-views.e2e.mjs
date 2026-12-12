// Idea 003 — building the interface from extensions: views in regions, commands, menus, dialogs, styles,
// file views, the workspace and events through the host (stories 1–11, 13–19).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor, entry, menu, typeAtEndOf } from "./lib.mjs";
import { vaultWith, eventually, statusBar } from "./extensions-lib.mjs";

const app = useApp();

const REGIONS = `export default function (host) {
  const { el } = host.dom;
  host.views.add("status", { id: "meu-status", mount(c) { c.append(el("span", { text: "Olá do status" })); } });
  host.views.add("rail", { id: "minha-secao", mount(c) { c.append(el("h2", { class: "label", text: "Seção da extensão" })); } });
  host.views.add("note-header", { id: "meu-cabecalho", mount(c) { c.append(el("span", { text: "Metadado da nota" })); } });
  host.views.add("topbar", { id: "meu-topo", mount(c) { c.append(el("lmp-button", { attrs: { variant: "quiet" }, text: "Botão do kit" })); } });
}
`;

test("uma extensão põe views no status, na lateral, no cabeçalho da nota e no topo", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "regioes.js": REGIONS }) });
  try {
    await app.openWorkspace(page);
    await page.getByText("Olá do status").waitFor();
    await page.getByRole("heading", { name: "Seção da extensão" }).waitFor();
    await page.getByRole("button", { name: "Botão do kit" }).waitFor();
    assert.ok(!(await page.getByText("Metadado da nota").isVisible()), "sem nota aberta não há cabeçalho");
    await entry(page, "README.md").click();
    await page.getByText("Metadado da nota").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const COMMANDS = `export default function (host) {
  const { el } = host.dom;
  let count = 0;
  let label;
  host.commands.add({ id: "contar", name: "Contar mais um", keys: "Mod-Shift-k", run: () => { count++; label.textContent = "contagem " + count; } });
  host.views.add("status", { id: "contagem", mount(c) { label = el("span", { text: "contagem 0" }); c.append(label); } });
  host.views.add("editor-toolbar", { id: "meu-botao", mount(c) {
    c.append(el("button", { attrs: { type: "button", "aria-label": "Contar pela barra" }, on: { click: () => host.commands.run("contar") } }, "+1"));
  } });
  host.menus.add("projeto", { command: "contar" });
  host.menus.add("file-context", { command: "contar", when: (ctx) => ctx.path.endsWith(".md") });
}
`;

test("um comando roda pelo atalho, por um botão na barra do editor e por entradas de menu", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "comandos.js": COMMANDS }, { "dados.json": "{}" }) });
  try {
    await app.openWorkspace(page);
    await page.getByText("contagem 0").waitFor();
    await page.keyboard.press("Control+Shift+K");
    await page.getByText("contagem 1").waitFor();

    await menu(page, "Projeto", "Contar mais um");
    await page.getByText("contagem 2").waitFor();

    await entry(page, "README.md").click({ button: "right" });
    await page.getByRole("menuitem", { name: "Contar mais um" }).click();
    await page.getByText("contagem 3").waitFor();

    await entry(page, "README.md").click();
    await page.getByRole("button", { name: "Contar pela barra" }).click();
    await page.getByText("contagem 4").waitFor();

    // `when` hides the entry for a file it doesn't apply to
    await entry(page, "dados.json").click({ button: "right" });
    await page.getByRole("menuitem", { name: "Renomear arquivo" }).waitFor();
    assert.equal(await page.getByRole("menuitem", { name: "Contar mais um" }).count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const DIALOG = `export default function (host) {
  const { el } = host.dom;
  host.commands.add({ id: "perguntar", name: "Abrir meu diálogo", run: () => host.modals.open((c, ctx) => {
    c.append(el("div", { class: "dialog-head" }, el("h2", { text: "Meu diálogo" })),
      el("div", { class: "dialog-actions" }, el("button", { text: "Pronto", on: { click: () => ctx.close() } })));
  }, { label: "Meu diálogo" }) });
  host.menus.add("projeto", { command: "perguntar" });
}
`;

test("uma extensão abre um diálogo na moldura do app", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "dialogo.js": DIALOG }) });
  try {
    await app.openWorkspace(page);
    await menu(page, "Projeto", "Abrir meu diálogo");
    const dialog = page.getByRole("dialog", { name: "Meu diálogo" });
    await dialog.getByRole("button", { name: "Pronto" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const STYLE = `export default function (host) {
  host.styles.add(".status-bar { color: rgb(1, 2, 3); } .note-header .label { color: rgb(4, 5, 6); }");
  host.views.add("status", { id: "estilo", mount(c) { c.textContent = "com estilo"; } });
}
`;

test("o CSS de uma extensão vence o do app sem !important", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "estilo.js": STYLE }) });
  try {
    await app.openWorkspace(page);
    const status = page.getByText("com estilo");
    await status.waitFor();
    assert.equal(await status.evaluate(e => getComputedStyle(e).color), "rgb(1, 2, 3)");
    await entry(page, "README.md").click();
    const header = page.getByText("Modificado", { exact: true });
    await header.waitFor();
    // the header redraws once the note's modified time arrives: read the colour of the element that stays
    const color = await eventually(page, () => header.evaluate(e => getComputedStyle(e).color).then(c => c == "rgb(4, 5, 6)" && c, () => null));
    assert.equal(color, "rgb(4, 5, 6)");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const CSV = `export default function (host) {
  host.fileViews.add("csv", async (c, ctx) => {
    const text = await host.workspace.read(ctx.path);
    const rows = text.trim().split("\\n").map(l => l.split(","));
    c.append(host.dom.el("table", { attrs: { "aria-label": "Planilha" } },
      rows.map(r => host.dom.el("tr", {}, r.map(v => host.dom.el("td", { text: v }))))));
  });
}
`;

test("um file view registrado abre os arquivos do seu tipo no lugar do editor de código", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "planilha.js": CSV }, { "dados.csv": "nome,idade\nana,30\n" }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "dados.csv").click();
    const table = page.getByRole("table", { name: "Planilha" });
    await table.getByRole("cell", { name: "ana" }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const WORKSPACE = `export default function (host) {
  const { el } = host.dom;
  let line;
  host.views.add("status", { id: "eventos", mount(c) { line = el("span", { text: "nenhuma nota" }); c.append(line); } });
  host.on("note-opened", ({ path }) => { line.textContent = "aberta: " + path; });
  host.on("note-saved", ({ path }) => { line.textContent = "salva: " + path; });
  host.commands.add({ id: "criar", name: "Criar nota da extensão", run: async () => {
    await host.workspace.create("criada-pela-extensao.md", "# Oi\\n");
  } });
  host.commands.add({ id: "anexar", name: "Anexar à nota", run: async () => {
    const md = await host.editor.getMarkdown();
    await host.editor.setMarkdown(md + "\\nAnexado pela extensão.\\n");
  } });
  host.menus.add("projeto", { command: "criar" });
  host.menus.add("projeto", { command: "anexar" });
}
`;

test("pelo host, uma extensão mexe no workspace e na nota ativa, e ouve os eventos", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "eventos.js": WORKSPACE }) });
  try {
    await app.openWorkspace(page);
    await menu(page, "Projeto", "Criar nota da extensão");
    await entry(page, "criada-pela-extensao.md").waitFor();
    assert.equal(await app.readVaultFile(page, "criada-pela-extensao.md"), "# Oi\n");

    await entry(page, "README.md").click();
    await page.getByText("aberta: README.md").waitFor();
    await menu(page, "Projeto", "Anexar à nota");
    await editor(page).getByText("Anexado pela extensão.").waitFor();
    await page.getByRole("button", { name: /Não salvo/ }).click();
    await page.getByText("salva: README.md").waitFor();
    assert.match(await app.readVaultFile(page, "README.md"), /Anexado pela extensão\.\n$/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const EDITOR = `export default function (host) {
  host.editor.add(({ InputRule }) => ({
    inputRules: (schema) => [new InputRule(/:lumpy:$/, (state, match, start, end) => state.tr.insertText("👻", start, end))],
  }));
}
`;

test("uma extensão acrescenta regras ao editor de markdown", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "fantasma.js": EDITOR }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "README.md").click();
    await typeAtEndOf(page, "Primeiro parágrafo.", " :lumpy:");
    await editor(page).getByText("Primeiro parágrafo. 👻").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const PROMISED = `export const meta = { name: "Prometida" };
export default function (host) {
  host.commands.add({ id: "prometer", name: "Abrir diálogo prometido", keys: "Mod-Shift-y", run: async () => {
    const opened = host.modals.open((c) => { c.append("diálogo prometido"); }, { label: "Prometido" });
    host.views.add("status", { id: "prometida", mount(c) { c.textContent = opened instanceof Promise ? "é promessa" : "não é promessa"; } });
    await new Promise(r => setTimeout(r, 300));
    (await opened).close();
  } });
}
`;

test("modals.open devolve uma promessa também no modo normal, com o close do diálogo", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "prometida.js": PROMISED }) });
  try {
    await app.openWorkspace(page);
    await page.waitForTimeout(300);
    await page.keyboard.press("Control+Shift+Y");
    const dialog = page.getByRole("dialog", { name: "Prometido" });
    await dialog.waitFor();
    await statusBar(page).getByText("é promessa", { exact: true }).waitFor();
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
